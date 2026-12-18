import type { Request, Response } from 'express';
import { BOOLEAN_OPTIONS, type SaveDataFn } from '@planning-inspectorate/dynamic-forms';
import type { ManageService } from '#service';
import { getStringParam } from '@pins/crowndev-lib/util/params.ts';
import { wrapPrismaError } from '@planning-inspectorate/core/util';
import {
	S62aCaseUpdateMapper,
	TARGET_DECISION_DATE_SHARED_INPUTS,
	calculateTargetDecisionDate,
	isSharedDetailsAnswer,
	type UpdateCaseAnswers
} from './s62a-update-case-mapper.ts';
import { addSessionData } from '@pins/crowndev-lib/util/session.ts';
import { s62aCaseToViewModel, type S62aCaseViewModel } from './view-model.ts';
import { notFoundHandler } from '@pins/crowndev-lib/middleware/errors.ts';
import { S62A_VIEW_SELECT_INCLUDE } from './constants.ts';
import type { AuditEntry, AuditService } from '@pins/crowndev-lib/audit/index.ts';
import { toConnectedCaseEntries } from '@pins/crowndev-lib/audit/connected-case.ts';
import { resolveCaseUpdateAudits } from '@pins/crowndev-lib/audit/resolvers/index.ts';
import { getAuditUserId } from '@pins/crowndev-lib/audit/user.ts';
import type { Logger } from 'pino';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { loadEnvironmentConfig, ENVIRONMENT_NAME } from '../../../../config.js';
import { CASE_DATA_MODEL } from '@pins/crowndev-lib/util/types.ts';
import { PRE_APPLICATION_OR_APPLICATION_ID } from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { isPreApplicationAdviceGiven } from '../util/pre-application.ts';
import { FOLDER_SYNC_RESULT, syncPreApplicationAdviceFolder, type FolderSyncResult } from '../util/folders.ts';
import { resolvePreApplicationAdviceFolderAudit } from '../audit/folders.ts';
import { recordAuditSafely } from '@pins/crowndev-lib/audit/record.ts';
import { getDerivedAnswers } from '@pins/crowndev-lib/audit/resolvers/index.ts';
import { S62A_DERIVED_FIELDS } from '../audit/field-resolvers.ts';
import {
	AUDITABLE_SCALAR_FIELDS,
	LONG_AUDIT_FIELDS,
	S62A_AUDIT_FIELD_LABELS,
	createS62aFieldResolvers
} from '../audit/field-resolvers.ts';
import { S62A_GROUPED_FIELDS } from '../audit/grouped-fields.ts';
import { S62A_LIST_RESOLVERS } from '../audit/list-resolvers.ts';
import { pickHearingInspector, S62aManageNotificationService } from '../util/notification-service.ts';
import { getEntraGroupMembers } from '@pins/crowndev-lib/util/entra-groups.ts';
import type { S62aCreateCaseAnswers } from '../create-a-case/s62a-case-mapper.ts';
import { sendS62aNotificationAndUpdateFlag } from '@pins/crowndev-lib/util/notification-wrapper.ts';
import { siteVisitAnswersToClear } from '../util/site-visit.ts';

/**
 * Save handler for S62A Case updates.
 * Takes the raw form answers, maps them to Prisma format, and updates the database.
 */
