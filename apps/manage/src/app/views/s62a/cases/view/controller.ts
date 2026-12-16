import type { ManageService } from '#service';
import { notFoundHandler } from '@pins/crowndev-lib/middleware/errors.ts';
import type { AsyncRequestHandler } from '@planning-inspectorate/core/util';
import {
	BOOLEAN_OPTIONS,
	dateIsBeforeToday,
	dateIsToday,
	clearDataFromSession,
	JourneyResponse,
	list
} from '@planning-inspectorate/dynamic-forms';
import { createJourney, JOURNEY_ID } from './journey.ts';
import { getQuestions } from './questions.ts';
import { getOptionalStringParams, getStringParam } from '@pins/crowndev-lib/util/params.ts';
import {
	APPLICANT_TYPE_ID,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID,
	VIEW_TAB_ID,
	VIEW_TABS
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { type S62aCaseDbModel, s62aCaseToViewModel, type S62aCaseViewModel } from './view-model.ts';
import { isUnsafeObjectKey } from '@pins/crowndev-lib/util/session.ts';
import { BannerBuilder } from '@pins/crowndev-lib/views/banner/banner-builder.ts';
import { getConnectedApplicationBannerLink } from '../util/connected-application.ts';
import { S62A_VIEW_SELECT_INCLUDE } from './constants.ts';
import { combineSessionAndDbData } from '@pins/crowndev-lib/util/merge-data.ts';
import { buildUserDisplayNameMap, getEntraGroupMembers } from '@pins/crowndev-lib/util/entra-groups.ts';
import {
	getResidentialPrompt,
	getResidentialTotals,
	type ResidentialAnswers,
	residentialTotalAnswers
} from '../util/residential-totals.ts';
import { formatDateTime } from '@pins/crowndev-lib/util/date-util.ts';
import { CASE_DATA_MODEL } from '@pins/crowndev-lib/util/types.ts';
import { getNonResidentialTotals, nonResidentialTotalAnswers } from '../util/non-residential-totals.ts';
import { getPreApplicationCaseOptions, showPreApplicationTab } from '../util/pre-application.ts';
import { popSessionData } from '@pins/crowndev-lib/util/session.ts';
import type { Request, Response } from 'express';
import type { ApplicantOrganisationAnswer } from '../util/party-types.ts';
import { randomUUID } from 'node:crypto';
import { escapeHtml } from '@pins/crowndev-lib/util/string.ts';
import { isDefined } from '@pins/crowndev-lib/util/boolean.ts';

export function buildViewCaseDetails(): AsyncRequestHandler {
	return async (req, res) => {
		const id = getStringParam(req.params, 'id');

		const reference = getStringParam(res?.locals?.journeyResponse?.answers, 'reference');
		const answers = getJourneyAnswers(res);

		const applicationPhase = getStringParam(res?.locals?.journeyResponse?.answers, 'applicationPhaseId');
		const banner = getBannerMessages(id, res, req);
		const baseUrl = req.baseUrl;
		const lastModified = res.locals.lastModified as { updatedDate: string | null; by: string | null } | undefined;
		const lastModifiedDate = lastModified?.updatedDate ?? '-';
		const createdDate = res.locals.createdDate;
		const publishDate = getJourneyAnswers(res)?.publishDate;
		const casePublished = publishDate && (dateIsToday(publishDate) || dateIsBeforeToday(publishDate));
		// Legacy-published cases can't be published or unpublished from this service
		const publishedToLegacyGovUk = answers?.publishedToLegacyGovUk === true;

		// Show publish case validation errors

		const errors = popSessionData(req, id, 'publishErrors', [], 'cases');

		if (errors && errors.length > 0) {
			res.locals.errorSummary = errors;
		}

		// We clear the journey session on list page load to avoid ghost data.
		clearDataFromSession({ req, journeyId: JOURNEY_ID });

		// Most tabs are hidden by phase via their static `hide` value. The pre-application
		// tab also depends on an answer, so it has its own filter. If a second tab needs
		// answer-based visibility, replace `hide` with a predicate on each tab (for example
		// `hide?: (answers) => boolean`) rather than adding another special case here.
		const viewTabsToShow = VIEW_TABS.filter((tab) => tab.hide !== applicationPhase).filter(
			(tab) => tab.id !== VIEW_TAB_ID.PRE_APPLICATION || showPreApplicationTab(answers)
		);

		await list(req, res, '', {
			caseId: id,
			reference,
			casePublished,
			publishedToLegacyGovUk,
			applicationPhase,
			baseUrl,
			backLinkUrl: '/s62a/cases',
			backLinkText: 'Back to all cases',
			currentUrl: req.originalUrl,
			currentTab: req.params.tab || VIEW_TAB_ID.OVERVIEW,
			viewTabs: viewTabsToShow,
			viewTabIds: VIEW_TAB_ID,
			// URL without the /:tab slug, needed for routing uses in FE.
			cleanUrl: `/s62a/cases/${id}`,
			banner,
			foldersUrl: `/s62a/cases/${id}/case-folders`,
			lastModifiedDate,
			createdDate
		});
	};
}

export function buildGetJourneyMiddleware(service: ManageService, isQuestionView: boolean): AsyncRequestHandler {
	const { db, logger, getEntraClient, audit } = service;
	const groupIds = service.entraGroupIds;

	return async (req, res, next) => {
		const id = getStringParam(req.params, 'id');
		const { section, manageListQuestion, manageListItemId } = getOptionalStringParams(req.params, [
			'section',
			'manageListQuestion',
			'manageListItemId'
		]);

		logger.info({ id }, 'view S62A case');

		const s62aCase = await db.s62aCase.findUnique({
			include: S62A_VIEW_SELECT_INCLUDE,
			where: { id }
		});

		if (s62aCase === null) {
			return notFoundHandler(req, res);
		}

		const groupMembers = await getEntraGroupMembers({
			logger,
			initClient: getEntraClient,
			session: req.session,
			groupIds
		});

		const userIds = getCaseUsers(s62aCase);

		const userMap = await buildUserDisplayNameMap(groupMembers, userIds, {
			logger,
			initClient: getEntraClient,
			session: req.session
		});

		const answers = s62aCaseToViewModel(s62aCase);
		const sessionAnswers = getJourneyAnswers(res);

		const finalAnswers = combineSessionAndDbData(answers, sessionAnswers);

		// Derived after the merge so an entry added this session is counted, and
		// so a stale session copy of a total cannot win over the current figure.
		const residentialTotals = getResidentialTotals(finalAnswers);
		Object.assign(finalAnswers, residentialTotalAnswers(finalAnswers, residentialTotals));
		Object.assign(finalAnswers, nonResidentialTotalAnswers(finalAnswers, getNonResidentialTotals(finalAnswers)));

		const currentTab = getStringParam(req.params, 'tab');
		if (currentTab === VIEW_TAB_ID.CASE_AUDIT) {
			res.locals.lastModified = await audit.getLastModifiedInfo(id, groupMembers, CASE_DATA_MODEL.S62A);
		}
		const createdDate = formatDateTime(s62aCase.createdDate);

		// Only queried when the PINS select will actually be built
		const preApplicationCaseOptions =
			finalAnswers.applicationPhaseId === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION &&
			finalAnswers.preApplicationAdviceId === PRE_APPLICATION_ADVICE_ID.PINS
				? await getPreApplicationCaseOptions(db, id)
				: [];

		// ID → reference for the linkable pre-application cases, so the case
		// history can show a newly linked case by its reference
		res.locals.preApplicationCaseReferences = new Map(
			preApplicationCaseOptions.map((option) => [option.value, option.text])
		);

		const questions = getQuestions(answers, {
			isQuestionView,
			groupMembers,
			userMap,
			manageListItemId,
			proposedHousing: finalAnswers.manageProposedHousing,
			existingHousing: finalAnswers.manageExistingHousing,
			nonResidentialFloorspace: finalAnswers.manageNonResidentialFloorspace,
			residentialTotals,
			preApplicationCaseOptions,
			preselectedApplicantOrganisationId: getPreselectedApplicantOrganisation(req),
			caseTeamInspectors: finalAnswers.manageCaseTeamInspectors
		});

		type QuestionBase = { fieldName?: string; title?: string };

		const fieldDisplayNames: Record<string, string> = Object.fromEntries(
			(Object.values(questions) as QuestionBase[])
				.filter((q): q is QuestionBase & { fieldName: string; title: string } => Boolean(q?.fieldName && q?.title))
				.map((q) => [q.fieldName, q.title])
		);

		// Entra user ID → display name, so the case history shows names rather than IDs
		res.locals.userDisplayNameMap = new Map(
			Object.values(groupMembers)
				.flat()
				.map((member) => [member.id, member.displayName])
		);

		res.locals.fieldDisplayNames = fieldDisplayNames;
		res.locals.createdDate = createdDate;

		res.locals.originalAnswers = { ...answers };
		// @ts-expect-error - we haven't defined the view model on the locals object
		res.locals.journeyResponse = new JourneyResponse(JOURNEY_ID, 'ref', finalAnswers);
		res.locals.journey = createJourney(questions, res.locals.journeyResponse, req);

		// set a back link to the case details page when viewing a section/question not within a manage list question
		if (section && !manageListQuestion) {
			res.locals.backLinkUrl = req.baseUrl;
		}

		// set a back link to the case details page when on an edit page
		if (!res.locals.backLinkUrl) {
			const originalUrl = typeof req.originalUrl === 'string' ? req.originalUrl : '';
			if (/\/edit\/?$/.test(originalUrl)) {
				res.locals.backLinkUrl = req.baseUrl;
			}
		}

		if (next) next();
	};
}

/**
 * Builds out the various banners we will need on the case details page
 */
export function getBannerMessages(id: string, res: Response, req: Request) {
	if (res.locals.errorSummary) {
		return null;
	}

	const bannerBuilder = new BannerBuilder();

	// Connected application (planning permission + LBC): link to the other case
	const connectedApplicationLink = getConnectedApplicationBannerLink(getJourneyAnswers(res));
	if (connectedApplicationLink) {
		bannerBuilder.addLinkedCase(connectedApplicationLink);
	}
	const caseUpdated = readCaseUpdatedSession(req, id);

	clearCaseUpdatedSession(req, id);

	const publishDate = getJourneyAnswers(res)?.publishDate;
	const casePublished = publishDate && (dateIsToday(publishDate) || dateIsBeforeToday(publishDate));

	if (caseUpdated && casePublished) {
		bannerBuilder.addSuccessText('Application has been updated.');
		bannerBuilder.addSuccessText('Any updates made to this case will be automatically published.');
	} else if (caseUpdated) {
		bannerBuilder.addSuccessText('Case has been updated.');
	}

	if (req.params.tab === VIEW_TAB_ID.CONTACTS) {
		const answers = getJourneyAnswers(res);
		const prompts = answers ? applicantContactPromptMessages(answers, id) : [];

		for (const prompt of prompts) {
			bannerBuilder.addInfoTrustedSingleLineHtml(prompt);
		}
	}

	if (req.params.tab === VIEW_TAB_ID.RESIDENTIAL) {
		const answers = getJourneyAnswers(res);
		const prompt = answers && residentialPromptMessage(answers, id);

		if (prompt) {
			bannerBuilder.addInfoTrustedSingleLineHtml(prompt);
		}
	}

	const successParam = req.query.success;
	const casePublishSuccess = successParam === 'published' && casePublished;

	if (casePublishSuccess) {
		bannerBuilder.addSuccessText('Application published');
		return bannerBuilder.build();
	}

	const caseUnpublishSuccess = successParam === 'unpublish' && !casePublished;
	if (caseUnpublishSuccess) {
		bannerBuilder.addSuccessText('Application unpublished');
		return bannerBuilder.build();
	}

	return bannerBuilder.build();
}

/**
 * The prompt for whichever residential side is still outstanding, when the
 * other side is known and so the net total is only one answer away. Null when
 * there's nothing to prompt for.
 */
export function residentialPromptMessage(answers: ResidentialAnswers, id: string): string | null {
	const side = getResidentialPrompt(getResidentialTotals(answers));
	if (!side) {
		return null;
	}

	// Skip the gating boolean when it's already answered - in that state the
	// side is outstanding because it has no entries, not because the question
	// is unanswered, so send the user straight to the add-to-list.
	const gateAnswered =
		(side === 'existing' ? answers.hasExistingHousing : answers.hasProposedHousing) === BOOLEAN_OPTIONS.YES;

	const sideUrl = `/s62a/cases/${id}/residential/${side}`;
	const href = gateAnswered ? `${sideUrl}/housing` : `${sideUrl}/has-${side}`;

	// id is a validated uuid and side is a literal, so the anchor is trusted.
	return `<a class="govuk-link" href="${href}">Add ${side} housing</a> to calculate Total net gain or loss of residential units`;
}

type ApplicantContactPromptAnswers = Pick<
	S62aCaseViewModel,
	'applicantType' | 'hasAgent' | 'manageApplicantOrganisations' | 'manageApplicantContactDetails'
>;

/**
 * Query parameter the contact prompt uses to pre-select an organisation on the
 * 'What are the applicant's contact details?' page.
 */
export const PRESELECTED_ORGANISATION_QUERY = 'organisation';

/**
 * A prompt per applicant organisation that has no contact, each linking to a
 * new applicant contact with that organisation pre-selected. Empty when every
 * organisation has a contact.
 *
 * Mirrors the Create a case rule (getApplicantContactsValidator): contacts are
 * only required for organisation applicants without an agent.
 */
export function applicantContactPromptMessages(
	answers: ApplicantContactPromptAnswers,
	id: string,
	newItemId: () => string = randomUUID
): string[] {
	if (answers.applicantType !== APPLICANT_TYPE_ID.ORGANISATION || answers.hasAgent === BOOLEAN_OPTIONS.YES) {
		return [];
	}

	const contacts = answers.manageApplicantContactDetails ?? [];
	// /s62a/cases/:id/:tab/:section/:question - the Contacts tab and its section are both 'contacts'
	const contactsListUrl = `/s62a/cases/${id}/${VIEW_TAB_ID.CONTACTS}/contacts/check-applicant-contact-details`;

	return (answers.manageApplicantOrganisations ?? [])
		.filter(
			(org): org is ApplicantOrganisationAnswer & { id: string } =>
				Boolean(org.id) && !contacts.some((contact) => contact.applicantContactOrganisation === org.id)
		)
		.map((org) => {
			// A fresh item id per link, as the manage list's own 'Add' link does
			const href = `${contactsListUrl}/add/${newItemId()}/applicant-contact?${PRESELECTED_ORGANISATION_QUERY}=${encodeURIComponent(org.id)}`;
			return `<a class="govuk-link" href="${href}">Add a contact for ${escapeHtml(org.organisationName)}</a>`;
		});
}

/**
 * The organisation to pre-select on a new applicant contact, from the prompt's
 * link. Anything that isn't one organisation id is ignored, and an id that isn't
 * one of the case's organisations matches no option, so nothing is selected.
 */
function getPreselectedApplicantOrganisation(req: Request): string | undefined {
	const query: unknown = req.query;
	if (!query || typeof query !== 'object') {
		return undefined;
	}
	const value: unknown = (query as Record<string, unknown>)[PRESELECTED_ORGANISATION_QUERY];
	return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * Read a case updated flag from the session
 */
export function readCaseUpdatedSession(req: Request, id: string): boolean {
	if (!req.session || isUnsafeObjectKey(id)) {
		return false;
	}

	const caseProps = (req.session?.cases && req.session.cases[id]) || {};
	return Boolean(caseProps.updated);
}

/**
 * Clear a case updated flag from the session
 */
export function clearCaseUpdatedSession(req: Request, id: string): void {
	if (!req.session) {
		return;
	}

	if (isUnsafeObjectKey(id)) {
		throw new Error('Unsafe object key detected');
	}

	const caseProps = (req.session?.cases && req.session.cases[id]) || {};
	delete caseProps.updated;
}

/**
 * Get the journey answers
 */
function getJourneyAnswers(res: Response): S62aCaseViewModel | undefined {
	// @ts-expect-error -- TODO: remove once Response Locals typing is fixed (follow-up PR); answers is typed as CrownDevelopmentViewModel here

	return res.locals.journeyResponse?.answers as S62aCaseViewModel;
}

/**
 * Gets all the currently assigned user entra ids for the various
 * associations on the case table.
 *
 * e.g. case officers, inspectors, readers etc.
 */
function getCaseUsers(caseToView: S62aCaseDbModel): string[] {
	const sharedDetails = caseToView.SharedDetails;
	const caseOfficer = sharedDetails.CaseOfficer?.idpUserId;
	const assessor = caseToView.AssessorInspector?.idpUserId;
	const planningOfficer = sharedDetails.PlanningOfficer?.idpUserId;
	const reader = sharedDetails.Reader?.idpUserId;
	const inspectors = sharedDetails.Inspectors?.flatMap((inspector) => inspector.User.idpUserId) || [];

	const userIds = [caseOfficer, assessor, planningOfficer, reader, ...inspectors];

	return [...new Set(userIds.filter(isDefined))];
}
