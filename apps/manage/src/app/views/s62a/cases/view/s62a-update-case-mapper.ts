import { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import {
	APPLICANT_TYPE_ID,
	SITE_AREA_UNIT_ID,
	CONTACT_ROLES_ID,
	CONTACT_ROLES,
	HOUSING_TYPE_ID,
	FLOORSPACE_SET_ID,
	USE_CLASS_ID,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID,
	MAJOR_OR_NON_MAJOR_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { viewModelToAddressUpdateInput } from '@pins/crowndev-lib/util/address.ts';
import type { YesNo } from '@pins/crowndev-lib/util/types.ts';
import { type Address, BOOLEAN_OPTIONS, yesNoToBoolean } from '@planning-inspectorate/dynamic-forms';
import {
	S62A_DATE_FIELDS,
	FEE_BOOLEAN_FIELDS,
	FEE_NUMBER_FIELDS,
	FEE_DATE_FIELDS,
	FEE_STRING_FIELDS,
	CASE_TEAM_USER_RELATIONS,
	type CaseTeamInspectorItem,
	type S62aCaseViewModel,
	EVENT_DATE_FIELDS,
	EVENT_NUMBER_FIELDS,
	EVENT_STRING_FIELDS,
	type WasteTypeItem,
	RESIDENTIAL_BOOLEAN_FIELDS,
	type VehicleParkingItem,
	type ResidentialHousingItem,
	HOUSING_BEDROOM_FIELDS,
	type NonResidentialFloorspaceItem,
	AREA_FIELDS,
	ROOMS_FIELDS,
	NON_RESIDENTIAL_BOOLEAN_FIELDS,
	areaFieldName,
	isSharedDateField
} from './view-model.ts';
import {
	type AgentContactAnswer,
	type ApplicantOrganisationAnswer,
	type ApplicantContactAnswer,
	type AdditionalContactAnswer
} from '../util/party-types.ts';
import { addWeeks } from 'date-fns';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';
import { optionalWhere } from '@planning-inspectorate/core/util';
import { slugify, sentenceCase } from '@pins/crowndev-lib/util/string.ts';
import { toDecimalOrNull, toIntOrNull } from '@pins/crowndev-lib/util/numbers.ts';
import { addWorkingDays, onOrNextWorkingDay } from '@pins/crowndev-lib/util/working-days.ts';

const DATE_FIELDS_SET = new Set<string>(S62A_DATE_FIELDS);

/**
 * Changes to the details of the case's shared details, which aren't specific to one case.
 */
type S62aSharedCaseDetailsUpdateInput = Prisma.S62aSharedCaseDetailsUpdateWithoutCasesInput;

/**
 * Date changes, before they're split between the case and its shared details.
 */
type DateUpdates = {
	[
		K in (typeof S62A_DATE_FIELDS)[number] | 'reconsultationDetailsSentDate' | 'reconsultationDetailsDeadlineDate'
	]?: Date | null;
};
const FEE_BOOLEAN_SET = new Set<string>(FEE_BOOLEAN_FIELDS);
const FEE_NUMBER_SET = new Set<string>(FEE_NUMBER_FIELDS);
const FEE_DATE_SET = new Set<string>(FEE_DATE_FIELDS);
const FEE_STRING_SET = new Set<string>(FEE_STRING_FIELDS);
const EVENT_DATE_SET = new Set<string>(EVENT_DATE_FIELDS);
const EVENT_NUMBER_SET = new Set<string>(EVENT_NUMBER_FIELDS);
const EVENT_STRING_SET = new Set<string>(EVENT_STRING_FIELDS);
const RESIDENTIAL_BOOLEAN_SET = new Set<string>(RESIDENTIAL_BOOLEAN_FIELDS);
const NON_RESIDENTIAL_BOOLEAN_SET = new Set<string>(NON_RESIDENTIAL_BOOLEAN_FIELDS);

export interface UpdateCaseAnswers {
	s62aStatusId?: string;
	developmentDescription?: string;
	typeId?: string;
	applicationPhaseId?: string | null;
	classificationId?: string | null;
	lpaId?: string;
	hasSecondaryLpa?: YesNo;
	secondaryLpaId?: string | null;
	siteNorthing?: number;
	siteEasting?: number;
	siteAreaHectares?: number;
	siteAreaSquareMetres?: number;
	expectedSubmissionDate?: Date;
	specialismId?: string;
	inspectorBandId?: string;
	subTypeId?: string;
	siteIsVisibleFromPublicLand?: YesNo;
	siteAddress?: Address;
	likelyIssues?: string;
	representationsPeriod?: { start: Date | null; end: Date | null };
	representationsPublishDate?: Date | null;

	notificationReceivedDate?: Date | null;
	applicationReceivedDate?: Date | null;
	applicationAcknowledgedDate?: Date | null;
	furtherInformationRequestedDate?: Date | null;
	agreedForAdditionalInformationDate?: Date | null;
	applicationValidDate?: Date;
	validLettersSentDate?: Date | null;
	lpaQuestionnaireSentDate?: Date | null;
	lpaQuestionnaireReceivedDate?: Date | null;
	targetPublishDate?: Date | null;
	publishDate?: Date | null;
	pressNoticeDate?: Date | null;
	neighboursNotifiedByLpaDate?: Date | null;
	lpaInterestedPartiesDeadlineDate?: Date | null;
	siteNoticeByLpaDate?: Date | null;
	interestedPartiesPressNoticeDeadlineDate?: Date | null;
	mineralApplicationsDate?: Date | null;
	interimFindingsDate?: Date | null;
	reconsultationDetailsSentDate?: Date | null;
	reconsultationDetailsDeadlineDate?: Date | null;
	s106SubmittedDate?: Date | null;
	targetDecisionDate?: Date | null;
	extendedTargetDecisionDate?: Date | null;
	recoveredDate?: Date | null;
	withdrawnDate?: Date | null;
	turnedAwayDate?: Date | null;
	reconsultationDetailsDate?: { start: Date | null; end: Date | null };

	hasPreApplicationFee?: boolean | YesNo | null;
	preApplicationFee?: string | number | null;
	chargingScheduleSentDate?: Date | null;
	invoiceDate?: Date | null;
	preApplicationFeeReceivedDate?: Date | null;

	hasApplicationFee?: boolean | YesNo | null;
	applicationFee?: string | number | null;
	applicationFeeReceivedDate?: Date | null;

	eligibleForFeeRefund?: boolean | YesNo | null;
	applicationFeeRefundAmount?: string | number | null;
	applicationFeeRefundDate?: Date | null;
	// Details tab
	stageId?: string | null;
	categoryId?: string | null;
	procedureId?: string | null;
	lpaReference?: string;
	listedBuildingReference?: string;
	healthAndSafetyIssue?: string;
	isGreenBelt?: YesNo;
	cilLiable?: YesNo;
	bngExempt?: YesNo;
	cilAmount?: number;

	lpaFirstName?: string;
	lpaLastName?: string;
	lpaEmailAddress?: string;
	lpaPhoneNumber?: string;

	secondaryLpaFirstName?: string;
	secondaryLpaLastName?: string;
	secondaryLpaEmailAddress?: string;
	secondaryLpaPhoneNumber?: string;

	hasAgent?: YesNo;
	agentName?: string;
	agentAddress?: Address;
	manageAgentContactDetails?: AgentContactAnswer[];

	applicantType?: 'organisation' | 'individual';
	manageApplicantOrganisations?: ApplicantOrganisationAnswer[];
	manageApplicantContactDetails?: ApplicantContactAnswer[];

	manageAdditionalContacts?: AdditionalContactAnswer[];

	// EIA tab
	eiaScreening?: boolean | YesNo | null;
	eiaScreeningOutcome?: boolean | YesNo | null;
	environmentalStatementReceivedDate?: Date | null;

	// Case Team tab
	assessorInspectorId?: string | null;
	caseOfficerId?: string | null;
	planningOfficerId?: string | null;
	readerId?: string | null;
	manageCaseTeamInspectors?: CaseTeamInspectorItem[] | null;

	// Vehicle Parking manage-list
	vehicleParking?: VehicleParkingItem[];

	// Pre-Application tab
	preApplicationAdviceId?: string | null;
	preApplicationReference?: string;
	preApplicationReceivedDate?: Date | null;
	preApplicationAdviceIssuedDate?: Date | null;
	preApplicationCaseId?: string | null;

	// Outcome tab
	outcomeTypeId?: string | null;
	decisionOutcomeId?: string | null;
	decisionDate?: Date | null;
	recoveredReportSentDate?: Date | null;

	// Event tab
	procedureNotificationDate?: Date | null;
	hearingDate?: Date | null;
	prepDuration?: string | null;
	sittingDuration?: string | null;
	reportingDuration?: string | null;
	venue?: string;
	notificationDate?: Date | null;
	additionalMeetingDate?: Date | null;
	issuesReportingPublishedDate?: Date | null;
	siteVisitDate?: Date | null;
	siteVisitStartTime?: Date | null;
	siteVisitEndTime?: Date | null;
	siteVisitTypeId?: string | null;

	// Waste tab
	wasteActivitiesDescription?: string;
	isWasteManagementDevelopment?: YesNo;
	manageWasteTypes?: WasteTypeItem[] | null;

	//Press Notice tab
	pressNoticeCost?: number | null;
	pressNoticeReference?: string | null;
	pressNoticePlaced?: string | null;

	// Residential tab
	hasResidentialUnitsChange?: boolean | null;
	hasExistingHousing?: boolean | null;
	hasProposedHousing?: boolean | null;
	manageProposedHousing?: ResidentialHousingItem[];
	manageExistingHousing?: ResidentialHousingItem[];

	// Non-residential tab
	hasNonResidentialFloorspaceChange?: boolean | null;
	manageNonResidentialFloorspace?: NonResidentialFloorspaceItem[];
}

/**
 * Target decision date is calculated using a buffer of weeks
 * that varies depending on major vs non major
 * and whether there is an EIA
 */
export const TARGET_DECISION_NON_MAJOR_BUFFER = 8;
export const TARGET_DECISION_MAJOR_BUFFER = 13;
export const TARGET_DECISION_EIA_BUFFER = 16;

/**
 * Shared answers the target decision date is calculated from. The application valid date it's also calculated
 * from is the case's own, so a change to one of these changes the target decision date of every case that
 * shares the details.
 */
export const TARGET_DECISION_DATE_SHARED_INPUTS = Object.freeze([
	'classificationId',
	'eiaScreening',
	'eiaScreeningOutcome'
] as const satisfies readonly (keyof UpdateCaseAnswers)[]);

export interface TargetDecisionDateInputs {
	applicationValidDate?: Date | null;
	classificationId?: string | null;
	eiaScreening?: boolean | YesNo | null;
	eiaScreeningOutcome?: boolean | YesNo | null;
}

/**
 * Calculates the target decision date from the valid date, classification, and EIA status.
 * Returns null when there isn't enough to calculate it.
 *
 * Note:
 *
 * Because we receive dates in UTC here, we need to convert to "london time"
 * before doing our calculation, otherwise a date that's in BST but moves
 * into GMT in the calculation will be 1 day off, we then convert back
 * to UTC before storage.
 *
 * E.g. 6th August 2026 0:00 arrives here as 5th August 2026 23:00 UTC
 * because of BST, if we then add 13 weeks to that we will get 4th November
 * 2026 23:00 which is now in GMT so it is now wrong.
 *
 * If the result lands on a weekend or an England and Wales bank holiday,
 * it is moved forward to the next working day.
 */
export function calculateTargetDecisionDate({
	applicationValidDate,
	classificationId,
	eiaScreening,
	eiaScreeningOutcome
}: TargetDecisionDateInputs): Date | null {
	const isPresent = <T>(val: T): val is NonNullable<T> => val !== undefined && val !== null && (val as unknown) !== '';

	if (!isPresent(applicationValidDate) || !isPresent(classificationId) || !isPresent(eiaScreening)) {
		return null;
	}

	const isScreeningYes = yesNoToBoolean(eiaScreening);

	if (isScreeningYes && !isPresent(eiaScreeningOutcome)) {
		return null;
	}

	const isMajor = classificationId === MAJOR_OR_NON_MAJOR_ID.MAJOR;
	const isOutcomeYes = isScreeningYes && yesNoToBoolean(eiaScreeningOutcome);

	let weeksToAdd: number;

	if (isOutcomeYes) {
		weeksToAdd = TARGET_DECISION_EIA_BUFFER;
	} else {
		weeksToAdd = isMajor ? TARGET_DECISION_MAJOR_BUFFER : TARGET_DECISION_NON_MAJOR_BUFFER;
	}

	const londonDate = toZonedTime(applicationValidDate, 'Europe/London');

	const targetLondon = addWeeks(londonDate, weeksToAdd);

	return onOrNextWorkingDay(fromZonedTime(targetLondon, 'Europe/London'));
}

/**
 * Is this answer saved on the case's shared details, so it's the same for every case that shares them
 * (i.e. both cases of a connected application)? Works it out from where the mapper saves the answer,
 * so it can't get out of step with the save.
 */
export function isSharedDetailsAnswer(
	field: string,
	answers: UpdateCaseAnswers,
	existingCase?: S62aCaseViewModel
): boolean {
	const answer = { [field]: answers[field as keyof UpdateCaseAnswers] } as UpdateCaseAnswers;
	return new S62aCaseUpdateMapper(answer, existingCase).generateUpdateInput().SharedDetails !== undefined;
}

/**
 * Class that handles mapping an update request into the correct
 * form for a DB interaction.
 *
 * TODO: break down monolith into sub classes if and when we start to
 * have too many input field reference tables.
 */
export class S62aCaseUpdateMapper {
	private answers: UpdateCaseAnswers;
	private existingCase?: S62aCaseViewModel;

	constructor(answers: UpdateCaseAnswers, existingCase?: S62aCaseViewModel) {
		this.answers = answers;
		this.existingCase = existingCase;
	}

	/**
	 * Ids of rows that exist in the database. Manage-list items get an id from
	 * dynamic-forms when they're added, so `item.id` alone doesn't mean the row
	 * has been saved.
	 */
	private persistedIds(items: readonly { id?: string | null }[] | null | undefined): Set<string> {
		return new Set((items ?? []).map((item) => item.id).filter((id): id is string => Boolean(id)));
	}

	/**
	 * The application phase isn't editable, so a change here means the request
	 * bypassed the form.
	 */
	private assertApplicationPhaseIsUnchanged(): void {
		if (this.answers.applicationPhaseId !== this.existingCase?.applicationPhaseId) {
			throw new Error('Cannot update S62aCase: the application phase cannot be changed');
		}
	}

	/**
	 * Every case needs a classification, so it can't be cleared.
	 */
	private assertClassificationIsPresent(): void {
		if (!this.answers.classificationId) {
			throw new Error('Cannot update S62aCase: a classification is required');
		}
	}

	/**
	 * Pre-applications are always major. The question isn't editable for them,
	 * so any other value here means the request bypassed the form.
	 */
	private assertPreApplicationClassificationIsMajor(): void {
		if (
			this.existingCase?.applicationPhaseId === PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION &&
			this.answers.classificationId !== MAJOR_OR_NON_MAJOR_ID.MAJOR
		) {
			throw new Error('Cannot update S62aCase: a pre-application must be classified as major');
		}
	}

	/**
	 * Transforms the partial update payload into a Prisma Update Input.
	 */
	public generateUpdateInput(): Prisma.S62aCaseUpdateInput {
		const input: Prisma.S62aCaseUpdateInput = {};
		// Details that aren't specific to this case are saved on its shared details
		const sharedDetails: S62aSharedCaseDetailsUpdateInput = {};

		this.mapScalars(input, sharedDetails);
		this.mapLookups(input, sharedDetails);
		this.mapAddress(sharedDetails);
		this.mapDates(input, sharedDetails);
		this.mapFees(input);
		this.mapLpaContacts(sharedDetails);
		this.mapApplicantsAndAgents(sharedDetails);
		this.mapEiaScalars(sharedDetails);
		this.mapCaseTeam(input, sharedDetails);
		this.mapEvent(sharedDetails);
		this.mapWaste(sharedDetails);
		this.mapPressNotice(input, sharedDetails);
		this.mapResidential(sharedDetails);
		this.mapNonResidential(sharedDetails);
		this.mapVehicleParking(sharedDetails);

		if (Object.keys(sharedDetails).length > 0) {
			input.SharedDetails = { update: sharedDetails };
		}

		return input;
	}

	/**
	 * Handles basic scalar fields, things that are just columns
	 * on the base S62A table.
	 */
	private mapScalars(input: Prisma.S62aCaseUpdateInput, sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		if (this.hasAnswer('developmentDescription')) {
			sharedDetails.description = ans.developmentDescription || '';
		}

		if (this.hasAnswer('likelyIssues')) {
			sharedDetails.likelyIssues = ans.likelyIssues || null;
		}

		if (this.hasAnswer('expectedSubmissionDate')) {
			input.expectedSubmissionDate = ans.expectedSubmissionDate;
		}

		if (this.hasAnswer('hasSecondaryLpa')) {
			sharedDetails.hasSecondaryLpa = yesNoToBoolean(ans.hasSecondaryLpa);

			// 	We want to disconnect any Secondary LPA when we set the value to No,
			// so that a regular LPA can take that name instead.
			if (sharedDetails.hasSecondaryLpa === false) {
				sharedDetails.SecondaryLpa = { disconnect: true };
			}
		}

		if (this.hasAnswer('representationsPeriod')) {
			const representationsPeriod = this.answers.representationsPeriod;
			input.representationsPeriodStartDate = representationsPeriod?.start ? representationsPeriod.start : null;
			input.representationsPeriodEndDate = representationsPeriod?.end ? representationsPeriod.end : null;
		}

		if (this.hasAnswer('representationsPublishDate')) {
			input.representationsPublishDate = ans.representationsPublishDate;
		}

		if (this.hasAnswer('hasAgent')) {
			sharedDetails.hasAgent = yesNoToBoolean(ans.hasAgent);
		}

		this.mapLocationScalars(sharedDetails);
		this.mapDetailsScalars(input, sharedDetails);
	}

	/**
	 * Maps fields to do with the location (e.g. site northing, site area...)
	 */
	private mapLocationScalars(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		if (this.hasAnswer('siteIsVisibleFromPublicLand')) {
			sharedDetails.siteIsVisibleFromPublicLand =
				typeof ans.siteIsVisibleFromPublicLand === 'boolean' ? yesNoToBoolean(ans.siteIsVisibleFromPublicLand) : null;
		}

		if (this.hasAnswer('siteNorthing')) {
			sharedDetails.siteNorthing = ans.siteNorthing || ans.siteNorthing === 0 ? Number(ans.siteNorthing) : null;
		}

		if (this.hasAnswer('siteEasting')) {
			sharedDetails.siteEasting = ans.siteEasting || ans.siteEasting === 0 ? Number(ans.siteEasting) : null;
		}

		if (this.hasAnswer('siteAreaSquareMetres') || this.hasAnswer('siteAreaHectares')) {
			if (ans.siteAreaSquareMetres) {
				sharedDetails.siteAreaInSquareMetres = Number(ans.siteAreaSquareMetres);
				sharedDetails.SiteAreaOriginalUnit = { connect: { id: SITE_AREA_UNIT_ID.METRES_SQUARED } };
			} else if (ans.siteAreaHectares) {
				sharedDetails.siteAreaInSquareMetres = new Prisma.Decimal(ans.siteAreaHectares).times(10000);
				sharedDetails.SiteAreaOriginalUnit = { connect: { id: SITE_AREA_UNIT_ID.HECTARES } };
			} else {
				sharedDetails.siteAreaInSquareMetres = null;
				sharedDetails.SiteAreaOriginalUnit = { disconnect: true };
			}
		}
	}

	/**
	 * Maps the Details tab scalar fields (references, H&S, green belt, CIL, BNG)
	 */
	private mapDetailsScalars(input: Prisma.S62aCaseUpdateInput, sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		if (this.hasAnswer('lpaReference')) {
			input.lpaReference = ans.lpaReference || null;
		}

		if (this.hasAnswer('listedBuildingReference')) {
			input.listedBuildingReference = ans.listedBuildingReference || null;
		}

		if (this.hasAnswer('healthAndSafetyIssue')) {
			sharedDetails.healthAndSafetyIssue = ans.healthAndSafetyIssue || null;
		}

		if (this.hasAnswer('isGreenBelt')) {
			sharedDetails.isGreenBelt = typeof ans.isGreenBelt === 'boolean' ? yesNoToBoolean(ans.isGreenBelt) : null;
		}

		if (this.hasAnswer('cilLiable')) {
			sharedDetails.cilLiable = typeof ans.cilLiable === 'boolean' ? yesNoToBoolean(ans.cilLiable) : null;
		}

		if (this.hasAnswer('bngExempt')) {
			sharedDetails.bngExempt = typeof ans.bngExempt === 'boolean' ? yesNoToBoolean(ans.bngExempt) : null;
		}

		if (this.hasAnswer('cilAmount')) {
			sharedDetails.cilAmount = ans.cilAmount || ans.cilAmount === 0 ? new Prisma.Decimal(ans.cilAmount) : null;
		}

		if (this.hasAnswer('preApplicationReference')) {
			sharedDetails.preApplicationReference = ans.preApplicationReference || null;
		}
	}

	/**
	 * Handles fields that are joins onto another table, still basic
	 * not handling things like many-many complex joins.
	 */
	private mapLookups(input: Prisma.S62aCaseUpdateInput, sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		if (ans.s62aStatusId) input.S62aStatus = { connect: { id: ans.s62aStatusId } };

		if (ans.typeId) input.Type = { connect: { id: ans.typeId } };

		if (ans.lpaId) sharedDetails.Lpa = { connect: { id: ans.lpaId } };

		if (ans.applicantType) sharedDetails.ApplicantType = { connect: { id: ans.applicantType } };

		if (this.hasAnswer('applicationPhaseId')) {
			this.assertApplicationPhaseIsUnchanged();
		}

		if (this.hasAnswer('classificationId')) {
			this.assertClassificationIsPresent();
			this.assertPreApplicationClassificationIsMajor();
			sharedDetails.Classification = { connect: { id: ans.classificationId as string } };
		}

		if (this.hasAnswer('secondaryLpaId')) {
			sharedDetails.SecondaryLpa = ans.secondaryLpaId ? { connect: { id: ans.secondaryLpaId } } : { disconnect: true };
		}

		if (this.hasAnswer('specialismId')) {
			sharedDetails.Specialism = ans.specialismId ? { connect: { id: ans.specialismId } } : { disconnect: true };
		}

		if (this.hasAnswer('inspectorBandId')) {
			sharedDetails.InspectorBand = ans.inspectorBandId
				? { connect: { id: ans.inspectorBandId } }
				: { disconnect: true };
		}

		if (this.hasAnswer('subTypeId')) {
			input.SubType = ans.subTypeId ? { connect: { id: ans.subTypeId } } : { disconnect: true };
		}

		if (this.hasAnswer('stageId')) {
			input.Stage = ans.stageId ? { connect: { id: ans.stageId } } : { disconnect: true };
		}

		if (this.hasAnswer('categoryId')) {
			sharedDetails.Category = ans.categoryId ? { connect: { id: ans.categoryId } } : { disconnect: true };
		}

		if (this.hasAnswer('procedureId')) {
			sharedDetails.Procedure = ans.procedureId ? { connect: { id: ans.procedureId } } : { disconnect: true };
		}

		if (this.hasAnswer('preApplicationAdviceId')) {
			sharedDetails.PreApplicationAdvice = ans.preApplicationAdviceId
				? { connect: { id: ans.preApplicationAdviceId } }
				: { disconnect: true };
		}

		if (this.hasAnswer('outcomeTypeId')) {
			input.OutcomeType = ans.outcomeTypeId ? { connect: { id: ans.outcomeTypeId } } : { disconnect: true };
		}

		if (this.hasAnswer('decisionOutcomeId')) {
			input.DecisionOutcome = ans.decisionOutcomeId ? { connect: { id: ans.decisionOutcomeId } } : { disconnect: true };
		}

		if (this.hasAnswer('preApplicationCaseId')) {
			sharedDetails.PreApplicationCase = this.answers.preApplicationCaseId
				? { connect: { id: this.answers.preApplicationCaseId } }
				: { disconnect: true };
		}

		// Changing the advice type invalidates the other branch's reference, and a
		// stale case link would keep that pre-application out of every other case's list.
		if (this.hasAnswer('preApplicationAdviceId')) {
			if (ans.preApplicationAdviceId !== PRE_APPLICATION_ADVICE_ID.PINS) {
				sharedDetails.PreApplicationCase = { disconnect: true };
			}
			if (ans.preApplicationAdviceId !== PRE_APPLICATION_ADVICE_ID.COUNCIL) {
				sharedDetails.preApplicationReference = null;
			}
		}
	}

	/**
	 * Handles the semi-unique case of addresses being an object with unpopulated / populated keys.
	 * Decouples the relation if the submitted address is null.
	 */
	private mapAddress(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		if (this.hasAnswer('siteAddress')) {
			const rawAddress = this.answers.siteAddress;

			if (rawAddress) {
				const addressData = viewModelToAddressUpdateInput(rawAddress);
				sharedDetails.SiteAddress = { upsert: { create: addressData, update: addressData } };
			} else {
				sharedDetails.SiteAddress = { disconnect: true };
			}
		}
	}

	/**
	 * Creates the dates on the Dates reference table
	 */
	private mapDates(input: Prisma.S62aCaseUpdateInput, sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const datesToUpdate: DateUpdates = {};

		for (const [key, value] of Object.entries(this.answers)) {
			if (this.isDateField(key)) {
				datesToUpdate[key] = (value as Date | undefined) || null;
			}
		}

		if (this.hasAnswer('applicationValidDate')) {
			const validDate = this.answers.applicationValidDate;
			// 5 working days in UK time, skipping weekends and England and Wales bank holidays
			datesToUpdate.targetPublishDate = validDate ? addWorkingDays(validDate, 5) : null;
		}

		if (this.hasAnswer('reconsultationDetailsDate')) {
			const reconsultationDetails = this.answers.reconsultationDetailsDate;
			datesToUpdate.reconsultationDetailsSentDate = reconsultationDetails?.start ? reconsultationDetails.start : null;
			datesToUpdate.reconsultationDetailsDeadlineDate = reconsultationDetails?.end ? reconsultationDetails.end : null;
		}

		this.applyTargetDecisionDateLogic(datesToUpdate);

		// Dates that are the same for every case that shares the details are saved in S62aSharedDates, the rest on the case
		const caseDates: Prisma.S62aDatesUpdateWithoutS62aCaseInput & Prisma.S62aDatesCreateWithoutS62aCaseInput = {};
		const sharedDates: Prisma.S62aSharedDatesUpdateWithoutSharedDetailsInput &
			Prisma.S62aSharedDatesCreateWithoutSharedDetailsInput = {};
		for (const [key, value] of Object.entries(datesToUpdate) as [keyof DateUpdates, Date | null][]) {
			if (isSharedDateField(key)) {
				sharedDates[key] = value;
			} else {
				caseDates[key] = value;
			}
		}

		if (Object.keys(sharedDates).length > 0) {
			sharedDetails.S62aSharedDates = {
				upsert: {
					create: sharedDates,
					update: sharedDates
				}
			};
		}

		if (Object.keys(caseDates).length > 0) {
			input.S62aDates = {
				upsert: {
					create: caseDates,
					update: caseDates
				}
			};
		}
	}

	/**
	 * Calculates or clears targetDecisionDate when one of the answers it's calculated from is in the save.
	 * Returns `true` if targetDecisionDate was mutated, `false` otherwise.
	 */
	private applyTargetDecisionDateLogic(datesToUpdate: DateUpdates): boolean {
		const isAffected =
			this.hasAnswer('applicationValidDate') ||
			TARGET_DECISION_DATE_SHARED_INPUTS.some((field) => this.hasAnswer(field));

		if (!isAffected) return false;

		const answerOrExisting = <K extends keyof TargetDecisionDateInputs & keyof UpdateCaseAnswers>(field: K) =>
			this.hasAnswer(field) ? this.answers[field] : this.existingCase?.[field];

		datesToUpdate.targetDecisionDate = calculateTargetDecisionDate({
			applicationValidDate: answerOrExisting('applicationValidDate'),
			classificationId: answerOrExisting('classificationId'),
			eiaScreening: answerOrExisting('eiaScreening'),
			eiaScreeningOutcome: answerOrExisting('eiaScreeningOutcome')
		});
		return true;
	}

	/**
	 * Creates the data on the Fees reference table
	 */
	private mapFees(input: Prisma.S62aCaseUpdateInput): void {
		const feesToUpdate: Prisma.S62aFeesUpdateWithoutS62aCaseInput & Prisma.S62aFeesCreateWithoutS62aCaseInput = {};
		let hasFeeUpdates = false;

		for (const [key, value] of Object.entries(this.answers)) {
			if (this.isFeeBooleanField(key)) {
				feesToUpdate[key] = yesNoToBoolean(value);
				hasFeeUpdates = true;
			} else if (this.isFeeNumberField(key)) {
				feesToUpdate[key] = value === null || value === '' ? null : Number(value);
				hasFeeUpdates = true;
			} else if (this.isFeeDateField(key)) {
				feesToUpdate[key] = (value as Date) || null;
				hasFeeUpdates = true;
			} else if (this.isFeeStringField(key)) {
				feesToUpdate[key] = (value as string) || null;
				hasFeeUpdates = true;
			}
		}

		if (hasFeeUpdates) {
			input.S62aFees = {
				upsert: {
					create: feesToUpdate,
					update: feesToUpdate
				}
			};
		}
	}

	/**
	 * Creates the data on the Event reference table
	 */
	private mapEvent(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const eventToUpdate: Prisma.S62aEventUpdateWithoutSharedDetailsInput &
			Prisma.S62aEventCreateWithoutSharedDetailsInput = {};
		let hasEventUpdates = false;

		for (const [key, value] of Object.entries(this.answers)) {
			if (this.isEventDateField(key)) {
				eventToUpdate[key] = (value as Date) || null;
				hasEventUpdates = true;
			} else if (this.isEventNumberField(key)) {
				eventToUpdate[key] = value === null || value === '' ? null : new Prisma.Decimal(value as string | number);
				hasEventUpdates = true;
			} else if (this.isEventStringField(key)) {
				eventToUpdate[key] = (value as string) || null;
				hasEventUpdates = true;
			}
		}

		// Handled outside the loop: on write this is a relation, not a scalar column
		if (this.hasAnswer('siteVisitTypeId')) {
			eventToUpdate.SiteVisitType = this.answers.siteVisitTypeId
				? { connect: { id: this.answers.siteVisitTypeId } }
				: { disconnect: true };
			hasEventUpdates = true;
		}

		if (hasEventUpdates) {
			sharedDetails.S62aEvent = {
				upsert: {
					create: eventToUpdate,
					update: eventToUpdate
				}
			};
		}
	}

	/**
	 * Maps the Waste tab.
	 */
	private mapWaste(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		if (this.hasAnswer('wasteActivitiesDescription')) {
			sharedDetails.wasteActivitiesDescription = ans.wasteActivitiesDescription || null;
		}

		if (this.hasAnswer('isWasteManagementDevelopment')) {
			sharedDetails.isWasteManagementDevelopment =
				typeof ans.isWasteManagementDevelopment === 'boolean' ? yesNoToBoolean(ans.isWasteManagementDevelopment) : null;
		}

		// Deliberately not hasAnswer(): it returns false for an empty array, so
		// removing the last waste type would be skipped and the row would survive.
		if (ans.manageWasteTypes === undefined) return;

		const items = ans.manageWasteTypes ?? [];
		const persistedIds = this.persistedIds(this.existingCase?.manageWasteTypes);

		const createOperations: Prisma.S62aCaseWasteTypeCreateWithoutSharedDetailsInput[] = [];
		const updateOperations: Prisma.S62aCaseWasteTypeUpdateWithWhereUniqueWithoutSharedDetailsInput[] = [];

		const keepIds: string[] = [];

		for (const item of items) {
			if (!item.wasteTypeId) continue;

			const voidCapacity = this.selectedConditionalAmount(item, 'voidCapacityUnitId');
			const maxAnnualThroughput = this.selectedConditionalAmount(item, 'maxAnnualThroughputUnitId');

			// New items already carry an id from dynamic-forms, so only treat
			// the item as existing if that id was loaded from the database.
			if (item.id && persistedIds.has(item.id)) {
				keepIds.push(item.id);
				updateOperations.push({
					where: { id: item.id },
					data: {
						WasteType: { connect: { id: item.wasteTypeId } },
						voidCapacity,
						VoidCapacityUnit: item.voidCapacityUnitId
							? { connect: { id: item.voidCapacityUnitId } }
							: { disconnect: true },
						maxAnnualThroughput,
						MaxAnnualThroughputUnit: item.maxAnnualThroughputUnitId
							? { connect: { id: item.maxAnnualThroughputUnitId } }
							: { disconnect: true }
					}
				});
			} else {
				createOperations.push({
					WasteType: { connect: { id: item.wasteTypeId } },
					voidCapacity,
					VoidCapacityUnit: item.voidCapacityUnitId ? { connect: { id: item.voidCapacityUnitId } } : undefined,
					maxAnnualThroughput,
					MaxAnnualThroughputUnit: item.maxAnnualThroughputUnitId
						? { connect: { id: item.maxAnnualThroughputUnitId } }
						: undefined
				});
			}
		}

		sharedDetails.WasteTypes = {
			deleteMany: keepIds.length > 0 ? { id: { notIn: keepIds } } : {},
			...(createOperations.length > 0 && { create: createOperations }),
			...(updateOperations.length > 0 && { update: updateOperations })
		};
	}

	/**
	 * Creates the data on the Residential reference table
	 */
	private mapResidential(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const booleans: Prisma.S62aResidentialUpdateWithoutSharedDetailsInput &
			Prisma.S62aResidentialCreateWithoutSharedDetailsInput = {};
		let hasResidentialUpdates = false;

		for (const [key, value] of Object.entries(this.answers)) {
			if (this.isResidentialBooleanField(key)) {
				booleans[key] = typeof value === 'boolean' ? yesNoToBoolean(value) : null;
				hasResidentialUpdates = true;
			}
		}

		// Not hasAnswer() — that returns false for [], so removing the last entry
		// would silently fail to persist.
		const providedSides = [
			{ housingTypeId: HOUSING_TYPE_ID.EXISTING, items: this.answers.manageExistingHousing },
			{ housingTypeId: HOUSING_TYPE_ID.PROPOSED, items: this.answers.manageProposedHousing }
		].filter((side) => side.items !== undefined);

		if (!hasResidentialUpdates && providedSides.length === 0) {
			return;
		}

		const create: Prisma.S62aResidentialCreateWithoutSharedDetailsInput = { ...booleans };
		const update: Prisma.S62aResidentialUpdateWithoutSharedDetailsInput = { ...booleans };

		if (providedSides.length > 0) {
			const createOperations: Prisma.S62aResidentialHousingCreateWithoutS62aResidentialInput[] = [];
			const updateOperations: Prisma.S62aResidentialHousingUpdateWithWhereUniqueWithoutS62aResidentialInput[] = [];
			const keepIds: string[] = [];
			const managedHousingTypeIds: string[] = [];

			// Both sides live in one table, so one set covers them. Checking
			// against both also stops an id from one side being treated as new
			// if it's ever submitted under the other.
			const persistedIds = this.persistedIds([
				...(this.existingCase?.manageExistingHousing ?? []),
				...(this.existingCase?.manageProposedHousing ?? [])
			]);

			// We also need an array to catch EVERYTHING for the parent `create` upsert branch
			const allMappedRows: Prisma.S62aResidentialHousingCreateWithoutS62aResidentialInput[] = [];

			for (const { housingTypeId, items } of providedSides) {
				managedHousingTypeIds.push(housingTypeId);

				const safeItems = items ?? [];
				const mappedRows = this.mapHousingRows(safeItems, housingTypeId);

				// Add to our master list for the parent create branch
				allMappedRows.push(...mappedRows);

				safeItems.forEach((item, index) => {
					const mappedData = mappedRows[index];

					// New items already carry an id from dynamic-forms, so only treat
					// the item as existing if that id was loaded from the database.
					if (item.id && persistedIds.has(item.id)) {
						keepIds.push(item.id);
						updateOperations.push({
							where: { id: item.id },
							data: mappedData
						});
					} else {
						createOperations.push(mappedData);
					}
				});
			}

			create.Housing = {
				create: allMappedRows
			};

			update.Housing = {
				deleteMany: {
					housingTypeId: { in: managedHousingTypeIds },
					...(keepIds.length > 0 && { id: { notIn: keepIds } })
				},
				...(createOperations.length > 0 && { create: createOperations }),
				...(updateOperations.length > 0 && { update: updateOperations })
			};
		}

		sharedDetails.S62aResidential = { upsert: { create, update } };
	}

	/**
	 * Diffs the floorspace rows against the case as loaded: entries still in the
	 * list are updated, new ones created, and the rest deleted. A surviving
	 * entry's area rows are matched on their set rather than replaced, so an
	 * untouched set is left alone.
	 */
	private mapNonResidential(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const booleans: Prisma.S62aNonResidentialUpdateWithoutSharedDetailsInput &
			Prisma.S62aNonResidentialCreateWithoutSharedDetailsInput = {};
		let hasNonResidentialUpdates = false;

		for (const [key, value] of Object.entries(this.answers)) {
			if (this.isNonResidentialBooleanField(key)) {
				booleans[key] = typeof value === 'boolean' ? value : null;
				hasNonResidentialUpdates = true;
			}
		}

		// Not hasAnswer() — that returns false for [], so removing the last entry
		// would silently fail to persist.
		const entries = this.answers.manageNonResidentialFloorspace;

		if (!hasNonResidentialUpdates && entries === undefined) {
			return;
		}

		const create: Prisma.S62aNonResidentialCreateWithoutSharedDetailsInput = { ...booleans };
		const update: Prisma.S62aNonResidentialUpdateWithoutSharedDetailsInput = { ...booleans };

		if (entries !== undefined) {
			const persistedIds = this.persistedIds(this.existingCase?.manageNonResidentialFloorspace);

			const createOperations: Prisma.S62aNonResidentialFloorspaceCreateWithoutS62aNonResidentialInput[] = [];
			const updateOperations: Prisma.S62aNonResidentialFloorspaceUpdateWithWhereUniqueWithoutS62aNonResidentialInput[] =
				[];
			const keepIds: string[] = [];

			// Everything, for the parent create branch
			const allMappedRows: Prisma.S62aNonResidentialFloorspaceCreateWithoutS62aNonResidentialInput[] = [];

			for (const entry of entries) {
				if (!entry.useClassId) {
					// Part-built: the use class relation is required
					continue;
				}

				allMappedRows.push(this.mapFloorspaceRow(entry));

				// New items already carry an id from dynamic-forms, so only treat
				// the item as existing if that id was loaded from the database.
				if (entry.id && persistedIds.has(entry.id)) {
					keepIds.push(entry.id);
					updateOperations.push({
						where: { id: entry.id },
						// Built from the entry rather than the create shape, as the
						// area upserts need the entry id for their compound where.
						data: this.toFloorspaceUpdate(entry, entry.id)
					});
				} else {
					createOperations.push(this.mapFloorspaceRow(entry));
				}
			}

			create.Floorspace = { create: allMappedRows };

			update.Floorspace = {
				deleteMany: keepIds.length > 0 ? { id: { notIn: keepIds } } : {},
				...(createOperations.length > 0 && { create: createOperations }),
				...(updateOperations.length > 0 && { update: updateOperations })
			};
		}

		sharedDetails.S62aNonResidential = { upsert: { create, update } };
	}

	/**
	 * A persisted entry as an update. The subtype is disconnected rather than
	 * left alone when absent, so changing an entry from E to B2 clears the
	 * subtype it no longer has.
	 *
	 * Area rows are matched on (entry, set) through the compound unique, so an
	 * untouched set is updated in place rather than dropped and recreated. Sets
	 * no longer present are deleted, which is how a retail entry changed to a
	 * standard one loses its shop and net tradeable rows.
	 */
	private toFloorspaceUpdate(
		entry: NonResidentialFloorspaceItem,
		id: string
	): Prisma.S62aNonResidentialFloorspaceUpdateWithoutS62aNonResidentialInput {
		const values = entry as Record<string, string | number | null | undefined>;
		const areas = this.mapFloorspaceAreaRows(values);

		const data: Prisma.S62aNonResidentialFloorspaceUpdateWithoutS62aNonResidentialInput = {
			UseClass: { connect: { id: entry.useClassId! } },
			UseClassSubtype: entry.useClassSubtypeId ? { connect: { id: entry.useClassSubtypeId } } : { disconnect: true },
			otherTypeOfUse: entry.useClassId === USE_CLASS_ID.OTHER ? (entry.otherTypeOfUse ?? null) : null,
			hasRoomsChange: entry.hasRoomsChange === undefined ? null : entry.hasRoomsChange === BOOLEAN_OPTIONS.YES
		};

		for (const field of ROOMS_FIELDS) {
			data[field] = toIntOrNull(values[field]);
		}

		data.Areas = {
			deleteMany: { floorspaceSetId: { notIn: areas.map(({ floorspaceSetId }) => floorspaceSetId) } },
			...(areas.length > 0 && {
				upsert: areas.map(({ floorspaceSetId, row }) => ({
					where: {
						// eslint-disable-next-line camelcase -- Prisma-generated compound unique selector
						s62aFloorspaceEntryId_floorspaceSetId: {
							s62aFloorspaceEntryId: id,
							floorspaceSetId
						}
					},
					create: row,
					update: row
				}))
			})
		};

		return data;
	}

	/**
	 * One manage list item as a nested create.
	 */
	private mapFloorspaceRow(
		entry: NonResidentialFloorspaceItem
	): Prisma.S62aNonResidentialFloorspaceCreateWithoutS62aNonResidentialInput {
		// One cast where the index signature's unknown enters, then typed values
		const values = entry as Record<string, string | number | null | undefined>;

		const row: Prisma.S62aNonResidentialFloorspaceCreateWithoutS62aNonResidentialInput = {
			UseClass: { connect: { id: entry.useClassId! } },
			otherTypeOfUse: entry.useClassId === USE_CLASS_ID.OTHER ? (entry.otherTypeOfUse ?? null) : null,
			hasRoomsChange: entry.hasRoomsChange === undefined ? null : entry.hasRoomsChange === BOOLEAN_OPTIONS.YES
		};

		if (entry.useClassSubtypeId) {
			row.UseClassSubtype = { connect: { id: entry.useClassSubtypeId } };
		}

		for (const field of ROOMS_FIELDS) {
			row[field] = toIntOrNull(values[field]);
		}

		const areas = this.mapFloorspaceAreaRows(values);
		if (areas.length > 0) {
			row.Areas = { create: areas.map(({ row: area }) => area) };
		}

		return row;
	}

	/**
	 * One area row per set that has a figure on it, so a standard entry doesn't
	 * carry two empty retail rows. The set id is returned alongside the row, as
	 * the update path needs it for the compound where.
	 */
	private mapFloorspaceAreaRows(
		values: Record<string, string | number | null | undefined>
	): { floorspaceSetId: string; row: Prisma.S62aNonResidentialFloorspaceAreaCreateWithoutFloorspaceEntryInput }[] {
		const rows: {
			floorspaceSetId: string;
			row: Prisma.S62aNonResidentialFloorspaceAreaCreateWithoutFloorspaceEntryInput;
		}[] = [];

		for (const floorspaceSetId of Object.values(FLOORSPACE_SET_ID)) {
			const row: Prisma.S62aNonResidentialFloorspaceAreaCreateWithoutFloorspaceEntryInput = {
				FloorspaceSet: { connect: { id: floorspaceSetId } }
			};
			let hasFigure = false;

			for (const field of AREA_FIELDS) {
				const value = toDecimalOrNull(values[areaFieldName(floorspaceSetId, field)]);
				row[field] = value;
				if (value !== null) {
					hasFigure = true;
				}
			}

			if (hasFigure) {
				rows.push({ floorspaceSetId, row });
			}
		}

		return rows;
	}

	private isNonResidentialBooleanField(key: string): key is (typeof NON_RESIDENTIAL_BOOLEAN_FIELDS)[number] {
		return NON_RESIDENTIAL_BOOLEAN_SET.has(key);
	}

	/**
	 * Turns the manage list items into nested creates.
	 */
	private mapHousingRows(
		items: ResidentialHousingItem[],
		housingTypeId: string
	): Prisma.S62aResidentialHousingCreateWithoutS62aResidentialInput[] {
		return items.map((item) => {
			if (!item.occupancyTypeId || !item.unitTypeId) {
				throw new Error(
					`Cannot save ${housingTypeId} housing entry ${item.id}: occupancy type and unit type are required`
				);
			}

			const row: Prisma.S62aResidentialHousingCreateWithoutS62aResidentialInput = {
				HousingType: { connect: { id: housingTypeId } },
				OccupancyType: { connect: { id: item.occupancyTypeId } },
				UnitType: { connect: { id: item.unitTypeId } }
			};

			for (const field of HOUSING_BEDROOM_FIELDS) {
				const value = item[field];
				row[field] = value === undefined || value === null || value === '' ? null : Number(value);
			}

			return row;
		});
	}

	/**
	 * Handles all the LPA contact fields for both primary
	 * and secondary LPAs.
	 */
	private mapLpaContacts(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const hasLpaContactFields =
			this.hasAnswer('lpaFirstName') ||
			this.hasAnswer('lpaLastName') ||
			this.hasAnswer('lpaEmailAddress') ||
			this.hasAnswer('lpaPhoneNumber');

		if (hasLpaContactFields) {
			const lpaContactData = {
				firstName: this.answers.lpaFirstName || null,
				lastName: this.answers.lpaLastName || null,
				email: this.answers.lpaEmailAddress || null,
				telephoneNumber: this.answers.lpaPhoneNumber || null
			};
			sharedDetails.LpaContact = {
				upsert: { create: lpaContactData, update: lpaContactData }
			};
		}

		const hasSecLpaContactFields =
			this.hasAnswer('secondaryLpaFirstName') ||
			this.hasAnswer('secondaryLpaLastName') ||
			this.hasAnswer('secondaryLpaEmailAddress') ||
			this.hasAnswer('secondaryLpaPhoneNumber');

		if (hasSecLpaContactFields) {
			const secLpaContactData = {
				firstName: this.answers.secondaryLpaFirstName || null,
				lastName: this.answers.secondaryLpaLastName || null,
				email: this.answers.secondaryLpaEmailAddress || null,
				telephoneNumber: this.answers.secondaryLpaPhoneNumber || null
			};
			sharedDetails.SecondaryLpaContact = {
				upsert: { create: secLpaContactData, update: secLpaContactData }
			};
		}
	}

	/**
	 * Handles the manage list items for applicants and agent contacts, and their organisations,
	 * making sure to handle upserting old fields and creating new ones, including addresses.
	 */
	private mapApplicantsAndAgents(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[] = [];
		const createOperations: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[] = [];

		this.mapAgentOrganisation(updateOperations, createOperations);
		this.mapAgentContacts(updateOperations);
		this.mapApplicantOrganisations(updateOperations, createOperations);
		this.mapApplicantContacts(updateOperations, createOperations);
		this.mapAdditionalContacts(updateOperations, createOperations);

		if (updateOperations.length > 0 || createOperations.length > 0) {
			sharedDetails.S62aToApplicants = {};
			if (updateOperations.length > 0) sharedDetails.S62aToApplicants.update = updateOperations;
			if (createOperations.length > 0) sharedDetails.S62aToApplicants.create = createOperations;
		}
	}

	private mapAgentOrganisation(
		updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[],
		createOperations: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[]
	): void {
		if (!this.hasAnswer('agentName') && !this.hasAnswer('agentAddress')) return;

		const agentRelId = this.existingCase?.agentRelationId;

		if (agentRelId) {
			let addressPayload;

			if (this.hasAnswer('agentAddress')) {
				if (this.answers.agentAddress) {
					const addressData = this.toAddressInput(this.answers.agentAddress);
					addressPayload = {
						upsert: {
							where: optionalWhere(this.existingCase?.agentOrganisationAddressId),
							create: addressData,
							update: addressData
						}
					};
				} else {
					addressPayload = { disconnect: true };
				}
			}

			updateOperations.push({
				where: { id: agentRelId },
				data: {
					Organisation: {
						update: {
							name: this.answers.agentName !== undefined ? this.answers.agentName : undefined,
							Address: addressPayload
						}
					}
				}
			});
		} else if (this.answers.agentName) {
			createOperations.push({
				Role: { connect: { id: CONTACT_ROLES_ID.AGENT } },
				Organisation: {
					create: {
						name: this.answers.agentName,
						Address: this.answers.agentAddress ? { create: this.toAddressInput(this.answers.agentAddress) } : undefined
					}
				}
			});
		}
	}

	private mapAgentContacts(
		updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[]
	): void {
		if (!this.answers.manageAgentContactDetails) return;

		const agentRelId = this.existingCase?.agentRelationId;
		if (!agentRelId) return;

		for (const contact of this.answers.manageAgentContactDetails) {
			if (contact.organisationToContactRelationId) {
				updateOperations.push({
					where: { id: agentRelId },
					data: {
						Organisation: {
							update: {
								OrganisationToContact: {
									update: {
										where: { id: contact.organisationToContactRelationId },
										data: { Contact: { update: this.extractAgentContactFields(contact) } }
									}
								}
							}
						}
					}
				});
			} else {
				updateOperations.push({
					where: { id: agentRelId },
					data: {
						Organisation: {
							update: {
								OrganisationToContact: {
									create: [{ Contact: { create: this.extractAgentContactFields(contact) } }]
								}
							}
						}
					}
				});
			}
		}
	}

	private mapApplicantOrganisations(
		updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[],
		createOperations: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[]
	): void {
		if (!this.answers.manageApplicantOrganisations) return;

		for (const org of this.answers.manageApplicantOrganisations) {
			if (org.organisationRelationId) {
				const addressData = org.organisationAddress ? this.toAddressInput(org.organisationAddress) : null;
				updateOperations.push({
					where: { id: org.organisationRelationId },
					data: {
						Organisation: {
							update: {
								name: org.organisationName,
								Address: addressData
									? {
											upsert: {
												where: optionalWhere(org.organisationAddressId),
												create: addressData,
												update: addressData
											}
										}
									: undefined
							}
						}
					}
				});
			} else {
				createOperations.push({
					Role: { connect: { id: CONTACT_ROLES_ID.APPLICANT } },
					Organisation: {
						create: {
							name: org.organisationName,
							Address: org.organisationAddress ? { create: this.toAddressInput(org.organisationAddress) } : undefined
						}
					}
				});
			}
		}
	}

	private mapApplicantContacts(
		updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[],
		createOperations: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[]
	): void {
		if (!this.answers.manageApplicantContactDetails) return;

		if (this.existingCase?.applicantType === APPLICANT_TYPE_ID.ORGANISATION) {
			this.mapApplicantOrganisationContacts(updateOperations);
		} else if (this.existingCase?.applicantType === APPLICANT_TYPE_ID.INDIVIDUAL) {
			this.mapApplicantIndividualContacts(updateOperations, createOperations);
		}
	}

	private mapApplicantOrganisationContacts(
		updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[]
	): void {
		const orgIdToRelId = new Map<string, string>();
		this.existingCase?.manageApplicantOrganisations?.forEach((org) => {
			if (org.id && org.organisationRelationId) orgIdToRelId.set(org.id, org.organisationRelationId);
		});

		for (const contact of this.answers.manageApplicantContactDetails!) {
			if (!contact.applicantContactOrganisation) continue;

			const targetRelId = orgIdToRelId.get(contact.applicantContactOrganisation);
			if (!targetRelId) continue;

			if (!contact.organisationToContactRelationId) {
				updateOperations.push({
					where: { id: targetRelId },
					data: {
						Organisation: {
							update: {
								OrganisationToContact: {
									create: [{ Contact: { create: this.extractApplicantContactFields(contact) } }]
								}
							}
						}
					}
				});
			} else {
				const existing = this.existingCase?.manageApplicantContactDetails?.find(
					(c) => c.organisationToContactRelationId === contact.organisationToContactRelationId
				);

				if (existing && existing.applicantContactOrganisation !== contact.applicantContactOrganisation) {
					const sourceRelId = existing.applicantContactOrganisation
						? orgIdToRelId.get(existing.applicantContactOrganisation)
						: undefined;

					if (sourceRelId && existing.id) {
						updateOperations.push({
							where: { id: sourceRelId },
							data: {
								Organisation: {
									update: {
										OrganisationToContact: {
											deleteMany: [{ id: contact.organisationToContactRelationId }]
										}
									}
								}
							}
						});
						updateOperations.push({
							where: { id: targetRelId },
							data: {
								Organisation: {
									update: {
										OrganisationToContact: {
											create: [{ Contact: { connect: { id: existing.id } } }]
										}
									}
								}
							}
						});
					}
				} else {
					updateOperations.push({
						where: { id: targetRelId },
						data: {
							Organisation: {
								update: {
									OrganisationToContact: {
										update: {
											where: { id: contact.organisationToContactRelationId },
											data: { Contact: { update: this.extractApplicantContactFields(contact) } }
										}
									}
								}
							}
						}
					});
				}
			}
		}
	}

	private mapApplicantIndividualContacts(
		updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[],
		createOperations: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[]
	): void {
		for (const contact of this.answers.manageApplicantContactDetails!) {
			if (contact.applicantRelationId) {
				updateOperations.push({
					where: { id: contact.applicantRelationId },
					data: {
						Contact: { update: this.extractApplicantContactFields(contact) }
					}
				});
			} else {
				createOperations.push({
					Role: { connect: { id: CONTACT_ROLES_ID.APPLICANT } },
					Contact: { create: this.extractApplicantContactFields(contact) }
				});
			}
		}
	}

	/**
	 * Handles the additional contacts field
	 */
	private mapAdditionalContacts(
		updateOperations: Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutSharedDetailsInput[],
		createOperations: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[]
	): void {
		if (!this.answers.manageAdditionalContacts) return;

		for (const contact of this.answers.manageAdditionalContacts) {
			let roleId: string = CONTACT_ROLES_ID.INTERESTED_PARTY;
			let roleDisplayName = CONTACT_ROLES.find((role) => role.id === roleId)?.displayName || 'Interested party';

			if (contact.additionalContactType === 'other' && contact.additionalContactType_otherContactType) {
				roleId = slugify(contact.additionalContactType_otherContactType);
				roleDisplayName = sentenceCase(contact.additionalContactType_otherContactType);
			} else if (contact.additionalContactType) {
				roleId = contact.additionalContactType;
				roleDisplayName = CONTACT_ROLES.find((role) => role.id === roleId)?.displayName || roleDisplayName;
			}

			const addressData = contact.additionalContactAddress
				? this.toAddressInput(contact.additionalContactAddress)
				: null;

			const contactData = {
				firstName: contact.firstName || null,
				lastName: contact.lastName || null,
				orgName: contact.organisationName || null,
				email: contact.emailAddress || null,
				telephoneNumber: contact.phoneNumber || null,
				...(addressData && { Address: { create: addressData } })
			};

			const dataToUpdateOrCreate = {
				Role: {
					connectOrCreate: {
						where: { id: roleId },
						create: {
							id: roleId,
							displayName: roleDisplayName
						}
					}
				}
			};

			if (contact.additionalContactRelationId) {
				updateOperations.push({
					where: { id: contact.additionalContactRelationId },
					data: {
						...dataToUpdateOrCreate,
						Contact: {
							update: contactData
						}
					}
				});
			} else {
				createOperations.push({
					...dataToUpdateOrCreate,
					Contact: {
						create: contactData
					}
				});
			}
		}
	}

	private extractApplicantContactFields(contact: ApplicantContactAnswer): Prisma.ContactCreateInput {
		return {
			firstName: contact.applicantFirstName || null,
			lastName: contact.applicantLastName || null,
			email: contact.applicantContactEmail || null,
			telephoneNumber: contact.applicantContactTelephoneNumber || null
		};
	}

	private extractAgentContactFields(contact: AgentContactAnswer): Prisma.ContactCreateInput {
		return {
			firstName: contact.agentFirstName || null,
			lastName: contact.agentLastName || null,
			email: contact.agentContactEmail || null,
			telephoneNumber: contact.agentContactTelephoneNumber || null
		};
	}

	private toAddressInput(address: Address) {
		return {
			line1: address.addressLine1,
			line2: address.addressLine2,
			townCity: address.townCity,
			county: address.county,
			postcode: address.postcode
		};
	}

	/*
	 * Maps the EIA tab scalar fields.
	 * environmentalStatementReceivedDate is handled by mapDates via S62A_DATE_FIELDS.
	 */
	private mapEiaScalars(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		if (this.hasAnswer('eiaScreening')) {
			sharedDetails.eiaScreening = typeof ans.eiaScreening === 'boolean' ? yesNoToBoolean(ans.eiaScreening) : null;
		}

		if (this.hasAnswer('eiaScreeningOutcome')) {
			sharedDetails.eiaScreeningOutcome =
				typeof ans.eiaScreeningOutcome === 'boolean' ? yesNoToBoolean(ans.eiaScreeningOutcome) : null;
		}
	}

	/**
	 * Maps the Case Team tab.
	 *
	 * Answers carry Entra IDs -the DB stores User relations, so each role is
	 * connectOrCreate'd on idpUserId.
	 */
	private mapCaseTeam(input: Prisma.S62aCaseUpdateInput, sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		for (const { field, relation } of CASE_TEAM_USER_RELATIONS) {
			if (!this.hasAnswer(field)) continue;

			const idpUserId = ans[field];
			const userUpdate = idpUserId
				? { connectOrCreate: { where: { idpUserId }, create: { idpUserId } } }
				: { disconnect: true };

			// The assessor inspector can differ between cases; the rest of the team is the shared details'
			if (relation === 'AssessorInspector') {
				input.AssessorInspector = userUpdate;
			} else {
				sharedDetails[relation] = userUpdate;
			}
		}

		this.mapCaseTeamInspectors(sharedDetails);
	}

	/**
	 * Diffs the inspector rows against the case as loaded: rows still in the
	 * list are updated, new ones created, and the rest deleted. Prisma runs
	 * deleteMany before create, so removing and re-adding the same user in one
	 * save does not trip the (sharedDetailsId, userId) unique constraint.
	 */
	private mapCaseTeamInspectors(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		// Deliberately didn't use hasAnswer() as it returns false for an empty array, so
		// removing the last inspector would be skipped and the row would survive.
		if (this.answers.manageCaseTeamInspectors === undefined) return;

		const items = this.answers.manageCaseTeamInspectors ?? [];
		const persistedIds = this.persistedIds(this.existingCase?.manageCaseTeamInspectors);

		const createOperations: Prisma.S62aCaseInspectorCreateWithoutSharedDetailsInput[] = [];
		const updateOperations: Prisma.S62aCaseInspectorUpdateWithWhereUniqueWithoutSharedDetailsInput[] = [];
		const keepIds: string[] = [];

		for (const item of items) {
			if (!item.inspectorId) {
				continue;
			}

			const assignedDate = item.inspectorAssignedDate ? new Date(item.inspectorAssignedDate) : null;
			const appointedDate = item.inspectorAppointedDate ? new Date(item.inspectorAppointedDate) : null;

			// New items already carry an id from dynamic-forms, so only treat
			// the item as existing if that id was loaded from the database.
			if (item.id && persistedIds.has(item.id)) {
				keepIds.push(item.id);
				updateOperations.push({
					where: { id: item.id },
					data: {
						User: {
							connectOrCreate: {
								where: { idpUserId: item.inspectorId },
								create: { idpUserId: item.inspectorId }
							}
						},
						assignedDate,
						appointedDate
					}
				});
			} else {
				createOperations.push({
					User: {
						connectOrCreate: {
							where: { idpUserId: item.inspectorId },
							create: { idpUserId: item.inspectorId }
						}
					},
					assignedDate,
					appointedDate
				});
			}
		}

		sharedDetails.Inspectors = {
			deleteMany: keepIds.length > 0 ? { id: { notIn: keepIds } } : {},
			...(createOperations.length > 0 && { create: createOperations }),
			...(updateOperations.length > 0 && { update: updateOperations })
		};
	}
	/*
	 * Maps the Press Notice tab scalar fields.
	 */
	private mapPressNotice(input: Prisma.S62aCaseUpdateInput, sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		const ans = this.answers;

		if (this.hasAnswer('pressNoticeCost')) {
			input.pressNoticeCost = toDecimalOrNull(ans.pressNoticeCost);
		}

		if (this.hasAnswer('pressNoticePlaced')) {
			sharedDetails.pressNoticePlaced = typeof ans.pressNoticePlaced === 'string' ? ans.pressNoticePlaced : null;
		}

		if (this.hasAnswer('pressNoticeReference')) {
			sharedDetails.pressNoticeReference =
				typeof ans.pressNoticeReference === 'string' ? ans.pressNoticeReference : null;
		}
	}

	private mapVehicleParking(sharedDetails: S62aSharedCaseDetailsUpdateInput): void {
		if (this.answers.vehicleParking === undefined) return;

		const items: VehicleParkingItem[] = this.answers.vehicleParking ?? [];
		const persistedIds = this.persistedIds(this.existingCase?.vehicleParking);

		const createOperations: Prisma.S62aVehicleParkingCreateWithoutSharedDetailsInput[] = [];
		const updateOperations: Prisma.S62aVehicleParkingUpdateWithWhereUniqueWithoutSharedDetailsInput[] = [];
		const keepIds: string[] = [];

		for (const item of items) {
			if (!item || (!item.vehicleType && !item.otherVehicleType)) {
				continue;
			}

			const rawOther = typeof item.otherVehicleType === 'string' ? item.otherVehicleType.trim() : '';
			const rawNestedOther =
				typeof item.vehicleType_otherVehicleType === 'string' ? item.vehicleType_otherVehicleType.trim() : '';

			const usableOtherType: string = rawNestedOther || rawOther;
			const hasOtherText = usableOtherType.length > 0;

			const existingSpaces = toIntOrNull(item.existingSpaces);
			const proposedSpaces = toIntOrNull(item.proposedSpaces);

			// New items already carry an id from dynamic-forms, so only treat
			// the item as existing if that id was loaded from the database.
			if (item.id && persistedIds.has(item.id)) {
				keepIds.push(item.id);
				updateOperations.push({
					where: { id: item.id },
					data: {
						vehicleType: item.vehicleType,
						otherVehicleType: hasOtherText ? usableOtherType : null,
						existingSpaces,
						proposedSpaces
					}
				});
			} else {
				createOperations.push({
					VehicleType: {
						connect: { id: item.vehicleType }
					},
					otherVehicleType: hasOtherText ? usableOtherType : undefined,
					existingSpaces,
					proposedSpaces
				});
			}
		}

		sharedDetails.VehicleParking = {
			deleteMany: keepIds.length > 0 ? { id: { notIn: keepIds } } : {},
			...(createOperations.length > 0 && { create: createOperations }),
			...(updateOperations.length > 0 && { update: updateOperations })
		};
	}

	private isDateField(key: string): key is (typeof S62A_DATE_FIELDS)[number] {
		return DATE_FIELDS_SET.has(key);
	}

	private isFeeBooleanField(key: string): key is (typeof FEE_BOOLEAN_FIELDS)[number] {
		return FEE_BOOLEAN_SET.has(key);
	}

	private isFeeNumberField(key: string): key is (typeof FEE_NUMBER_FIELDS)[number] {
		return FEE_NUMBER_SET.has(key);
	}

	private isFeeDateField(key: string): key is (typeof FEE_DATE_FIELDS)[number] {
		return FEE_DATE_SET.has(key);
	}

	private isFeeStringField(key: string): key is (typeof FEE_STRING_FIELDS)[number] {
		return FEE_STRING_SET.has(key);
	}

	private isEventDateField(key: string): key is (typeof EVENT_DATE_FIELDS)[number] {
		return EVENT_DATE_SET.has(key);
	}

	private isEventNumberField(key: string): key is (typeof EVENT_NUMBER_FIELDS)[number] {
		return EVENT_NUMBER_SET.has(key);
	}

	private isEventStringField(key: string): key is (typeof EVENT_STRING_FIELDS)[number] {
		return EVENT_STRING_SET.has(key);
	}

	private isResidentialBooleanField(key: string): key is (typeof RESIDENTIAL_BOOLEAN_FIELDS)[number] {
		return RESIDENTIAL_BOOLEAN_SET.has(key);
	}

	private hasAnswer(key: keyof UpdateCaseAnswers): boolean {
		const value = this.answers[key];
		if (Array.isArray(value)) {
			return value.length > 0;
		}
		return value !== undefined;
	}

	/**
	 * The conditional radio posts one input per unit option. Pull the amount
	 * belonging to the selected unit and discard the rest.
	 */
	private selectedConditionalAmount(
		item: WasteTypeItem,
		unitFieldName: 'voidCapacityUnitId' | 'maxAnnualThroughputUnitId'
	): Prisma.Decimal | null {
		const unitId = item[unitFieldName];
		if (!unitId) return null;

		const raw = item[`${unitFieldName}_${unitId}`];
		if (raw === undefined || raw === null || raw === '') return null;

		return new Prisma.Decimal(raw as string | number);
	}
}
