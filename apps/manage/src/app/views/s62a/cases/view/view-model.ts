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
import { getConnectedCase } from '../util/linked-case-fields.ts';
import type {
	AdditionalContactAnswer,
	AgentContactAnswer,
	ApplicantContactAnswer,
	ApplicantOrganisationAnswer
} from '../util/party-types.ts';
import type { S62A_VIEW_SELECT_INCLUDE } from './constants.ts';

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

export type S62aResidentialHousingDbModel = NonNullable<S62aCaseDbModel['S62aResidential']>['Housing'][number];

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
	dbCase: S62aCaseDbModel,
	field: K
) {
	const value = dbCase[field];
	viewModel[field] = (value === null ? undefined : value) as S62aCaseViewModel[K];
}

/**
 * Pure function to map a database record back to the frontend View Model.
 */
export function s62aCaseToViewModel(dbCase: S62aCaseDbModel): S62aCaseViewModel {
	const viewModel: S62aCaseViewModel = {
		id: dbCase.id,
		reference: dbCase.reference,
		historicalReference: dbCase.historicalReference,
		// Only empty on the LBC case of a connected application, which reads it from its parent
		developmentDescription: dbCase.description ?? '',
		publishedToLegacyGovUk: dbCase.publishedToLegacyGovUk === true,
		typeId: dbCase.typeId,
		lpaId: dbCase.lpaId,
		hasSecondaryLpa: booleanToYesNoValue(dbCase.hasSecondaryLpa),
		expectedSubmissionDate: dbCase.expectedSubmissionDate,
		applicantType: dbCase.applicantTypeId
	};

	for (const field of BOOLEAN_FIELDS) {
		viewModel[field] = typeof dbCase[field] === 'boolean' ? booleanToYesNoValue(dbCase[field]) : undefined;
	}

	for (const field of [...RELATION_ID_FIELDS, ...DIRECT_UNMAPPED_FIELDS, ...INTEGER_STRING_FIELDS]) {
		assignNullableDirectField(viewModel, dbCase, field);
	}

	const connectedCase = getConnectedCase(dbCase);
	if (connectedCase) {
		viewModel.connectedApplication = connectedCase.reference;
	}

	// A PINS-linked case has no free-text reference; show the linked case's own
	// reference instead, which the summary row then renders as a link.
	if (dbCase.PreApplicationCase) {
		viewModel.preApplicationReference = dbCase.PreApplicationCase.reference;
	}

	if (dbCase.representationsPeriodStartDate || dbCase.representationsPeriodEndDate) {
		viewModel.representationsPeriod = {};

		if (dbCase.representationsPeriodStartDate) {
			viewModel.representationsPeriod.start = dbCase.representationsPeriodStartDate;
		}
		if (dbCase.representationsPeriodEndDate) {
			viewModel.representationsPeriod.end = dbCase.representationsPeriodEndDate;
		}
	}

	if (dbCase.siteAreaInSquareMetres) {
		if (dbCase.siteAreaOriginalUnitId === SITE_AREA_UNIT_ID.METRES_SQUARED) {
			viewModel.siteAreaSquareMetres = dbCase.siteAreaInSquareMetres.toNumber();
		} else {
			viewModel.siteAreaHectares = Number(dbCase.siteAreaInSquareMetres.dividedBy(10000).toFixed(4));
		}
	}

	if (dbCase.cilAmount) {
		viewModel.cilAmount = dbCase.cilAmount.toNumber();
	}

	if (dbCase.SiteAddress) {
		viewModel.siteAddress = addressToViewModel(dbCase.SiteAddress);
	}

	if (dbCase.S62aDates) {
		for (const field of S62A_DATE_FIELDS) {
			const dateValue = dbCase.S62aDates[field];
			if (dateValue) {
				viewModel[field] = dateValue;
			}
		}

		if (dbCase.S62aDates.reconsultationDetailsSentDate || dbCase.S62aDates.reconsultationDetailsDeadlineDate) {
			viewModel.reconsultationDetailsDate = {};

			if (dbCase.S62aDates.reconsultationDetailsSentDate) {
				viewModel.reconsultationDetailsDate.start = dbCase.S62aDates.reconsultationDetailsSentDate;
			}
			if (dbCase.S62aDates.reconsultationDetailsDeadlineDate) {
				viewModel.reconsultationDetailsDate.end = dbCase.S62aDates.reconsultationDetailsDeadlineDate;
			}
		}
	}

	if (dbCase.S62aFees) {
		for (const field of FEE_BOOLEAN_FIELDS) {
			const val = dbCase.S62aFees[field];
			if (typeof val === 'boolean') {
				viewModel[field] = booleanToYesNoValue(val);
			}
		}

		for (const field of FEE_NUMBER_FIELDS) {
			const val = dbCase.S62aFees[field];
			if (val) {
				viewModel[field] = val.toNumber();
			}
		}

		for (const field of FEE_DATE_FIELDS) {
			const val = dbCase.S62aFees[field];
			if (val) {
				viewModel[field] = val;
			}
		}

		for (const field of FEE_STRING_FIELDS) {
			const val = dbCase.S62aFees[field];
			if (val) {
				viewModel[field] = val;
			}
		}
	}

	if (dbCase.S62aEvent) {
		for (const field of EVENT_DATE_FIELDS) {
			const val = dbCase.S62aEvent[field];
			if (val) {
				viewModel[field] = val;
			}
		}

		for (const field of EVENT_NUMBER_FIELDS) {
			const val = dbCase.S62aEvent[field];
			if (val) {
				viewModel[field] = val.toNumber();
			}
		}

		for (const field of EVENT_STRING_FIELDS) {
			const val = dbCase.S62aEvent[field];
			if (val) {
				viewModel[field] = val;
			}
		}

		if (dbCase.S62aEvent.siteVisitTypeId) {
			viewModel.siteVisitTypeId = dbCase.S62aEvent.siteVisitTypeId;
		}
	}

	if (dbCase.S62aResidential) {
		for (const field of RESIDENTIAL_BOOLEAN_FIELDS) {
			const val = dbCase.S62aResidential[field];
			if (val !== null && val !== undefined) {
				viewModel[field] = booleanToYesNoValue(val);
			}
		}

		const housing = dbCase.S62aResidential.Housing ?? [];
		viewModel.manageExistingHousing = housingToViewModel(housing, HOUSING_TYPE_ID.EXISTING);
		viewModel.manageProposedHousing = housingToViewModel(housing, HOUSING_TYPE_ID.PROPOSED);
	}

	if (dbCase.S62aNonResidential) {
		for (const field of NON_RESIDENTIAL_BOOLEAN_FIELDS) {
			const val = dbCase.S62aNonResidential[field];
			if (val !== null && val !== undefined) {
				viewModel[field] = booleanToYesNoValue(val);
			}
		}

		viewModel.manageNonResidentialFloorspace = (dbCase.S62aNonResidential.Floorspace ?? []).map((entry) => {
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

	if (dbCase.Lpa) {
		viewModel.lpaAddress = addressToViewModel(dbCase.Lpa.Address);
	}

	if (dbCase.SecondaryLpa) {
		viewModel.secondaryLpaAddress = addressToViewModel(dbCase.SecondaryLpa.Address);
	}

	if (dbCase.LpaContact) {
		viewModel.lpaFirstName = dbCase.LpaContact.firstName || undefined;
		viewModel.lpaLastName = dbCase.LpaContact.lastName || undefined;
		viewModel.lpaEmailAddress = dbCase.LpaContact.email || undefined;
		viewModel.lpaPhoneNumber = dbCase.LpaContact.telephoneNumber || undefined;
	}

	if (dbCase.SecondaryLpaContact) {
		viewModel.secondaryLpaFirstName = dbCase.SecondaryLpaContact.firstName || undefined;
		viewModel.secondaryLpaLastName = dbCase.SecondaryLpaContact.lastName || undefined;
		viewModel.secondaryLpaEmailAddress = dbCase.SecondaryLpaContact.email || undefined;
		viewModel.secondaryLpaPhoneNumber = dbCase.SecondaryLpaContact.telephoneNumber || undefined;
	}

	if (dbCase.pressNoticeCost) {
		viewModel.pressNoticeCost = dbCase.pressNoticeCost.toNumber();
	}

	if (dbCase.S62aToApplicants && dbCase.S62aToApplicants.length > 0) {
		const agentRecords = dbCase.S62aToApplicants.filter((x) => x.roleId === ORGANISATION_ROLES_ID.AGENT);
		const applicantRecords = dbCase.S62aToApplicants.filter((x) => x.roleId === ORGANISATION_ROLES_ID.APPLICANT);

		// Anything that is not agent or applicant must be "additional" for s62a
		const additionalContactRecords = dbCase.S62aToApplicants.filter(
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
			const isOrganisation = dbCase.applicantTypeId === APPLICANT_TYPE_ID.ORGANISATION;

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

	viewModel.vehicleParking = (dbCase.VehicleParking ?? []).map((vp) => {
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
		viewModel[field] = dbCase[relation]?.idpUserId ?? undefined;
	}

	if (dbCase.Inspectors && dbCase.Inspectors.length > 0) {
		viewModel.manageCaseTeamInspectors = (dbCase.Inspectors ?? []).map((inspector) => ({
			id: inspector.id,
			inspectorId: inspector.User.idpUserId ?? undefined,
			inspectorAssignedDate: inspector.assignedDate ?? undefined,
			inspectorAppointedDate: inspector.appointedDate ?? undefined
		}));
	}

	viewModel.manageWasteTypes = (dbCase.WasteTypes ?? []).map((wt) => ({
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
	if (dbCase.SiteAddress || (dbCase.siteEasting && dbCase.siteNorthing)) {
		viewModel.hasSiteLocation = true;
	}

	// Generic flag used to determine whether we have fully completed the fee check (yes + fee, or no + no fee)
	const fees = dbCase.S62aFees;
	viewModel.isApplicationFeeComplete =
		fees?.hasApplicationFee === false || (fees?.hasApplicationFee === true && fees.applicationFee !== null);

	// The LBC case of a connected application never has a fee, whatever is stored, so it shows as 'N/A'
	if (dbCase.subTypeId === APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT) {
		viewModel.hasApplicationFee = booleanToYesNoValue(false);
		delete viewModel.applicationFee;
		delete viewModel.applicationFeeReceivedDate;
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
