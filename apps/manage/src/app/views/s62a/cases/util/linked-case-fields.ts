import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';

/**
 * S62A connected applications (planning permission + listed building consent).
 *
 * Creating a 'Planning permission and listed building consent (LBC)' case creates two cases:
 * the planning permission case, and an LBC case whose linkedParentId points at it.
 *
 * Fields that are the same for both cases are stored once, on the planning permission case.
 * The LBC case leaves them empty and reads them from its parent, and edits to them made on
 * the LBC case are written to the parent. This avoids keeping two copies in step.
 *
 * Every field must be listed below. Adding a field to S62aCase or S62aDates without deciding
 * whether it is shared is a type error.
 */
export const LINKED_FIELD = Object.freeze({
	/** Stored on the planning permission case only, read by both cases */
	SHARED: 'shared',
	/** Stored on each case separately */
	OWN: 'own',
	/** A relation whose own fields are split between shared and own (see S62A_LINKED_DATES_FIELDS) */
	SPLIT: 'split'
} as const);

type LinkedFieldOwnership = typeof LINKED_FIELD.SHARED | typeof LINKED_FIELD.OWN;

export type S62aCaseFieldName = Exclude<keyof Prisma.S62aCaseSelect, '_count'>;
export type S62aDatesFieldName = Exclude<keyof Prisma.S62aDatesSelect, 'S62aCase'>;

const { SHARED, OWN, SPLIT } = LINKED_FIELD;

/**
 * Which S62aCase fields are shared between the two cases of a connected application.
 * Foreign keys and their relations must have the same value.
 *
 * Source: 'S62A LBC vs Non-LBC Data Model Comparison' spreadsheet. Fields the spreadsheet does
 * not cover are OWN, so an edit never changes the other case by accident.
 */