export function buildS62aUpdateCase(service: ManageService, clearAnswer = false): SaveDataFn {
	const notificationService = new S62aManageNotificationService(service.s62aNotifyClient, service.logger);
	return async ({ req, res, data }: { req: Request; res: Response; data: { answers?: UpdateCaseAnswers } }) => {
		const { db, logger, audit } = service;
		const id = getStringParam(req.params, 'id');
		const userId = req.session?.account?.localAccountId;

		logger.info({ id }, 'S62A case update initiated');
		// The case as it was before this save, used to work out what changed
		let previousCase: Record<string, unknown> = {};

		const answers = data?.answers || {};

		const updatedFieldNames = Object.keys(answers);

		if (Object.keys(answers).length === 0) {
			logger.info({ id }, 'No case updates to apply');
			return;
		}

		// Wipes answers that were indentified as being removed
		if (clearAnswer) {
			Object.keys(answers).forEach((key) => {
				Object.assign(answers, { [key]: null });
			});
		}

		// Snapshot taken after clearing, so 'Remove and save' is audited as a removal.
		// Taken before the mapper runs, in case the mapper changes the answers.
		const answersSnapshot = { ...answers };

		let updateSucceeded = false;
		// What happened to the pre-application advice folder, for the case history
		let folderSyncResult: FolderSyncResult = FOLDER_SYNC_RESULT.UNCHANGED;
		let derivedAnswers: Record<string, unknown> = {};
		// Site visit details cleared because the site visit type changed
		let clearedSiteVisitAnswers: Record<string, unknown> = {};
		// What changed on the other case of a connected application, for its case history
		let connectedCaseUpdate: ConnectedCaseUpdate | undefined;
		// The case as it was before this save, as a view model
		let caseBeforeSave: S62aCaseViewModel | undefined;

		try {
			const s62aCase = await db.s62aCase.findUnique({
				include: S62A_VIEW_SELECT_INCLUDE,
				where: { id }
			});

			if (s62aCase === null) {
				return notFoundHandler(req, res);
			}

			const viewModel = s62aCaseToViewModel(s62aCase);

			// Changing the site visit type clears the date and times saved for the old type
			// We normally don't do this, but because of the unique nature of site visit datetimes
			// it felt appropriate to do it for this one to avoid bad time data
			clearedSiteVisitAnswers = siteVisitAnswersToClear(answers, viewModel);
			Object.assign(answers, clearedSiteVisitAnswers);

			const mapper = new S62aCaseUpdateMapper(answers, viewModel);
			const updateInput = mapper.generateUpdateInput();

			// All S62A derived fields (the target dates) are on the case's own S62aDates. A derived field on
			// another table needs its own getDerivedAnswers call against that table's update, otherwise it
			// won't be found and won't be audited.
			derivedAnswers = getDerivedAnswers(updateInput.S62aDates?.upsert?.update, S62A_DERIVED_FIELDS);

			if (Object.keys(updateInput).length === 0) {
				logger.info({ id }, 'No valid database fields mapped for update');
				return;
			}

			await db.$transaction(async ($tx) => {
				await $tx.s62aCase.update({
					where: { id },
					data: {
						...updateInput,
						updatedDate: new Date()
					}
				});

				// The advice answer decides whether the case has a pre-application advice folder:
				// Yes creates or restores it, No soft-deletes it.
				if (
					viewModel.applicationPhaseId === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION &&
					answers.preApplicationAdviceId !== undefined
				) {
					folderSyncResult = await syncPreApplicationAdviceFolder(
						id,
						isPreApplicationAdviceGiven(answers.preApplicationAdviceId),
						$tx
					);
					if (folderSyncResult !== FOLDER_SYNC_RESULT.UNCHANGED) {
						logger.info({ id, change: folderSyncResult }, 'synced pre-application advice folder');
					}
				}

				// The other case of a connected application shares this case's details, so the change is already
				// reflected there. Only what's worked out for each case from the shared details needs updating on it.
				if (viewModel.connectedApplicationId) {
					connectedCaseUpdate = await updateConnectedCase($tx, viewModel.connectedApplicationId, answers, viewModel);
				}
			});

			// The whole case, not just the fields in this save: some entries need
			// fields that didn't change, e.g. the rest of a multi-field question, or
			// the linked pre-application case's reference. It's the view model we've
			// already loaded for the save, so this costs nothing extra.
			previousCase = viewModel as unknown as Record<string, unknown>;
			caseBeforeSave = viewModel;

			updateSucceeded = true;

			addSessionData(req, id, { updated: true });

			logger.info({ id }, 'S62A case updated successfully');
		} catch (error) {
			wrapPrismaError({
				error,
				logger,
				message: 'updating S62A case',
				logParams: { id }
			});
		}

		if (updateSucceeded) {
			await recordAuditEntries(audit, logger, res, {
				caseId: id,
				userId,
				previousCase,
				answers: { ...answersSnapshot, ...clearedSiteVisitAnswers, ...derivedAnswers },
				updatedFieldNames: [
					...updatedFieldNames,
					...Object.keys(clearedSiteVisitAnswers),
					...Object.keys(derivedAnswers)
				]
			});

			// Recorded after the field changes, so the history reads e.g.
			// "Pre-application advice was updated…" then "Pre-application advice was removed"
			await recordAuditSafely({
				service,
				dataModel: CASE_DATA_MODEL.S62A,
				entries: [resolvePreApplicationAdviceFolderAudit(id, getAuditUserId(userId), folderSyncResult)],
				logContext: { caseId: id }
			});

			if (connectedCaseUpdate && caseBeforeSave) {
				await recordConnectedCaseAuditEntries(audit, logger, res, connectedCaseUpdate, {
					madeFromReference: caseBeforeSave.reference,
					existingCase: caseBeforeSave,
					userId,
					previousCase,
					answers: { ...answersSnapshot, ...clearedSiteVisitAnswers },
					updatedFieldNames: [...updatedFieldNames, ...Object.keys(clearedSiteVisitAnswers)]
				});
			}

			handleUpdateEmails(
				answers,
				previousCase as unknown as S62aCaseViewModel,
				notificationService,
				service,
				id,
				req,
				res
			);
		}
	};
}

