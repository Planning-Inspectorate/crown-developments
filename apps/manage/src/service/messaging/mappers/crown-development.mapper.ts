import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import type { Schemas } from '@planning-inspectorate/data-model';
import {
	APPLICATION_TYPES,
	APPLICATION_SUB_TYPES,
	ORGANISATION_ROLES_ID,
	CONTACT_PREFERENCE_ID,
	APPLICATION_STATUS,
	APPLICATION_STAGE,
	CATEGORIES,
	APPLICATION_DECISION_OUTCOME,
	APPLICATION_PROCEDURE
} from '@pins/crowndev-database/src/seed/data-static.ts';
import { mapAddressToOdwSchema, type Address } from '@pins/crowndev-lib/odw/mappers/address.mapper.ts';
import { CASE_TYPE } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import { mapToCoordinatesString } from '@pins/crowndev-lib/util/site-coordinates.ts';

const addressSelect = {
	id: true,
	line1: true,
	line2: true,
	townCity: true,
	county: true,
	postcode: true
} as const satisfies Prisma.AddressSelect;

export const organisationsArgs = {
	select: {
		role: true,
		organisationId: true,
		Organisation: {
			select: {
				name: true,
				Address: { select: addressSelect },
				OrganisationToContact: {
					select: {
						Contact: {
							select: {
								id: true,
								contactPreferenceId: true,
								orgName: true,
								jobTitleOrRole: true
							}
						}
					}
				}
			}
		}
	}
} as const satisfies Prisma.CrownDevelopment$OrganisationsArgs;

export const crownDevelopmentOdwInclude = {
	Lpa: { select: { pinsCode: true } },
	SecondaryLpa: { select: { pinsCode: true } },
	Organisations: { ...organisationsArgs },
	SiteAddress: true,
	Event: true
} as const satisfies Prisma.CrownDevelopmentInclude;

export type CrownDevelopmentOdwPayload = Prisma.CrownDevelopmentGetPayload<{
	include: typeof crownDevelopmentOdwInclude;
}>;

type OrganisationPayload = CrownDevelopmentOdwPayload['Organisations'][number];

// Use the shared ODW address shape instead of the data-model package's merged Address interface.
// TODO switch back to Schemas.Address once the data-model package resolves this.
type OrganisationOdwSchema = Omit<Schemas.Organisation, 'organisationAddress'> & {
	organisationAddress: Address[] | null;
};
type CrownDevelopmentOdwSchema = Omit<Schemas.CrownDevelopmentApplication, 'siteAddress' | 'organisations'> & {
	siteAddress: Address[] | null;
	organisations: OrganisationOdwSchema[];
};

export function mapCrownDevelopmentToOdwSchema(update: CrownDevelopmentOdwPayload): CrownDevelopmentOdwSchema {
	return {
		...mapCoreCaseDetails(update),
		...mapParties(update),
		...mapSiteDetails(update),
		...mapApplicationProgress(update),
		...mapApplicationClassification(update),
		...mapCaseTeam(update),
		...mapApplicationCategory(update),
		...mapEnvironmentalDetails(update),
		...mapProcedureAndEvent(update),
		...mapFeesAndCosts(update)
	};
}