export const S62A_LINKED_CASE_FIELDS = Object.freeze({
	// Structural, always per case
	id: OWN,
	reference: OWN,
	linkedParentId: OWN,
	ParentCase: OWN,
	ChildCases: OWN,
	createdDate: OWN,
	updatedDate: OWN,
	updatedById: OWN,
	/** Not covered by the spreadsheet */
	historicalReference: OWN,
	/** Set by data migration for legacy cases, which are never connected */
	publishedToLegacyGovUk: OWN,

	// Overview
	description: SHARED,
	likelyIssues: SHARED,
	/** Shared, but stored on both cases: it identifies the pair and can't be changed on a connected case */
	typeId: OWN,
	Type: OWN,
	subTypeId: OWN,
	SubType: OWN,
	classificationId: SHARED,
	Classification: SHARED,
	/** Not covered by the spreadsheet. Connected applications are always applications. */
	applicationPhaseId: OWN,
	ApplicationPhase: OWN,
	specialismId: SHARED,
	Specialism: SHARED,
	inspectorBandId: SHARED,
	InspectorBand: SHARED,
	lpaId: SHARED,
	Lpa: SHARED,
	hasSecondaryLpa: SHARED,
	secondaryLpaId: SHARED,
	SecondaryLpa: SHARED,
	siteAddressId: SHARED,
	SiteAddress: SHARED,
	siteEasting: SHARED,
	siteNorthing: SHARED,
	siteAreaInSquareMetres: SHARED,
	siteAreaOriginalUnitId: SHARED,
	SiteAreaOriginalUnit: SHARED,
	siteIsVisibleFromPublicLand: SHARED,
	/** The LBC application can be submitted later */
	expectedSubmissionDate: OWN,

	// Details
	categoryId: SHARED,
	Category: SHARED,
	procedureId: SHARED,
	Procedure: SHARED,
	/** Acceptance and validation may differ */
	s62aStatusId: OWN,
	S62aStatus: OWN,
	stageId: OWN,
	Stage: OWN,
	/** The LPA usually gives each application its own reference */
	lpaReference: OWN,
	/** Not covered by the spreadsheet */
	listedBuildingReference: OWN,
	isGreenBelt: SHARED,
	healthAndSafetyIssue: SHARED,
	cilLiable: SHARED,
	cilAmount: SHARED,
	bngExempt: SHARED,

	// Contacts
	applicantTypeId: SHARED,
	ApplicantType: SHARED,
	S62aToApplicants: SHARED,
	hasAgent: SHARED,
	lpaContactId: SHARED,
	LpaContact: SHARED,
	secondaryLpaContactId: SHARED,
	SecondaryLpaContact: SHARED,

	// Dates: split column by column
	S62aDates: SPLIT,

	// Representations
	representationsPublishDate: OWN,
	representationsPeriodStartDate: OWN,
	representationsPeriodEndDate: OWN,
	S62aRepresentations: OWN,

	// Case team
	Inspectors: SHARED,
	assessorInspectorId: OWN,
	AssessorInspector: OWN,
	caseOfficerId: SHARED,
	CaseOfficer: SHARED,
	planningOfficerId: SHARED,
	PlanningOfficer: SHARED,
	readerId: SHARED,
	Reader: SHARED,

	// Event
	S62aEvent: SHARED,

	// Outcome
	outcomeTypeId: OWN,
	OutcomeType: OWN,
	decisionOutcomeId: OWN,
	DecisionOutcome: OWN,

	// EIA
	eiaScreening: SHARED,
	eiaScreeningOutcome: SHARED,

	// Fee: not applicable to the LBC case, so each case keeps its own
	S62aFees: OWN,

	// Press notice
	/** Not applicable to the LBC case */
	pressNoticeCost: OWN,
	pressNoticePlaced: SHARED,
	pressNoticeReference: SHARED,

	// Vehicle parking, waste, residential, non-residential
	VehicleParking: SHARED,
	wasteActivitiesDescription: SHARED,
	isWasteManagementDevelopment: SHARED,
	WasteTypes: SHARED,
	S62aResidential: SHARED,
	S62aNonResidential: SHARED,

	// Pre-application
	preApplicationAdviceId: SHARED,
	PreApplicationAdvice: SHARED,
	preApplicationReference: SHARED,
	preApplicationCaseId: SHARED,
	PreApplicationCase: SHARED,
	/** Back-relation from a pre-application to the applications linked to it */
	LinkedApplications: OWN,

	// Documents, notes and history
	/** Not covered by the spreadsheet yet */
	Folders: OWN,
	/** Not covered by the spreadsheet yet */
	Documents: OWN,
	/** Not covered by the spreadsheet yet */
	DraftDocuments: OWN,
	Notes: OWN,
	Audit: OWN,

	// Email sent flags: each case sends its own emails
	acknowledgePreNotificationEmailSent: OWN,
	acknowledgePreApplicationEmailSent: OWN,
	applicantDecisionEmailSent: OWN,
	lpaDecisionEmailSent: OWN,
	acknowledgeApplicationReceivedEmailSent: OWN,
	interestedPartyDecisionEmailSent: OWN,
	hearingNotificationEmailSent: OWN,
	siteVisitNotificationEmailSent: OWN
} satisfies Record<S62aCaseFieldName, LinkedFieldOwnership | typeof SPLIT>);

/**
 * Which S62aDates fields are shared between the two cases of a connected application.
 */
export const S62A_LINKED_DATES_FIELDS = Object.freeze({
	id: OWN,
	s62aCaseId: OWN,
	notificationReceivedDate: OWN,
	applicationReceivedDate: SHARED,
	applicationAcknowledgedDate: OWN,
	furtherInformationRequestedDate: OWN,
	agreedForAdditionalInformationDate: OWN,
	applicationValidDate: OWN,
	validLettersSentDate: OWN,
	lpaQuestionnaireSentDate: SHARED,
	lpaQuestionnaireReceivedDate: OWN,
	targetPublishDate: SHARED,
	/** Set by publishing each case */
	publishDate: OWN,
	pressNoticeDate: SHARED,
	neighboursNotifiedByLpaDate: OWN,
	lpaInterestedPartiesDeadlineDate: OWN,
	siteNoticeByLpaDate: SHARED,
	interestedPartiesPressNoticeDeadlineDate: OWN,
	/** Not covered by the spreadsheet */
	mineralApplicationsDate: OWN,
	interimFindingsDate: SHARED,
	reconsultationDetailsSentDate: OWN,
	reconsultationDetailsDeadlineDate: OWN,
	/** Only submitted for planning permission */
	s106SubmittedDate: OWN,
	targetDecisionDate: SHARED,
	extendedTargetDecisionDate: SHARED,
	recoveredDate: SHARED,
	withdrawnDate: SHARED,
	turnedAwayDate: SHARED,
	environmentalStatementReceivedDate: SHARED,
	preApplicationReceivedDate: SHARED,
	preApplicationAdviceIssuedDate: SHARED,
	decisionDate: SHARED,
	recoveredReportSentDate: SHARED
} satisfies Record<S62aDatesFieldName, LinkedFieldOwnership>);