interface AuditEntriesArgs {
	caseId: string;
	userId: string | undefined;
	previousCase: Record<string, unknown>;
	answers: Record<string, unknown>;
	updatedFieldNames: string[];
}

/**
 * Records the save in the case history. The entries are worked out in lib
 * (resolveCaseUpdateAudits); this only supplies the S62A configuration.
 * Audit failures are logged and never block the user's save.
 */
async function recordAuditEntries(
	audit: AuditService,
	logger: Logger,
	res: Response,
	{ caseId, userId, previousCase, answers, updatedFieldNames }: AuditEntriesArgs
): Promise<void> {
	// Every entry needs a user, so fall back to the unknown user rather than losing the entries
	if (!userId) {
		logger.warn({ caseId, updatedFieldNames }, 'Recording audit with unknown-user: no userId available');
	}

	try {
		const entries = resolveAuditEntries(res, { caseId, userId, previousCase, answers, updatedFieldNames });

		if (entries.length > 0) {
			await audit.recordMany(entries, CASE_DATA_MODEL.S62A);
		}
	} catch (error: unknown) {
		// Audit failures should never block the user's operation.
		// The case data has already been saved successfully above.
		logger.error({ error, caseId }, 'Failed to record audit events');
	}
}

/**
 * Works out the case history entries for a save, with the S62A configuration.
 */
function resolveAuditEntries(
	res: Response,
	{ caseId, userId, previousCase, answers, updatedFieldNames }: AuditEntriesArgs
): AuditEntry[] {
	let envConfig: string;
	try {
		envConfig = loadEnvironmentConfig();
	} catch {
		envConfig = '';
	}

	return resolveCaseUpdateAudits({
		caseId,
		userId: getAuditUserId(userId),
		updatedFieldNames,
		previousCase,
		answers,
		config: {
			// Set by the journey middleware, from the linkable pre-application cases it loads
			fieldResolvers: createS62aFieldResolvers(
				res.locals.preApplicationCaseReferences as ReadonlyMap<string, string> | undefined
			),
			auditableFields: AUDITABLE_SCALAR_FIELDS,
			longFields: LONG_AUDIT_FIELDS,
			groupedFields: S62A_GROUPED_FIELDS,
			listResolvers: S62A_LIST_RESOLVERS,
			labels: S62A_AUDIT_FIELD_LABELS
		},
		questionLabels: res.locals.fieldDisplayNames as Record<string, string> | undefined,
		context: {
			environmentConfig: envConfig,
			environmentName: ENVIRONMENT_NAME,
			userDisplayNameMap: res.locals.userDisplayNameMap as Map<string, string> | undefined
		}
	});
}

/**
 * What a save changed on the other case of a connected application, besides the shared details
 */
interface ConnectedCaseUpdate {
	id: string;
	/** What happened to the connected case's pre-application advice folder */
	folderSyncResult: FolderSyncResult;
	/** The connected case's target decision date before and after the save, if the save changed it */
	targetDecisionDate?: { previous: Date | null; updated: Date | null };
}

/**
 * Updates what's worked out for the other case of a connected application from the shared details, in the
 * save's transaction:
 *   - the pre-application advice folder, as the advice is shared
 *   - the target decision date, calculated from the connected case's own valid date and the shared answers
 */
