import { clearDataFromSession } from '@planning-inspectorate/dynamic-forms';
import { JOURNEY_ID } from './journey.ts';
import type { ManageService } from '#service';
import type { AsyncRequestHandlerWithLocals } from '@planning-inspectorate/core/util';
import type { Prisma, PrismaClient } from '@pins/crowndev-database/src/client/client.ts';
import { S62aCaseMapper, type S62aCreateCaseAnswers, type CreateInputOptions } from './s62a-case-mapper.ts';
import {
	PRE_APPLICATION_ADVICE_FOLDER,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID,
	S62A_STATUS_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import type { RequestHandler } from 'express';
import { createFolders, findFolders, FOLDERS_MAP } from '../util/folders.ts';
import { sentenceCase } from '@pins/crowndev-lib/util/string.ts';
import { isPreApplicationAdviceGiven, isPreApplicationCaseLinkable } from '../util/pre-application.ts';
import { SHARED_AUDIT_ACTIONS } from '@pins/crowndev-lib/audit/shared-actions.ts';
import { recordAuditSafely } from '@pins/crowndev-lib/audit/record.ts';
import { getAuditUserId } from '@pins/crowndev-lib/audit/user.ts';
import { CASE_DATA_MODEL } from '@pins/crowndev-lib/util/types.ts';
import { getAnswers } from '@pins/crowndev-lib/util/answers.ts';
import type { S62aCreateCaseLocals } from './locals.ts';
import { S62aManageNotificationService } from '../util/notification-service.ts';
import { sendS62aNotificationAndUpdateFlag } from '@pins/crowndev-lib/util/notification-wrapper.ts';
import {
	isConnectedApplication,
	toConnectedLbcCreateInput,
	toConnectedPlanningCreateInput,
	toLbcReference
} from './connected-application.ts';

type TransactionClient = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

export function buildSaveController(service: ManageService): AsyncRequestHandlerWithLocals<S62aCreateCaseLocals> {
	const { db, logger, s62aNotifyClient } = service;
	// At some point we may want to have this on the actual ManageService
	const notificationService = new S62aManageNotificationService(s62aNotifyClient, logger);
	return async (req, res) => {
		const answers = getAnswers<S62aCreateCaseAnswers>(res);

		// A planning permission case and an LBC case, sharing one set of shared details
		const isConnected = isConnectedApplication(answers);

		const { id, status, reference, lbcCase } = await db.$transaction(async ($tx) => {
			if (
				answers.applicationPhase === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION &&
				answers.preApplicationAdviceId === PRE_APPLICATION_ADVICE_ID.PINS
			) {
				if (!answers.preApplicationCaseId) {
					throw new Error('Pre-application case is required when advice was given by PINS');
				}
				if (!(await isPreApplicationCaseLinkable($tx, answers.preApplicationCaseId))) {
					throw new Error('Selected pre-application case is withdrawn or already linked to an application');
				}
			}

			async function createCase(
				caseRef: string,
				toInput: (input: Prisma.S62aCaseCreateInput) => Prisma.S62aCaseCreateInput = (input) => input
			) {
				const input = toInput(toCreateInput(answers, caseRef));

				logger.info({ reference: caseRef }, 'creating a new s62a case');
				const created = await $tx.s62aCase.create({ data: input });
				logger.info({ reference: caseRef }, 'created a new s62a case');

				const phase = answers?.applicationPhase;

				const isPhasePopulated =
					phase === PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION ||
					phase === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION;

				if (isPhasePopulated) {
					logger.info({ reference: caseRef }, 'creating folders for s62a case');

					const needsAdviceFolder =
						phase === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION &&
						isPreApplicationAdviceGiven(answers.preApplicationAdviceId);

					const foldersToCreate = [
						...findFolders(phase, FOLDERS_MAP),
						...(needsAdviceFolder ? [PRE_APPLICATION_ADVICE_FOLDER] : [])
					];
					await createFolders(foldersToCreate, created.id, $tx);

					logger.info({ reference: caseRef }, 'created folders for s62a case');
				}

				return created;
			}

			const generatedRef = await generateS62aReference($tx, answers.applicationPhase);

			const created = await createCase(generatedRef, isConnected ? toConnectedPlanningCreateInput : undefined);

			// The LBC case uses the planning permission case's shared details, so the two are connected
			let lbcCase: { id: string; reference: string } | undefined;
			if (isConnected) {
				const lbcReference = toLbcReference(generatedRef);
				const createdLbc = await createCase(lbcReference, (input) =>
					toConnectedLbcCreateInput(input, created.sharedDetailsId)
				);
				lbcCase = { id: createdLbc.id, reference: lbcReference };
			}

			return {
				id: created.id,
				status: created.s62aStatusId,
				reference: generatedRef,
				lbcCase
			};
		});

		// Recorded once the case has been committed, so a failed create is never recorded.
		// Each case of a connected application has its own history.
		const userId = getAuditUserId(req.session?.account?.localAccountId);
		const createdCases = lbcCase ? [{ id, reference }, lbcCase] : [{ id, reference }];
		await recordAuditSafely({
			service,
			dataModel: CASE_DATA_MODEL.S62A,
			entries: createdCases.map((createdCase) => ({
				caseId: createdCase.id,
				userId,
				action: SHARED_AUDIT_ACTIONS.CASE_CREATED,
				metadata: { reference: createdCase.reference }
			})),
			logContext: { caseId: id }
		});

		// Notifications for connected applications are sent manually, so the right ones go out once
		if (!isConnected) {
			const emailPromise = notificationService.processAcknowledgementPreNotification(
				answers,
				reference,
				{ major: service.s62aMajorContactEmail, nonMajor: service.s62aNonMajorContactEmail },
				true
			);

			sendS62aNotificationAndUpdateFlag(
				emailPromise,
				service,
				id,
				'acknowledgePreNotificationEmailSent',
				'Send Acknowledgement Pre-notification',
				req
			);
		}

		clearDataFromSession({
			req,
			journeyId: JOURNEY_ID,
			replaceWith: {
				id,
				status: sentenceCase(status ?? S62A_STATUS_ID.NEW),
				reference,
				...(lbcCase ? { lbcId: lbcCase.id, lbcReference: lbcCase.reference } : {})
			}
		});

		res.redirect(`${req.baseUrl}/success`);
	};
}

/**
 * Instantiates and calls mapper class to handle the entire
 * creation process.
 */
export function toCreateInput(
	answers: S62aCreateCaseAnswers,
	reference: string,
	options: CreateInputOptions = {}
): Prisma.S62aCaseCreateInput {
	const mapper = new S62aCaseMapper(answers, reference, options);
	return mapper.generateCreateInput();
}

/**
 * Safely extracts the 7-digit ID from within a S62A reference.
 * Works for both formats: 'S62A/YYYY/XXXXXXX/PRE' and 'S62A/YYYY/XXXXXXX'
 */
function idFromS62aReference(reference: string): number | null {
	const parts = reference.split('/');

	const idPart = parts[2];
	if (!idPart || idPart.length !== 7) return null;

	const parsed = parseInt(idPart);
	return isNaN(parsed) ? null : parsed;
}

/**
 * Generates a new case reference formatted for S62A applications.
 */
export async function generateS62aReference(
	db: TransactionClient,
	applicationPhaseId: string | undefined,
	date: Date = new Date()
): Promise<string> {
	if (!applicationPhaseId) throw new Error('applicationPhase needed for reference generation');

	const year = date.getFullYear().toString();
	const yearPrefix = `S62A/${year}/`;

	const latestCase = await db.s62aCase.findFirst({
		where: {
			reference: {
				startsWith: yearPrefix
			}
		},
		select: { reference: true },
		orderBy: {
			reference: 'desc'
		}
	});

	let latestId = 0;
	if (latestCase?.reference) {
		const id = idFromS62aReference(latestCase.reference);
		if (id !== null) {
			latestId = id;
		}
	}

	const nextId = (latestId + 1).toString().padStart(7, '0');
	const isPreApp = applicationPhaseId === PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION;

	return isPreApp ? `S62A/${year}/${nextId}/PRE` : `S62A/${year}/${nextId}`;
}

/**
 * Controller that populates the success page allowing user to see their new
 * case reference and go to its new details page.
 */
export function buildSuccessController(): RequestHandler {
	return (req, res) => {
		const data = req.session?.forms && req.session?.forms[JOURNEY_ID];

		if (!data || typeof data !== 'object' || !('id' in data) || !('reference' in data)) {
			throw new Error('invalid create case session');
		}

		if (!data.id || typeof data.id !== 'string' || !data.reference || typeof data.reference !== 'string') {
			throw new Error('Case ID or reference missing');
		}

		const lbcCase = getLbcCaseFromSession(data);

		clearDataFromSession({ req, journeyId: JOURNEY_ID });

		res.render('views/s62a/cases/create-a-case/success.njk', {
			reference: data.reference,
			caseStatus: data.status,
			caseListUrl: '/s62a/cases',
			caseDetailsUrl: `/s62a/cases/${data.id}`,
			// The LBC case of a connected application, created alongside it
			lbcCase: lbcCase && {
				reference: lbcCase.reference,
				caseDetailsUrl: `/s62a/cases/${lbcCase.id}`
			}
		});
	};
}

/**
 * The LBC case saved to the session when a connected application was created.
 */
function getLbcCaseFromSession(data: object): { id: string; reference: string } | undefined {
	if (!('lbcId' in data) && !('lbcReference' in data)) {
		return undefined;
	}
	if (
		!('lbcId' in data) ||
		!('lbcReference' in data) ||
		typeof data.lbcId !== 'string' ||
		!data.lbcId ||
		typeof data.lbcReference !== 'string' ||
		!data.lbcReference
	) {
		throw new Error('Connected application LBC case ID or reference missing');
	}
	return { id: data.lbcId, reference: data.lbcReference };
}