const DATES_RELATION = 'S62aDates';

function caseFieldOwnership(field: string) {
	return (S62A_LINKED_CASE_FIELDS as Record<string, string | undefined>)[field];
}

function datesFieldOwnership(field: string) {
	return (S62A_LINKED_DATES_FIELDS as Record<string, string | undefined>)[field];
}

/**
 * The connected application fields loaded with a case.
 */
export interface S62aConnectedCaseFields {
	linkedParentId?: string | null;
	ParentCase?: { id: string; reference: string } | null;
	ChildCases?: { id: string; reference: string }[];
}

/**
 * Is this the LBC case of a connected application? Its shared fields are stored on its parent.
 */
export function isConnectedLbcCase(s62aCase: S62aConnectedCaseFields | null | undefined): boolean {
	return typeof s62aCase?.linkedParentId === 'string' && s62aCase.linkedParentId.trim() !== '';
}

/**
 * The other case of a connected application, if there is one: the parent for an LBC case,
 * or the LBC case for a planning permission case.
 */
export function getConnectedCase(
	s62aCase: S62aConnectedCaseFields | null | undefined
): { id: string; reference: string } | undefined {
	return s62aCase?.ParentCase ?? s62aCase?.ChildCases?.[0] ?? undefined;
}

/**
 * Builds the LBC case as users see it: its own fields, plus the shared fields from its parent.
 * Both records must be loaded with the same select or include.
 */
export function mergeSharedFieldsFromParent<T extends object>(lbcCase: T, parentCase: T): T {
	const merged: Record<string, unknown> = { ...(lbcCase as Record<string, unknown>) };
	const parent = parentCase as Record<string, unknown>;

	for (const field of Object.keys(merged)) {
		const ownership = caseFieldOwnership(field);
		if (ownership === SHARED) {
			merged[field] = parent[field];
		} else if (ownership === SPLIT && field === DATES_RELATION) {
			merged[field] = mergeDates(
				merged[field] as Record<string, unknown> | null | undefined,
				parent[field] as Record<string, unknown> | null | undefined
			);
		}
	}

	return merged as T;
}

/**
 * Combines the LBC case's own dates with the shared dates of its parent.
 */
function mergeDates(
	ownDates: Record<string, unknown> | null | undefined,
	parentDates: Record<string, unknown> | null | undefined
): Record<string, unknown> | null | undefined {
	if (!ownDates && !parentDates) {
		return ownDates;
	}

	const merged: Record<string, unknown> = { ...(ownDates ?? parentDates) };
	for (const field of Object.keys(merged)) {
		const ownership = datesFieldOwnership(field);
		if (ownership === SHARED) {
			merged[field] = parentDates?.[field] ?? null;
		} else if (ownership === OWN && !ownDates) {
			// The LBC case has no dates of its own yet, so none of its own dates are set
			merged[field] = field === 'id' || field === 's62aCaseId' ? merged[field] : null;
		}
	}
	return merged;
}

export interface ConnectedCaseUpdate {
	/** Changes to write to the LBC case */
	own: Prisma.S62aCaseUpdateInput;
	/** Changes to write to the parent (planning permission) case */
	shared: Prisma.S62aCaseUpdateInput;
}

/**
 * Splits an update to an LBC case into the changes for the LBC case itself, and the changes to
 * shared fields, which belong on its parent.
 *
 * Throws for a field with no rule, so new fields can't be saved to the wrong case.
 */