async function updateConnectedCase(
	$tx: Prisma.TransactionClient,
	connectedCaseId: string,
	answers: UpdateCaseAnswers,
	viewModel: S62aCaseViewModel
): Promise<ConnectedCaseUpdate> {
	const update: ConnectedCaseUpdate = { id: connectedCaseId, folderSyncResult: FOLDER_SYNC_RESULT.UNCHANGED };

	if (
		viewModel.applicationPhaseId === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION &&
		answers.preApplicationAdviceId !== undefined
	) {
		update.folderSyncResult = await syncPreApplicationAdviceFolder(
			connectedCaseId,
			isPreApplicationAdviceGiven(answers.preApplicationAdviceId),
			$tx
		);
	}

	if (TARGET_DECISION_DATE_SHARED_INPUTS.some((field) => answers[field] !== undefined)) {
		const dates = await $tx.s62aDates.findUnique({
			where: { s62aCaseId: connectedCaseId },
			select: { applicationValidDate: true, targetDecisionDate: true }
		});
		// The shared answers are the same on both cases, so the ones not in this save come from this case
		const sharedAnswer = <K extends (typeof TARGET_DECISION_DATE_SHARED_INPUTS)[number]>(field: K) =>
			answers[field] !== undefined ? answers[field] : viewModel[field];

		const previous = dates?.targetDecisionDate ?? null;
		const updated = calculateTargetDecisionDate({
			applicationValidDate: dates?.applicationValidDate,
			classificationId: sharedAnswer('classificationId'),
			eiaScreening: sharedAnswer('eiaScreening'),
			eiaScreeningOutcome: sharedAnswer('eiaScreeningOutcome')
		});

		if (previous?.getTime() !== updated?.getTime()) {
			await $tx.s62aDates.upsert({
				where: { s62aCaseId: connectedCaseId },
				create: { s62aCaseId: connectedCaseId, targetDecisionDate: updated },
				update: { targetDecisionDate: updated }
			});
			update.targetDecisionDate = { previous, updated };
		}
	}

	return update;
}

/**
 * Records the save in the other case's history too, for the changes reflected there: the shared answers and
 * what was worked out from them. Each entry ends with 'via connected case (reference)'.
 * Audit failures are logged and never block the user's save.
 */
async function recordConnectedCaseAuditEntries(
	audit: AuditService,
	logger: Logger,
	res: Response,
	connectedCaseUpdate: ConnectedCaseUpdate,
	{
		madeFromReference,
		existingCase,
		userId,
		previousCase,
		answers,
		updatedFieldNames
	}: Omit<AuditEntriesArgs, 'caseId'> & { madeFromReference: string; existingCase: S62aCaseViewModel }
): Promise<void> {
	const { id: caseId, folderSyncResult, targetDecisionDate } = connectedCaseUpdate;

	try {
		const sharedFieldNames = updatedFieldNames.filter((field) =>
			isSharedDetailsAnswer(field, answers as UpdateCaseAnswers, existingCase)
		);
		// Shared, so the values before the save are the same as this case's
		const entries = resolveAuditEntries(res, {
			caseId,
			userId,
			previousCase,
			answers,
			updatedFieldNames: sharedFieldNames
		});

		if (targetDecisionDate) {
			entries.push(
				...resolveAuditEntries(res, {
					caseId,
					userId,
					previousCase: { targetDecisionDate: targetDecisionDate.previous ?? undefined },
					answers: { targetDecisionDate: targetDecisionDate.updated },
					updatedFieldNames: ['targetDecisionDate']
				})
			);
		}

		const folderEntry = resolvePreApplicationAdviceFolderAudit(caseId, getAuditUserId(userId), folderSyncResult);
		if (folderEntry) {
			entries.push(folderEntry);
		}

		if (entries.length > 0) {
			await audit.recordMany(toConnectedCaseEntries(entries, caseId, madeFromReference), CASE_DATA_MODEL.S62A);
		}
	} catch (error: unknown) {
		logger.error({ error, caseId }, 'Failed to record audit events on the connected case');
	}
}

/**
 * Wrapper for all the update case emails.
 *
 * Note: we do not send emails for anything that
 * is a live migrated case (publishedToLegacyGovUk === true)
 */