function mapCoreCaseDetails(update: CrownDevelopmentOdwPayload) {
	return {
		id: update.id,
		reference: update.reference,
		createdDate: update.createdDate.toISOString(),
		type: formatIdToDisplayName(update.typeId, APPLICATION_TYPES, 'typeId'),
		caseType: CASE_TYPE.crown,
		updatedDate: update.updatedDate?.toISOString() ?? null,
		subType: formatNullableIdToDisplayName(update.subTypeId, APPLICATION_SUB_TYPES, 'subTypeId'),
		linkedParentId: update.linkedParentId,
		description: update.description
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapParties(update: CrownDevelopmentOdwPayload) {
	const context = toCaseContext(update);
	return {
		hasAgent: update.hasAgent,
		primaryLPACode: update.Lpa.pinsCode ?? undefined, // Should always be set but a pinsCode might not exist
		secondaryLPACode: update.SecondaryLpa?.pinsCode ?? null,
		organisations: update.Organisations.map((org) => mapOrganisations(org, context))
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapSiteDetails(update: CrownDevelopmentOdwPayload) {
	return {
		siteAddress: update.SiteAddress
			? [mapAddressToOdwSchema({ ...toCaseContext(update), address: update.SiteAddress, addressType: 'site' })]
			: null,
		siteEasting: update.siteEasting !== null ? mapToCoordinatesString(update.siteEasting) : null,
		siteNorthing: update.siteNorthing !== null ? mapToCoordinatesString(update.siteNorthing) : null,
		siteArea: update.siteArea?.toNumber() ?? null,
		isGreenBelt: update.isGreenBelt,
		siteIsVisibleFromPublicLand: update.siteIsVisibleFromPublicLand,
		siteVisitDate: update.siteVisitDate?.toISOString() ?? null
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapApplicationProgress(update: CrownDevelopmentOdwPayload) {
	return {
		expectedDateOfSubmission: update.expectedDateOfSubmission?.toISOString() ?? null,
		applicationStatus: update.statusId
			? formatIdToDisplayName(update.statusId, APPLICATION_STATUS, 'statusId')
			: undefined,
		applicationStage: formatNullableIdToDisplayName(update.stageId, APPLICATION_STAGE, 'stageId'),
		notNationallyImportantEmailSent: update.notNationallyImportantEmailSent,
		lpaReference: update.lpaReference,
		applicationReceivedDate: update.applicationReceivedDate?.toISOString() ?? null,
		applicationReceivedDateEmailSent: update.applicationReceivedDateEmailSent,
		applicationAcceptedDate: update.applicationAcceptedDate?.toISOString() ?? null,
		lpaQuestionnaireSentDate: update.lpaQuestionnaireSentDate?.toISOString() ?? null,
		lpaQuestionnaireReceivedDate: update.lpaQuestionnaireReceivedDate?.toISOString() ?? null,
		lpaQuestionnaireReceivedEmailSent: update.lpaQuestionnaireReceivedEmailSent,
		publishDate: update.publishDate?.toISOString() ?? null,
		pressNoticeDate: update.pressNoticeDate?.toISOString() ?? null,
		neighboursNotifiedByLpaDate: update.neighboursNotifiedByLpaDate?.toISOString() ?? null,
		siteNoticeByLpaDate: update.siteNoticeByLpaDate?.toISOString() ?? null,
		targetDecisionDate: update.targetDecisionDate?.toISOString() ?? null,
		extendedTargetDecisionDate: update.extendedTargetDecisionDate?.toISOString() ?? null,
		recoveredDate: update.recoveredDate?.toISOString() ?? null,
		recoveredReportSentDate: update.recoveredReportSentDate?.toISOString() ?? null,
		withdrawnDate: update.withdrawnDate?.toISOString() ?? null,
		decisionDate: update.decisionDate?.toISOString() ?? null,
		originalDecisionDate: update.originalDecisionDate?.toISOString() ?? null,
		decisionOutcome: formatNullableIdToDisplayName(
			update.decisionOutcomeId,
			APPLICATION_DECISION_OUTCOME,
			'decisionOutcomeId'
		),
		turnedAwayDate: update.turnedAwayDate?.toISOString() ?? null,
		representationsPublishDate: update.representationsPublishDate?.toISOString() ?? null,
		representationsPeriodStartDate: update.representationsPeriodStartDate?.toISOString() ?? null,
		representationsPeriodEndDate: update.representationsPeriodEndDate?.toISOString() ?? null
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapApplicationClassification(update: CrownDevelopmentOdwPayload) {
	return {
		nationallyImportant: update.nationallyImportant,
		nationallyImportantConfirmationDate: update.nationallyImportantConfirmationDate?.toISOString() ?? null,
		containsDistressingContent: update.containsDistressingContent,
		category: formatNullableIdToDisplayName(update.categoryId, CATEGORIES, 'categoryId'),
		healthAndSafetyIssue: update.healthAndSafetyIssue
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapCaseTeam(update: CrownDevelopmentOdwPayload) {
	return {
		// TODO: CROWN-1806 - Manage list to change our approach
		inspector1Id: update.inspector1Id,
		inspector2Id: update.inspector2Id,
		inspector3Id: update.inspector3Id,
		assessorInspectorId: update.assessorInspectorId,
		caseOfficerId: update.caseOfficerId,
		planningOfficerId: update.planningOfficerId
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapApplicationCategory(update: CrownDevelopmentOdwPayload) {
	return {
		environmentalImpactAssessment: update.environmentalImpactAssessment,
		developmentPlan: update.developmentPlan,
		rightOfWay: update.rightOfWay
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapEnvironmentalDetails(update: CrownDevelopmentOdwPayload) {
	return {
		eiaScreening: update.eiaScreening,
		eiaScreeningOutcome: formatEiaScreeningOutcome(update.eiaScreeningOutcome),
		environmentalStatementReceivedDate: update.environmentalStatementReceivedDate?.toISOString() ?? null
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapProcedureAndEvent(update: CrownDevelopmentOdwPayload) {
	return {
		procedure: formatNullableIdToDisplayName(update.procedureId, APPLICATION_PROCEDURE, 'procedureId'),
		procedureNotificationDate: update.procedureNotificationDate?.toISOString() ?? null,
		eventDate: update.Event?.date?.toISOString() ?? null,
		eventPrepDuration: update.Event?.prepDuration?.toNumber() ?? null,
		eventSittingDuration: update.Event?.sittingDuration?.toNumber() ?? null,
		eventReportingDuration: update.Event?.reportingDuration?.toNumber() ?? null,
		eventVenue: update.Event?.venue ?? null,
		eventNotificationDate: update.Event?.notificationDate?.toISOString() ?? null,
		eventIssuesReportPublishedDate: update.Event?.issuesReportPublishedDate?.toISOString() ?? null,
		eventStatementsDate: update.Event?.statementsDate?.toISOString() ?? null,
		eventCaseManagementConferenceDate: update.Event?.caseManagementConferenceDate?.toISOString() ?? null,
		eventPreMeetingDate: update.Event?.preMeetingDate?.toISOString() ?? null,
		eventProofsOfEvidenceDate: update.Event?.proofsOfEvidenceDate?.toISOString() ?? null
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

function mapFeesAndCosts(update: CrownDevelopmentOdwPayload) {
	return {
		hasApplicationFee: update.hasApplicationFee,
		applicationFee: update.applicationFee?.toNumber() ?? null,
		applicationFeeReceivedDate: update.applicationFeeReceivedDate?.toISOString() ?? null,
		eligibleForFeeRefund: update.eligibleForFeeRefund,
		applicationFeeRefundAmount: update.applicationFeeRefundAmount?.toNumber() ?? null,
		applicationFeeRefundDate: update.applicationFeeRefundDate?.toISOString() ?? null,
		cilLiable: update.cilLiable,
		cilAmount: update.cilAmount?.toNumber() ?? null,
		bngExempt: update.bngExempt,
		hasCostsApplications: update.hasCostsApplications,
		costsApplicationsComment: update.costsApplicationsComment
	} satisfies Partial<CrownDevelopmentOdwSchema>;
}

/**
 * Convert
 */
function formatIdToDisplayName<T extends readonly { id: string; displayName: string }[]>(
	id: string,
	values: T,
	fieldName: string
): T[number]['displayName'] {
	const value = values.find((item) => item.id === id);
	if (!value) {
		throw new Error(`Unknown ${fieldName}: ${id}`);
	}
	return value.displayName;
}

/**
 *
 * @param id
 * @param values
 * @param fieldName
 */
function formatNullableIdToDisplayName<T extends readonly { id: string; displayName: string }[]>(
	id: string | null,
	values: T,
	fieldName: string
): T[number]['displayName'] | null {
	if (id === null) {
		return null;
	}
	return formatIdToDisplayName(id, values, fieldName);
}

function formatEiaScreeningOutcome(eiaScreeningOutcome: CrownDevelopmentOdwPayload['eiaScreeningOutcome']) {
	if (typeof eiaScreeningOutcome === 'boolean') {
		return eiaScreeningOutcome ? 'required' : 'not required';
	}
	return eiaScreeningOutcome;
}

function mapOrganisations(update: OrganisationPayload, context: CaseContext): OrganisationOdwSchema {
	const { Organisation: org } = update;
	return {
		contactRoleType: toContactRoleType(update.role),
		organisationId: update.organisationId,
		organisationName: org.name ?? null,
		organisationAddress: org.Address
			? [mapAddressToOdwSchema({ ...context, address: org.Address, addressType: 'organisation' })]
			: null,
		contacts: org.OrganisationToContact.map(({ Contact: c }) => ({
			contactId: c.id,
			contactPreference: toContactPreference(c.contactPreferenceId),
			writtenRepOrgName: c.orgName ?? null,
			writtenRepJobTitleorRole: c.jobTitleOrRole ?? null
		}))
	};
}

interface CaseContext {
	caseId: string;
	caseReference: string;
	caseType: typeof CASE_TYPE.crown;
}

function toCaseContext(update: CrownDevelopmentOdwPayload): CaseContext {
	return { caseId: update.id, caseReference: update.reference, caseType: CASE_TYPE.crown };
}

function toContactRoleType(role: string): Schemas.Organisation['contactRoleType'] {
	if (role === ORGANISATION_ROLES_ID.AGENT || role === ORGANISATION_ROLES_ID.APPLICANT) {
		return role;
	}
	throw new Error(`Unknown organisation roleId: ${role}`);
}

function toContactPreference(id: string | null): Schemas.Contact['contactPreference'] {
	if (id === CONTACT_PREFERENCE_ID.EMAIL || id === CONTACT_PREFERENCE_ID.POST) {
		return id;
	}
	return null;
}