export function splitUpdateForConnectedCase(updateInput: Prisma.S62aCaseUpdateInput): ConnectedCaseUpdate {
	const own: Record<string, unknown> = {};
	const shared: Record<string, unknown> = {};

	for (const [field, value] of Object.entries(updateInput)) {
		if (value === undefined) {
			continue;
		}
		const ownership = caseFieldOwnership(field);
		if (ownership === SHARED) {
			shared[field] = value;
		} else if (ownership === OWN) {
			own[field] = value;
		} else if (ownership === SPLIT && field === DATES_RELATION) {
			const { own: ownDates, shared: sharedDates } = splitDatesUpdate(
				value as Prisma.S62aDatesUpdateOneWithoutS62aCaseNestedInput
			);
			if (ownDates) own[field] = ownDates;
			if (sharedDates) shared[field] = sharedDates;
		} else {
			throw new Error(`No connected application rule for S62aCase field '${field}'`);
		}
	}

	return { own, shared };
}

type DatesUpsertData = Prisma.S62aDatesUpdateWithoutS62aCaseInput & Prisma.S62aDatesCreateWithoutS62aCaseInput;

/**
 * Splits a dates upsert into an upsert of the LBC case's own dates and an upsert of the shared dates.
 */
function splitDatesUpdate(datesUpdate: Prisma.S62aDatesUpdateOneWithoutS62aCaseNestedInput): {
	own?: Prisma.S62aDatesUpdateOneWithoutS62aCaseNestedInput;
	shared?: Prisma.S62aDatesUpdateOneWithoutS62aCaseNestedInput;
} {
	const operations = Object.keys(datesUpdate);
	if (operations.length !== 1 || !datesUpdate.upsert) {
		throw new Error(`Unsupported S62aDates update for a connected application: ${operations.join(', ')}`);
	}

	const { create, update } = datesUpdate.upsert;
	const ownCreate = pickDates(create, OWN);
	const sharedCreate = pickDates(create, SHARED);
	const ownUpdate = pickDates(update, OWN);
	const sharedUpdate = pickDates(update, SHARED);

	const hasFields = (data: DatesUpsertData) => Object.keys(data).length > 0;

	return {
		own:
			hasFields(ownCreate) || hasFields(ownUpdate) ? { upsert: { create: ownCreate, update: ownUpdate } } : undefined,
		shared:
			hasFields(sharedCreate) || hasFields(sharedUpdate)
				? { upsert: { create: sharedCreate, update: sharedUpdate } }
				: undefined
	};
}

function pickDates(data: object, ownership: LinkedFieldOwnership): DatesUpsertData {
	const picked: Record<string, unknown> = {};
	for (const [field, value] of Object.entries(data)) {
		const fieldOwnership = datesFieldOwnership(field);
		if (!fieldOwnership) {
			throw new Error(`No connected application rule for S62aDates field '${field}'`);
		}
		if (fieldOwnership === ownership) {
			picked[field] = value;
		}
	}
	return picked;
}

/**
 * Keeps only the fields of a new case that the LBC case of a connected application stores
 * itself. Shared fields are left out: they're created on the parent (planning permission) case.
 *
 * Throws for a field with no rule, so new fields can't be created on the wrong case.
 */
export function pickOwnFieldsForConnectedCase(createInput: Prisma.S62aCaseCreateInput): Prisma.S62aCaseCreateInput {
	const own: Record<string, unknown> = {};

	for (const [field, value] of Object.entries(createInput)) {
		if (value === undefined) {
			continue;
		}
		const ownership = caseFieldOwnership(field);
		if (ownership === OWN) {
			own[field] = value;
		} else if (ownership === SPLIT && field === DATES_RELATION) {
			const datesCreate = value as Prisma.S62aDatesCreateNestedOneWithoutS62aCaseInput;
			const operations = Object.keys(datesCreate);
			if (operations.length !== 1 || !datesCreate.create) {
				throw new Error(`Unsupported S62aDates create for a connected application: ${operations.join(', ')}`);
			}
			const ownDates = pickDates(datesCreate.create, OWN);
			if (Object.keys(ownDates).length > 0) {
				own[field] = { create: ownDates };
			}
		} else if (ownership !== SHARED) {
			throw new Error(`No connected application rule for S62aCase field '${field}'`);
		}
	}

	return own as Prisma.S62aCaseCreateInput;
}