function handleUpdateEmails(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	res: Response
): void {
	if (previousCase.publishedToLegacyGovUk) return;
	// Notifications for connected applications are sent manually, so the right ones go out once
	if (previousCase.connectedApplicationId) return;

	acknowledgePreNotificationEmail(answers, previousCase, notificationService, service, id, req);
	acknowledgePreApplicationEmail(answers, previousCase, notificationService, service, id, req);
	applicantDecisionEmail(answers, previousCase, notificationService, service, id, req);
	lpaDecisionEmail(answers, previousCase, notificationService, service, id, req);
	representationPublishedEmail(answers, previousCase, notificationService, service, id, req);
	acknowledgeApplicationReceivedEmail(answers, previousCase, notificationService, service, id, req, res);
	interestedPartyDecisionEmail(answers, previousCase, notificationService, service, id, req);
	hearingNotificationEmail(answers, previousCase, notificationService, service, id, req);
	siteVisitNotificationEmail(answers, previousCase, notificationService, service, id, req);
}

/**
 * Determines whether to begin the process of sending the acknowledgePreNotificationEmail.
 */
export function acknowledgePreNotificationEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
) {
	const acknowledgePreNotificationEmailSent = previousCase.acknowledgePreNotificationEmailSent === BOOLEAN_OPTIONS.YES;

	if (!answers.notificationReceivedDate || acknowledgePreNotificationEmailSent) return;

	const mergedAnswers = {
		...previousCase,
		...answers
	} as unknown as S62aCreateCaseAnswers;

	const emailPromise = notificationService.processAcknowledgementPreNotification(
		mergedAnswers,
		previousCase.reference,
		{ major: service.s62aMajorContactEmail, nonMajor: service.s62aNonMajorContactEmail },
		false
	);

	sendNotificationFn(
		emailPromise,
		service,
		id,
		'acknowledgePreNotificationEmailSent',
		'Send Acknowledgement Pre-notification (Update)',
		req
	);
}

/**
 * Determines whether to begin the process of sending the acknowledgePreApplicationEmail.
 *
 * Note: This email is specifically for "pre-application" cases updating their
 * applicationReceivedDate value for the first time. Importantly, it is not about
 * the preApplicationReceivedDate that is only shown on "applications", hence the
 * guard clauses
 */
export function acknowledgePreApplicationEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
) {
	const acknowledgePreApplicationEmailSentAlready =
		previousCase.acknowledgePreApplicationEmailSent === BOOLEAN_OPTIONS.YES;
	const isPreApplication = previousCase.applicationPhaseId === PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION;
	const hasApplicationReceivedDate = answers.applicationReceivedDate;

	if (acknowledgePreApplicationEmailSentAlready) return;

	if (!isPreApplication) return;

	if (!hasApplicationReceivedDate) return;

	const mergedAnswers = {
		...previousCase,
		...answers
	} as unknown as UpdateCaseAnswers;

	const emailPromise = notificationService.processAcknowledgementPreApplication(mergedAnswers, previousCase.reference);

	sendNotificationFn(
		emailPromise,
		service,
		id,
		'acknowledgePreApplicationEmailSent',
		'Send Acknowledgement Pre-notification (Update)',
		req
	);
}

/**
 * Determines whether to begin the process of sending the applicantDecisionEmail.
 * Triggered only when a case populates decisionDate for the first time.
 */
export function applicantDecisionEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
) {
	const applicantDecisionEmailSentAlready = previousCase.applicantDecisionEmailSent === BOOLEAN_OPTIONS.YES;
	if (applicantDecisionEmailSentAlready || !answers.decisionDate) return;

	const mergedAnswers = {
		...previousCase,
		...answers
	} as unknown as UpdateCaseAnswers;

	const frontOfficeAppInfoLink = `${service.s62aPortalBaseUrl}/applications/${previousCase.id}/application-information`;

	const emailPromise = notificationService.processApplicantDecision(
		mergedAnswers,
		previousCase.reference,
		frontOfficeAppInfoLink
	);

	sendNotificationFn(
		emailPromise,
		service,
		id,
		'applicantDecisionEmailSent',
		'Send Applicant Decision Notification (Update)',
		req
	);
}

/**
 * Determines whether to begin the process of sending the lpaDecisionEmail.
 */
