import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { APPLICATION_SUB_TYPE_ID, ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import {
	ADDITIONAL_CONTACT_ROLE_IDS,
	APPLICANT_TYPE_ID,
	HOUSING_TYPE_ID,
	SITE_AREA_UNIT_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { addressToViewModel } from '@pins/crowndev-lib/util/address.ts';
import type { YesNo } from '@pins/crowndev-lib/util/types.ts';
import { type Address, booleanToYesNoValue } from '@planning-inspectorate/dynamic-forms';
import type {
	AdditionalContactAnswer,
	AgentContactAnswer,
	ApplicantContactAnswer,
	ApplicantOrganisationAnswer
} from '../util/party-types.ts';
import type { S62A_VIEW_SELECT_INCLUDE } from './constants.ts';
import { flattenSharedDetails, type WithSharedDetails } from '@pins/crowndev-lib/util/s62a-shared-details.ts';

export const S62A_DATE_FIELDS = Object.freeze([
	'notificationReceivedDate',
	'applicationReceivedDate',
	'applicationAcknowledgedDate',
	'furtherInformationRequestedDate',
	'agreedForAdditionalInformationDate',
	'applicationValidDate',
	'validLettersSentDate',
	'lpaQuestionnaireSentDate',
	'lpaQuestionnaireReceivedDate',
	'targetPublishDate',
	'publishDate',
	'pressNoticeDate',
	'neighboursNotifiedByLpaDate',
	'lpaInterestedPartiesDeadlineDate',
	'siteNoticeByLpaDate',
	'interestedPartiesPressNoticeDeadlineDate',
	'mineralApplicationsDate',
	'interimFindingsDate',
	's106SubmittedDate',
	'targetDecisionDate',
	'extendedTargetDecisionDate',
	'recoveredDate',
	'withdrawnDate',
	'turnedAwayDate',
	'environmentalStatementReceivedDate',
	'preApplicationReceivedDate',
	'preApplicationAdviceIssuedDate',
	'decisionDate',
	'recoveredReportSentDate'
] as const);

/**
 * The S62A_DATE_FIELDS stored in the shared details' S62aSharedDates, because they're the same for every case
 * that shares those details. The rest are stored on the case's S62aDates.
 */
export const S62A_SHARED_DATE_FIELDS = Object.freeze([
	'applicationReceivedDate',
	'lpaQuestionnaireSentDate',
	'targetPublishDate',
	'pressNoticeDate',
	'siteNoticeByLpaDate',
	'interimFindingsDate',
	'targetDecisionDate',
	'extendedTargetDecisionDate',
	'recoveredDate',
	'withdrawnDate',
	'turnedAwayDate',
	'environmentalStatementReceivedDate',
	'preApplicationReceivedDate',
	'preApplicationAdviceIssuedDate',
	'decisionDate',
	'recoveredReportSentDate'
] as const satisfies readonly (typeof S62A_DATE_FIELDS)[number][]);

export type S62aSharedDateField = (typeof S62A_SHARED_DATE_FIELDS)[number];

/**
 * Is this date stored in the shared details' S62aSharedDates, rather than the case's S62aDates?
 */
export function isSharedDateField(field: string): field is S62aSharedDateField {
	return (S62A_SHARED_DATE_FIELDS as readonly string[]).includes(field);
}

export const FEE_BOOLEAN_FIELDS = Object.freeze([
	'hasPreApplicationFee',
	'hasApplicationFee',
	'eligibleForFeeRefund'
] as const);
export const FEE_NUMBER_FIELDS = Object.freeze([
	'preApplicationFee',
	'applicationFee',
	'applicationFeeRefundAmount'
] as const);
export const FEE_STRING_FIELDS = Object.freeze(['customerNumber'] as const);
export const FEE_DATE_FIELDS = Object.freeze([
	'chargingScheduleSentDate',
	'invoiceDate',
	'preApplicationFeeReceivedDate',
	'applicationFeeReceivedDate',
	'applicationFeeRefundDate'
] as const);

export const CASE_TEAM_USER_RELATIONS = Object.freeze([
	{ field: 'assessorInspectorId', relation: 'AssessorInspector' },
	{ field: 'caseOfficerId', relation: 'CaseOfficer' },
	{ field: 'planningOfficerId', relation: 'PlanningOfficer' },
	{ field: 'readerId', relation: 'Reader' }
] as const);

export const EVENT_DATE_FIELDS = Object.freeze([
	'procedureNotificationDate',
	'hearingDate',
	'notificationDate',
	'additionalMeetingDate',
	'issuesReportingPublishedDate',
	'siteVisitDate',
	'siteVisitStartTime',
	'siteVisitEndTime'
] as const);

export const RESIDENTIAL_BOOLEAN_FIELDS = Object.freeze([
	'hasResidentialUnitsChange',
	'hasExistingHousing',
	'hasProposedHousing'
] as const);

export const BEDROOM_BANDS = [
	{ fieldName: 'bedroomsUnknown', label: 'Unknown number of bedrooms', cardLabel: 'Unknown no. of bedrooms' },
	{ fieldName: 'bedroomsOne', label: '1 bedroom' },
	{ fieldName: 'bedroomsTwo', label: '2 bedrooms' },
	{ fieldName: 'bedroomsThree', label: '3 bedrooms' },
	{ fieldName: 'bedroomsFourPlus', label: '4+ bedrooms' }
] as const satisfies readonly { fieldName: string; label: string; cardLabel?: string }[];

/**
 * The bedroom bands on a housing entry, in display order.
 */
export const HOUSING_BEDROOM_FIELDS = BEDROOM_BANDS.map((band) => band.fieldName);

export interface ResidentialHousingItem {
	id: string;
	occupancyTypeId: string;
	unitTypeId: string;
	bedroomsUnknown: string;
	bedroomsOne: string;
	bedroomsTwo: string;
	bedroomsThree: string;
	bedroomsFourPlus: string;
}

export const EVENT_NUMBER_FIELDS = Object.freeze(['prepDuration', 'sittingDuration', 'reportingDuration'] as const);

export const EVENT_STRING_FIELDS = Object.freeze(['venue'] as const);

export interface CaseTeamInspectorItem {
	id: string;
	/// Entra ID of the inspector
	inspectorId?: string;
	inspectorAssignedDate?: Date;
	inspectorAppointedDate?: Date;
}

export type S62aCaseDbModel = Prisma.S62aCaseGetPayload<{
	include: typeof S62A_VIEW_SELECT_INCLUDE;
}>;

export type S62aResidentialHousingDbModel = NonNullable<
	S62aCaseDbModel['SharedDetails']['S62aResidential']
>['Housing'][number];

/**
 * A case with its shared details alongside its own fields, which is how the (flat) view model reads them.
 */
export type S62aCaseWithSharedDetails = WithSharedDetails<S62aCaseDbModel>;

export interface WasteTypeItem {
	id: string;
	wasteTypeId?: string;
	voidCapacity?: number;
	voidCapacityUnitId?: string;
	maxAnnualThroughput?: number;
	maxAnnualThroughputUnitId?: string;
	/// Conditional radio amounts, keyed as `<unitFieldName>_<unitId>`
	[key: string]: unknown;
}

export interface VehicleParkingItem {
	id: string;
	vehicleType: string;
	vehicleParkingRelationId?: string;
	otherVehicleType?: string | undefined;
	existingSpaces?: number | null;
	proposedSpaces?: number | null;
	vehicleType_otherVehicleType?: string;
}

export const NON_RESIDENTIAL_BOOLEAN_FIELDS = Object.freeze(['hasNonResidentialFloorspaceChange'] as const);

/** The four columns on an area row, in page order. */
export const AREA_FIELDS = Object.freeze([
	'existingGross',
	'grossLost',
	'grossProposed',
	'netAdditionalGross'
] as const);

export const ROOMS_FIELDS = Object.freeze(['roomsLost', 'roomsProposed', 'netAdditionalRooms'] as const);

/** The four labels every floorspace page shares. */
export const FLOORSPACE_LABELS = Object.freeze([
	'Existing gross internal floorspace',
	'Gross internal floorspace to be lost by change of use or demolition',
	'Total gross internal floorspace proposed (including change of use)',
	'Net additional gross internal floorspace following development'
] as const);

export const ROOMS_LABELS = Object.freeze([
	'Existing rooms to be lost by change of use or demolition',
	'Total rooms proposed (including change of use)',
	'Net additional rooms'
] as const);

/**
 * The child area rows are flattened onto the item as `<set>_<field>`, since the
 * manage list works on a flat record and MULTI_FIELD_INPUT round-trips strings.
 */
export function areaFieldName(setId: string, field: string): string {
	return `${setId}_${field}`;
}

export function areaFieldNames(setId: string): string[] {
	return AREA_FIELDS.map((field) => areaFieldName(setId, field));
}

export interface NonResidentialFloorspaceItem {
	id: string;
	useClassId?: string;
	useClassSubtypeId?: string | null;
	otherTypeOfUse?: string | null;
	hasRoomsChange?: YesNo;
	[field: string]: unknown;
}

export interface S62aCaseViewModel {
	id: string;
	reference: string;
	historicalReference: string | null;
	developmentDescription: string;
	/** Read-only: set by migration for cases published on the legacy GOV.UK service. */
	publishedToLegacyGovUk?: boolean;
	s62aStatusId?: string;
	typeId: string;
	applicationPhaseId?: string | null;
	classificationId?: string | null;
	lpaId: string | null;
	hasSecondaryLpa: YesNo;
	secondaryLpaId?: string | null;
	siteAddress?: Address;
	siteNorthing?: number | null;
	siteEasting?: number | null;
	siteAreaHectares?: number | null;
	siteAreaSquareMetres?: number | null;
	expectedSubmissionDate: Date;
	specialismId?: string | null;
	inspectorBandId?: string | null;
	subTypeId?: string | null;
	/** The other case of a connected application (planning permission + LBC), which shares this case's details */
	connectedApplicationId?: string;
	connectedApplication?: string;
	siteIsVisibleFromPublicLand?: YesNo;
	likelyIssues?: string | null;
	representationsPeriod?: {
		start?: Date;
		end?: Date;
	};
	representationsPublishDate?: Date;
	applicantType?: string | null;
	hasSiteLocation?: boolean;
	isApplicationFeeComplete?: boolean;

	notificationReceivedDate?: Date;
	applicationReceivedDate?: Date;
	applicationAcknowledgedDate?: Date;
	furtherInformationRequestedDate?: Date;
	agreedForAdditionalInformationDate?: Date;
	applicationValidDate?: Date;
	validLettersSentDate?: Date;
	lpaQuestionnaireSentDate?: Date;
	lpaQuestionnaireReceivedDate?: Date;
	targetPublishDate?: Date;
	publishDate?: Date;
	pressNoticeDate?: Date;
	neighboursNotifiedByLpaDate?: Date;
	lpaInterestedPartiesDeadlineDate?: Date;
	siteNoticeByLpaDate?: Date;
	interestedPartiesPressNoticeDeadlineDate?: Date;
	mineralApplicationsDate?: Date;
	interimFindingsDate?: Date;
	s106SubmittedDate?: Date;
	targetDecisionDate?: Date;
	extendedTargetDecisionDate?: Date;
	recoveredDate?: Date;
	withdrawnDate?: Date;
	turnedAwayDate?: Date;
	reconsultationDetailsDate?: {
		start?: Date;
		end?: Date;
	};

	hasPreApplicationFee?: YesNo;
	preApplicationFee?: number;
	chargingScheduleSentDate?: Date;
	invoiceDate?: Date;
	preApplicationFeeReceivedDate?: Date;
	customerNumber?: string;

	hasApplicationFee?: YesNo;
	applicationFee?: number;
	applicationFeeReceivedDate?: Date;

	eligibleForFeeRefund?: YesNo;
	applicationFeeRefundAmount?: number;
	applicationFeeRefundDate?: Date;

	// Details tab
	stageId?: string | null;
	categoryId?: string | null;
	procedureId?: string | null;
	lpaReference?: string | null;
	listedBuildingReference?: string | null;
	healthAndSafetyIssue?: string | null;
	isGreenBelt?: YesNo;
	cilLiable?: YesNo;
	bngExempt?: YesNo;
	cilAmount?: number | null;

	lpaFirstName?: string;
	lpaLastName?: string;
	lpaEmailAddress?: string;
	lpaPhoneNumber?: string;
	lpaAddress?: Address;

	secondaryLpaFirstName?: string;
	secondaryLpaLastName?: string;
	secondaryLpaEmailAddress?: string;
	secondaryLpaPhoneNumber?: string;
	secondaryLpaAddress?: Address;

	hasAgent?: YesNo;
	agentName?: string;
	agentAddress?: Address;
	agentRelationId?: string;
	agentOrganisationId?: string;
	agentOrganisationAddressId?: string;
	manageAgentContactDetails?: AgentContactAnswer[];

	manageApplicantOrganisations?: ApplicantOrganisationAnswer[];
	manageApplicantContactDetails?: ApplicantContactAnswer[];

	manageAdditionalContacts?: AdditionalContactAnswer[];

	// EIA tab
	eiaScreening?: YesNo;
	eiaScreeningOutcome?: YesNo;
	environmentalStatementReceivedDate?: Date;

	// Case Team tab
	assessorInspectorId?: string | null;
	caseOfficerId?: string | null;
	planningOfficerId?: string | null;
	readerId?: string | null;
	manageCaseTeamInspectors?: CaseTeamInspectorItem[];

	// Pre-Application tab
	preApplicationAdviceId?: string | null;
	preApplicationReference?: string | null;
	preApplicationCaseId?: string | null;
	preApplicationReceivedDate?: Date;
	preApplicationAdviceIssuedDate?: Date;

	// Outcome tab
	outcomeTypeId?: string | null;
	decisionOutcomeId?: string | null;
	decisionDate?: Date;
	recoveredReportSentDate?: Date;

	// Event tab
	procedureNotificationDate?: Date;
	hearingDate?: Date;
	prepDuration?: number;
	sittingDuration?: number;
	reportingDuration?: number;
	venue?: string;
	notificationDate?: Date;
	additionalMeetingDate?: Date;
	issuesReportingPublishedDate?: Date;
	siteVisitDate?: Date;
	siteVisitStartTime?: Date;
	siteVisitEndTime?: Date;
	siteVisitTypeId?: string;

	// Waste tab
	wasteActivitiesDescription?: string | null;
	isWasteManagementDevelopment?: YesNo;
	manageWasteTypes?: WasteTypeItem[];

	//Press Notice tab
	pressNoticeCost?: number | null;
	pressNoticeReference?: string;
	pressNoticePlaced?: string;

	// Residential tab
	hasResidentialUnitsChange?: YesNo;
	hasExistingHousing?: YesNo;
	hasProposedHousing?: YesNo;
	manageExistingHousing?: ResidentialHousingItem[];
	manageProposedHousing?: ResidentialHousingItem[];

	// Non-residential tab
	hasNonResidentialFloorspaceChange?: YesNo;
	manageNonResidentialFloorspace?: NonResidentialFloorspaceItem[];
	totalExistingInternalFloorspace?: string;
	totalGrossInternalFloorspaceLost?: string;
	totalGrossInternalFloorspaceProposed?: string;
	totalNetAdditionalGrossInternalFloorspace?: string;

	/**
	 * Derived on render and merged onto the answers, never stored or saved.
	 */
	totalExistingUnits?: string;
	totalProposedUnits?: string;
	totalNetGainOrLossOfUnits?: string;

	//Vehicle Parking tab
	vehicleParking?: VehicleParkingItem[];

	// Email flags
	acknowledgePreNotificationEmailSent?: YesNo;
	acknowledgePreApplicationEmailSent?: YesNo;
	applicantDecisionEmailSent?: YesNo;
	lpaDecisionEmailSent?: YesNo;
	acknowledgeApplicationReceivedEmailSent?: YesNo;
	interestedPartyDecisionEmailSent?: YesNo;
	hearingNotificationEmailSent?: YesNo;
	siteVisitNotificationEmailSent?: YesNo;
}

/**
 * Optional boolean fields that need converting to YesNo | undefined
 */
const BOOLEAN_FIELDS = Object.freeze([
	'siteIsVisibleFromPublicLand',
	'isGreenBelt',
	'cilLiable',
	'bngExempt',
	'hasAgent',
	'eiaScreening',
	'eiaScreeningOutcome',
	'isWasteManagementDevelopment',
	'acknowledgePreNotificationEmailSent',
	'acknowledgePreApplicationEmailSent',
	'applicantDecisionEmailSent',
	'lpaDecisionEmailSent',
	'acknowledgeApplicationReceivedEmailSent',
	'interestedPartyDecisionEmailSent',
	'hearingNotificationEmailSent',
	'siteVisitNotificationEmailSent'
] as const);

/**
 * These integer fields are in the SaveModel as strings because they are in a multi-field input.
 * TODO update multi-field input to allow number fields CROWN-1620
 */
const INTEGER_STRING_FIELDS = Object.freeze(['siteNorthing', 'siteEasting'] as const);

/**
 * Fields that do not need mapping to (or from) the view model
 */
const DIRECT_UNMAPPED_FIELDS = Object.freeze([
	'likelyIssues',
	'representationsPublishDate',
	'lpaReference',
	'listedBuildingReference',
	'healthAndSafetyIssue',
	'preApplicationReference',
	'wasteActivitiesDescription',
	'pressNoticeReference',
	'pressNoticePlaced'
] as const);

/**
 * Fields that represent foreign key relations in the database and are included in the view model
 * as simple ID fields for ease of use in the UI.
 */
const RELATION_ID_FIELDS = Object.freeze([
	's62aStatusId',
	'applicationPhaseId',
	'classificationId',
	'secondaryLpaId',
	'specialismId',
	'inspectorBandId',
	'subTypeId',
	'stageId',
	'categoryId',
	'procedureId',
	'preApplicationAdviceId',
	'preApplicationCaseId',
	'outcomeTypeId',
	'decisionOutcomeId'
] as const);

// Create a union type of all valid dynamic fields
type DirectUnmappedField =
	| (typeof DIRECT_UNMAPPED_FIELDS)[number]
	| (typeof RELATION_ID_FIELDS)[number]
	| (typeof INTEGER_STRING_FIELDS)[number];

/**
 * Assign an S62aCase field that maps directly to the view model,
 * allowing null values from the database to be set as undefined in the view model.
 */
function assignNullableDirectField<K extends DirectUnmappedField>(
	viewModel: S62aCaseViewModel,
	s62aCase: S62aCaseWithSharedDetails,
	field: K
) {
	const value = s62aCase[field];
	viewModel[field] = (value === null ? undefined : value) as S62aCaseViewModel[K];
}

/**
 * Pure function to map a database record back to the frontend View Model.
 */
export function s62aCaseToViewModel(dbCase: S62aCaseDbModel): S62aCaseViewModel {
	const s62aCase = flattenSharedDetails(dbCase);

	const viewModel: S62aCaseViewModel = {
		id: s62aCase.id,
		reference: s62aCase.reference,
		historicalReference: s62aCase.historicalReference,
		developmentDescription: s62aCase.description,
		publishedToLegacyGovUk: s62aCase.publishedToLegacyGovUk === true,
		typeId: s62aCase.typeId,
		lpaId: s62aCase.lpaId,
		hasSecondaryLpa: booleanToYesNoValue(s62aCase.hasSecondaryLpa),
		expectedSubmissionDate: s62aCase.expectedSubmissionDate,
		applicantType: s62aCase.applicantTypeId
	};

	for (const field of BOOLEAN_FIELDS) {
		viewModel[field] = typeof s62aCase[field] === 'boolean' ? booleanToYesNoValue(s62aCase[field]) : undefined;
	}

	for (const field of [...RELATION_ID_FIELDS, ...DIRECT_UNMAPPED_FIELDS, ...INTEGER_STRING_FIELDS]) {
		assignNullableDirectField(viewModel, s62aCase, field);
	}

	// A connected application (planning permission + LBC) is two cases sharing one set of details
	const connectedCase = s62aCase.Cases.find((otherCase) => otherCase.id !== s62aCase.id);
	if (connectedCase) {
		viewModel.connectedApplicationId = connectedCase.id;
		viewModel.connectedApplication = connectedCase.reference;
	}

	// A PINS-linked case has no free-text reference; show the linked case's own
	// reference instead, which the summary row then renders as a link.
	if (s62aCase.PreApplicationCase) {
		viewModel.preApplicationReference = s62aCase.PreApplicationCase.reference;
	}

	if (s62aCase.representationsPeriodStartDate || s62aCase.representationsPeriodEndDate) {
		viewModel.representationsPeriod = {};

		if (s62aCase.representationsPeriodStartDate) {
			viewModel.representationsPeriod.start = s62aCase.representationsPeriodStartDate;
		}
		if (s62aCase.representationsPeriodEndDate) {
			viewModel.representationsPeriod.end = s62aCase.representationsPeriodEndDate;
		}
	}

	if (s62aCase.siteAreaInSquareMetres) {
		if (s62aCase.siteAreaOriginalUnitId === SITE_AREA_UNIT_ID.METRES_SQUARED) {
			viewModel.siteAreaSquareMetres = s62aCase.siteAreaInSquareMetres.toNumber();
		} else {
			viewModel.siteAreaHectares = Number(s62aCase.siteAreaInSquareMetres.dividedBy(10000).toFixed(4));
		}
	}

	if (s62aCase.cilAmount) {
		viewModel.cilAmount = s62aCase.cilAmount.toNumber();
	}

	if (s62aCase.SiteAddress) {
		viewModel.siteAddress = addressToViewModel(s62aCase.SiteAddress);
	}

	// Dates that are the same for every case that shares them are stored on it, the rest on the case
	for (const field of S62A_DATE_FIELDS) {
		const dateValue = isSharedDateField(field) ? s62aCase.S62aSharedDates?.[field] : s62aCase.S62aDates?.[field];
		if (dateValue) {
			viewModel[field] = dateValue;
		}
	}

	if (s62aCase.S62aDates) {
		if (s62aCase.S62aDates.reconsultationDetailsSentDate || s62aCase.S62aDates.reconsultationDetailsDeadlineDate) {
			viewModel.reconsultationDetailsDate = {};

			if (s62aCase.S62aDates.reconsultationDetailsSentDate) {
				viewModel.reconsultationDetailsDate.start = s62aCase.S62aDates.reconsultationDetailsSentDate;
			}
			if (s62aCase.S62aDates.reconsultationDetailsDeadlineDate) {
				viewModel.reconsultationDetailsDate.end = s62aCase.S62aDates.reconsultationDetailsDeadlineDate;
			}
		}
	}

	if (s62aCase.S62aFees) {
		for (const field of FEE_BOOLEAN_FIELDS) {
			const val = s62aCase.S62aFees[field];
			if (typeof val === 'boolean') {
				viewModel[field] = booleanToYesNoValue(val);
			}
		}

		for (const field of FEE_NUMBER_FIELDS) {
			const val = s62aCase.S62aFees[field];
			if (val) {
				viewModel[field] = val.toNumber();
			}
		}

		for (const field of FEE_DATE_FIELDS) {
			const val = s62aCase.S62aFees[field];
			if (val) {
				viewModel[field] = val;
			}
		}

		for (const field of FEE_STRING_FIELDS) {
			const val = s62aCase.S62aFees[field];
			if (val) {
				viewModel[field] = val;
			}
		}
	}

	if (s62aCase.S62aEvent) {
		for (const field of EVENT_DATE_FIELDS) {
			const val = s62aCase.S62aEvent[field];
			if (val) {
				viewModel[field] = val;
			}
		}

		for (const field of EVENT_NUMBER_FIELDS) {
			const val = s62aCase.S62aEvent[field];
			if (val) {
				viewModel[field] = val.toNumber();
			}
		}

		for (const field of EVENT_STRING_FIELDS) {
			const val = s62aCase.S62aEvent[field];
			if (val) {
				viewModel[field] = val;
			}
		}

		if (s62aCase.S62aEvent.siteVisitTypeId) {
			viewModel.siteVisitTypeId = s62aCase.S62aEvent.siteVisitTypeId;
		}
	}

	if (s62aCase.S62aResidential) {
		for (const field of RESIDENTIAL_BOOLEAN_FIELDS) {
			const val = s62aCase.S62aResidential[field];
			if (val !== null && val !== undefined) {
				viewModel[field] = booleanToYesNoValue(val);
			}
		}

		const housing = s62aCase.S62aResidential.Housing ?? [];
		viewModel.manageExistingHousing = housingToViewModel(housing, HOUSING_TYPE_ID.EXISTING);
		viewModel.manageProposedHousing = housingToViewModel(housing, HOUSING_TYPE_ID.PROPOSED);
	}

	if (s62aCase.S62aNonResidential) {
		for (const field of NON_RESIDENTIAL_BOOLEAN_FIELDS) {
			const val = s62aCase.S62aNonResidential[field];
			if (val !== null && val !== undefined) {
				viewModel[field] = booleanToYesNoValue(val);
			}
		}

		viewModel.manageNonResidentialFloorspace = (s62aCase.S62aNonResidential.Floorspace ?? []).map((entry) => {
			const item: NonResidentialFloorspaceItem = {
				id: entry.id,
				useClassId: entry.useClassId,
				useClassSubtypeId: entry.useClassSubtypeId,
				otherTypeOfUse: entry.otherTypeOfUse,
				hasRoomsChange: entry.hasRoomsChange === null ? undefined : booleanToYesNoValue(entry.hasRoomsChange)
			};

			for (const field of ROOMS_FIELDS) {
				item[field] = entry[field] === null ? '' : String(entry[field]);
			}

			// Flattened so the card and the multi-field inputs see one record
			for (const area of entry.Areas ?? []) {
				for (const field of AREA_FIELDS) {
					const value = area[field];
					item[areaFieldName(area.floorspaceSetId, field)] = value === null ? '' : String(value.toNumber());
				}
			}

			return item;
		});
	}

	if (s62aCase.Lpa) {
		viewModel.lpaAddress = addressToViewModel(s62aCase.Lpa.Address);
	}

	if (s62aCase.SecondaryLpa) {
		viewModel.secondaryLpaAddress = addressToViewModel(s62aCase.SecondaryLpa.Address);
	}

	if (s62aCase.LpaContact) {
		viewModel.lpaFirstName = s62aCase.LpaContact.firstName || undefined;
		viewModel.lpaLastName = s62aCase.LpaContact.lastName || undefined;
		viewModel.lpaEmailAddress = s62aCase.LpaContact.email || undefined;
		viewModel.lpaPhoneNumber = s62aCase.LpaContact.telephoneNumber || undefined;
	}

	if (s62aCase.SecondaryLpaContact) {
		viewModel.secondaryLpaFirstName = s62aCase.SecondaryLpaContact.firstName || undefined;
		viewModel.secondaryLpaLastName = s62aCase.SecondaryLpaContact.lastName || undefined;
		viewModel.secondaryLpaEmailAddress = s62aCase.SecondaryLpaContact.email || undefined;
		viewModel.secondaryLpaPhoneNumber = s62aCase.SecondaryLpaContact.telephoneNumber || undefined;
	}

	if (s62aCase.pressNoticeCost) {
		viewModel.pressNoticeCost = s62aCase.pressNoticeCost.toNumber();
	}

	if (s62aCase.S62aToApplicants && s62aCase.S62aToApplicants.length > 0) {
		const agentRecords = s62aCase.S62aToApplicants.filter((x) => x.roleId === ORGANISATION_ROLES_ID.AGENT);
		const applicantRecords = s62aCase.S62aToApplicants.filter((x) => x.roleId === ORGANISATION_ROLES_ID.APPLICANT);

		// Anything that is not agent or applicant must be "additional" for s62a
		const additionalContactRecords = s62aCase.S62aToApplicants.filter(
			(join) => join.roleId !== ORGANISATION_ROLES_ID.AGENT && join.roleId !== ORGANISATION_ROLES_ID.APPLICANT
		);

		if (agentRecords.length > 0) {
			const agentRecord = agentRecords[0];
			viewModel.agentRelationId = agentRecord.id;

			const agentOrg = agentRecord.Organisation;
			if (agentOrg) {
				viewModel.agentOrganisationId = agentOrg.id;
				viewModel.agentName = agentOrg.name;

				if (agentOrg.Address) {
					viewModel.agentOrganisationAddressId = agentOrg.addressId ?? agentOrg.Address.id;
					viewModel.agentAddress = addressToViewModel(agentOrg.Address);
				}

				if (agentOrg.OrganisationToContact && agentOrg.OrganisationToContact.length > 0) {
					viewModel.manageAgentContactDetails = agentOrg.OrganisationToContact.map((otc) => ({
						id: otc.Contact.id,
						organisationToContactRelationId: otc.id,
						agentFirstName: otc.Contact.firstName || undefined,
						agentLastName: otc.Contact.lastName || undefined,
						agentContactEmail: otc.Contact.email || undefined,
						agentContactTelephoneNumber: otc.Contact.telephoneNumber || undefined
					}));
				}
			}
		}

		if (applicantRecords.length > 0) {
			const isOrganisation = s62aCase.applicantTypeId === APPLICANT_TYPE_ID.ORGANISATION;

			if (isOrganisation) {
				viewModel.manageApplicantOrganisations = [];
				viewModel.manageApplicantContactDetails = [];

				for (const app of applicantRecords) {
					if (app.Organisation) {
						viewModel.manageApplicantOrganisations.push({
							id: app.Organisation.id,
							organisationRelationId: app.id,
							organisationName: app.Organisation.name,
							organisationAddressId: app.Organisation.addressId ?? app.Organisation.Address?.id,
							organisationAddress: app.Organisation.Address ? addressToViewModel(app.Organisation.Address) : undefined
						});

						if (app.Organisation.OrganisationToContact) {
							for (const otc of app.Organisation.OrganisationToContact) {
								viewModel.manageApplicantContactDetails.push({
									id: otc.Contact.id,
									organisationToContactRelationId: otc.id,
									applicantFirstName: otc.Contact.firstName || undefined,
									applicantLastName: otc.Contact.lastName || undefined,
									applicantContactEmail: otc.Contact.email || undefined,
									applicantContactTelephoneNumber: otc.Contact.telephoneNumber || undefined,
									applicantContactOrganisation: app.Organisation.id
								});
							}
						}
					}
				}
			} else {
				viewModel.manageApplicantContactDetails = [];

				for (const app of applicantRecords) {
					if (app.Contact) {
						viewModel.manageApplicantContactDetails.push({
							id: app.Contact.id,
							applicantRelationId: app.id,
							applicantFirstName: app.Contact.firstName || undefined,
							applicantLastName: app.Contact.lastName || undefined,
							applicantContactEmail: app.Contact.email || undefined,
							applicantContactTelephoneNumber: app.Contact.telephoneNumber || undefined
						});
					}
				}
			}
		}

		if (additionalContactRecords.length > 0) {
			viewModel.manageAdditionalContacts = [];

			for (const ac of additionalContactRecords) {
				const isOtherType = !ADDITIONAL_CONTACT_ROLE_IDS.includes(ac.roleId);
				const typeValue = isOtherType ? 'other' : ac.roleId;
				const otherTypeValue = isOtherType ? ac.Role.displayName : undefined;

				if (ac.Contact) {
					viewModel.manageAdditionalContacts.push({
						id: ac.Contact.id,
						additionalContactRelationId: ac.id,
						additionalContactType: typeValue,
						otherContactType: otherTypeValue || undefined,
						// eslint-disable-next-line camelcase -- conditional radio stores answers as `fieldName_conditionalFieldName`
						additionalContactType_otherContactType: otherTypeValue || undefined,
						firstName: ac.Contact.firstName || undefined,
						lastName: ac.Contact.lastName || undefined,
						organisationName: ac.Contact.orgName || undefined,
						emailAddress: ac.Contact.email || undefined,
						phoneNumber: ac.Contact.telephoneNumber || undefined,
						additionalContactAddress: ac.Contact.Address ? addressToViewModel(ac.Contact.Address) : undefined
					});
				}
			}
		}
	}

	viewModel.vehicleParking = (s62aCase.VehicleParking ?? []).map((vp) => {
		return {
			id: vp.id,
			vehicleParkingRelationId: vp.id,
			vehicleType: vp.vehicleType,
			otherVehicleType: vp.otherVehicleType || undefined,
			existingSpaces: vp.existingSpaces ?? undefined,
			proposedSpaces: vp.proposedSpaces ?? undefined
		};
	});

	for (const { field, relation } of CASE_TEAM_USER_RELATIONS) {
		viewModel[field] = s62aCase[relation]?.idpUserId ?? undefined;
	}

	if (s62aCase.Inspectors && s62aCase.Inspectors.length > 0) {
		viewModel.manageCaseTeamInspectors = (s62aCase.Inspectors ?? []).map((inspector) => ({
			id: inspector.id,
			inspectorId: inspector.User.idpUserId ?? undefined,
			inspectorAssignedDate: inspector.assignedDate ?? undefined,
			inspectorAppointedDate: inspector.appointedDate ?? undefined
		}));
	}

	viewModel.manageWasteTypes = (s62aCase.WasteTypes ?? []).map((wt) => ({
		id: wt.id,
		wasteTypeId: wt.wasteTypeId,
		voidCapacity: wt.voidCapacity?.toNumber(),
		voidCapacityUnitId: wt.voidCapacityUnitId ?? undefined,
		maxAnnualThroughput: wt.maxAnnualThroughput?.toNumber(),
		maxAnnualThroughputUnitId: wt.maxAnnualThroughputUnitId ?? undefined,
		// The conditional radio stores each unit's amount under its own key, so the
		// right input pre-fills on edit and the summary can find the value.
		...(wt.voidCapacityUnitId && wt.voidCapacity
			? { [`voidCapacityUnitId_${wt.voidCapacityUnitId}`]: String(wt.voidCapacity.toNumber()) }
			: {}),
		...(wt.maxAnnualThroughputUnitId && wt.maxAnnualThroughput
			? { [`maxAnnualThroughputUnitId_${wt.maxAnnualThroughputUnitId}`]: String(wt.maxAnnualThroughput.toNumber()) }
			: {})
	}));

	// Generic flag used to determine whether we have "something" that constitutes an address
	if (s62aCase.SiteAddress || (s62aCase.siteEasting && s62aCase.siteNorthing)) {
		viewModel.hasSiteLocation = true;
	}

	// Generic flag used to determine whether we have fully completed the fee check (yes + fee, or no + no fee)
	const fees = s62aCase.S62aFees;
	viewModel.isApplicationFeeComplete =
		fees?.hasApplicationFee === false || (fees?.hasApplicationFee === true && fees.applicationFee !== null);

	// The LBC case of a connected application never has a fee, whatever is stored, so it shows as 'N/A'.
	// With the answer No, a stored fee amount and received date aren't shown.
	if (s62aCase.subTypeId === APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT) {
		viewModel.hasApplicationFee = booleanToYesNoValue(false);
		viewModel.isApplicationFeeComplete = true;
	}

	return viewModel;
}

/**
 * Maps the housing rows for one side of the tab.
 *
 * An empty band is distinct from a zero - '' means the band was never answered,
 * '0' means no units of that size.
 */
function housingToViewModel(rows: S62aResidentialHousingDbModel[], housingTypeId: string): ResidentialHousingItem[] {
	return rows
		.filter((row) => row.housingTypeId === housingTypeId)
		.map((row) => {
			const item = {
				id: row.id,
				occupancyTypeId: row.occupancyTypeId,
				unitTypeId: row.unitTypeId
			} as ResidentialHousingItem;

			for (const field of HOUSING_BEDROOM_FIELDS) {
				const value = row[field];
				item[field] = value === null || value === undefined ? '' : String(value);
			}

			return item;
		});
}