export function lpaDecisionEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
) {
	const lpaDecisionEmailSentAlready = previousCase.lpaDecisionEmailSent === BOOLEAN_OPTIONS.YES;

	if (lpaDecisionEmailSentAlready || !answers.decisionDate) return;

	const mergedAnswers = {
		...previousCase,
		...answers
	};

	const frontOfficeAppInfoLink = `${service.s62aPortalBaseUrl}/applications/${previousCase.id}/application-information`;

	const emailPromise = notificationService.processLpaDecision(
		mergedAnswers as unknown as UpdateCaseAnswers,
		previousCase.reference,
		frontOfficeAppInfoLink
	);

	sendNotificationFn(emailPromise, service, id, 'lpaDecisionEmailSent', 'Send LPA Decision Notification (Update)', req);
}

/**
 * Determines whether to begin the process of sending the representationPublishedEmail.
 * Triggered only once when representationsPublishDate is saved with a date that is today or in the past.
 */
export function representationPublishedEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
) {
	if (!answers.representationsPublishDate) return;

	const mergedCase = {
		...previousCase,
		...answers
	};

	const emailPromise = notificationService.processRepresentationPublished(
		mergedCase,
		service.db,
		service.s62aPortalBaseUrl,
		{ major: service.s62aMajorContactEmail, nonMajor: service.s62aNonMajorContactEmail }
	);

	sendNotificationFn(
		emailPromise,
		service,
		id,
		null, // Flag is now managed on S62aRepresentation, so we do nothing here
		'Send Representation Published Notification (Update)',
		req
	);
}

/**
 * Sends the application-received acknowledgement only when a received date is
 * first added and the email has not already been sent.
 */
export function acknowledgeApplicationReceivedEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	res: Response,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
): void {
	const hasReceivedDate = Boolean(answers.applicationReceivedDate);
	const acknowledgementWasAlreadySent = previousCase.acknowledgeApplicationReceivedEmailSent === BOOLEAN_OPTIONS.YES;
	const isApplicationCase = previousCase.applicationPhaseId === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION;

	if (!hasReceivedDate || acknowledgementWasAlreadySent || !isApplicationCase) {
		return;
	}

	const { db, logger, audit } = service;

	const mergedAnswers = {
		...previousCase,
		...answers
	} as unknown as UpdateCaseAnswers;

	const emailPromise = notificationService.processAcknowledgementApplicationReceived(
		mergedAnswers,
		previousCase.reference,
		{ major: service.s62aMajorContactEmail, nonMajor: service.s62aNonMajorContactEmail }
	);

	sendNotificationFn(
		emailPromise,
		service,
		id,
		'acknowledgeApplicationReceivedEmailSent',
		'Send Acknowledgement of Application Received (Update)',
		req,
		async () => {
			const acknowledgedDate = new Date();
			await db.s62aDates.upsert({
				where: { s62aCaseId: id },
				create: { s62aCaseId: id, applicationAcknowledgedDate: acknowledgedDate },
				update: { applicationAcknowledgedDate: acknowledgedDate }
			});

			// Because we have to do this after the email was sent, we have to audit independently of the main fields
			await recordAuditEntries(audit, logger, res, {
				caseId: id,
				userId: req.session?.account?.localAccountId,
				previousCase: previousCase as unknown as Record<string, unknown>,
				answers: { applicationAcknowledgedDate: acknowledgedDate },
				updatedFieldNames: ['applicationAcknowledgedDate']
			});
		}
	);
}

/**
 * Determines whether to begin the process of sending the interestedPartyDecisionEmail.
 * Triggered only when a case populates decisionDate for the first time.
 * Sends to everyone who submitted a representation, with one case history entry per email.
 */
export function interestedPartyDecisionEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
) {
	const interestedPartyDecisionEmailSentAlready = previousCase.interestedPartyDecisionEmailSent === BOOLEAN_OPTIONS.YES;

	if (interestedPartyDecisionEmailSentAlready || !answers.decisionDate) return;

	const mergedAnswers = {
		...previousCase,
		...answers
	} as unknown as UpdateCaseAnswers;

	const frontOfficeAppInfoLink = `${service.s62aPortalBaseUrl}/applications/${previousCase.id}/application-information`;

	const emailPromise = notificationService.processInterestedPartyDecision(
		mergedAnswers,
		previousCase.id,
		previousCase.reference,
		frontOfficeAppInfoLink,
		service.db
	);

	sendNotificationFn(
		emailPromise,
		service,
		id,
		'interestedPartyDecisionEmailSent',
		'Send Interested Party Decision Notification (Update)',
		req
	);
}

/**
 * Fallback for the appointed person's name if it can't be found in Entra
 * (e.g. locally with auth disabled, or the inspector has left the group).
 */
export const HEARING_INSPECTOR_NAME_FALLBACK = 'the appointed person';

/**
 * Looks up the display name of the inspector holding the hearing from the S62A inspectors Entra group,
 * as the case page does. Inspectors are stored by Entra ID only.
 */
export async function resolveHearingInspectorName(
	previousCase: S62aCaseViewModel,
	service: ManageService,
	req: Request
): Promise<string> {
	const inspector = pickHearingInspector(previousCase.manageCaseTeamInspectors);
	if (!inspector?.inspectorId) {
		service.logger.warn({ caseId: previousCase.id }, 'No appointed inspector found for the hearing notification');
		return HEARING_INSPECTOR_NAME_FALLBACK;
	}

	try {
		const groupMembers = await getEntraGroupMembers({
			logger: service.logger,
			initClient: service.getEntraClient,
			session: req.session,
			groupIds: service.entraGroupIds
		});
		const name = groupMembers.s62aInspectors.find((member) => member.id === inspector.inspectorId)?.displayName;
		if (name) return name;
	} catch (error) {
		service.logger.warn({ error, caseId: previousCase.id }, 'Could not look up the appointed inspector in Entra');
	}

	service.logger.warn(
		{ caseId: previousCase.id, inspectorId: inspector.inspectorId },
		'Appointed inspector not found in Entra, using a generic name in the hearing notification'
	);
	return HEARING_INSPECTOR_NAME_FALLBACK;
}

/**
 * Sends the hearing notification to all parties the first time the hearing date is saved.
 * Later edits to the date, time or venue don't send it again.
 */
export function hearingNotificationEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag,
	resolveInspectorName = resolveHearingInspectorName
): void {
	const alreadySent = previousCase.hearingNotificationEmailSent === BOOLEAN_OPTIONS.YES;

	if (alreadySent || !answers.hearingDate) return;

	const mergedAnswers = {
		...previousCase,
		...answers
	} as unknown as UpdateCaseAnswers;

	const emailPromise = (async () => {
		const appointedPersonName = await resolveInspectorName(previousCase, service, req);

		return notificationService.processHearingNotification(
			mergedAnswers,
			{
				caseId: previousCase.id,
				reference: previousCase.reference,
				applicationWebLink: `${service.s62aPortalBaseUrl}/applications/${previousCase.id}/application-information`,
				appointedPersonName,
				emails: { major: service.s62aMajorContactEmail, nonMajor: service.s62aNonMajorContactEmail }
			},
			service.db
		);
	})();

	sendNotificationFn(
		emailPromise,
		service,
		id,
		'hearingNotificationEmailSent',
		'Send Hearing Notification (Update)',
		req
	);
}

/**
 * Sends the site visit notification (5a for ARSV, 5b for USV) to the applicant/agent the first time
 * the site visit date is saved. Later edits, clearing and re-entering the date, or changing the site
 * visit type don't send it again.
 */
export function siteVisitNotificationEmail(
	answers: UpdateCaseAnswers,
	previousCase: S62aCaseViewModel,
	notificationService: S62aManageNotificationService,
	service: ManageService,
	id: string,
	req: Request,
	sendNotificationFn = sendS62aNotificationAndUpdateFlag
): void {
	const alreadySent = previousCase.siteVisitNotificationEmailSent === BOOLEAN_OPTIONS.YES;

	if (alreadySent || !answers.siteVisitDate) return;

	const mergedAnswers = {
		...previousCase,
		...answers
	} as unknown as UpdateCaseAnswers;

	const emailPromise = notificationService.processSiteVisitNotification(mergedAnswers, {
		reference: previousCase.reference,
		emails: { major: service.s62aMajorContactEmail, nonMajor: service.s62aNonMajorContactEmail }
	});

	sendNotificationFn(
		emailPromise,
		service,
		id,
		'siteVisitNotificationEmailSent',
		'Send Site Visit Notification (Update)',
		req
	);
}
