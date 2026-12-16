import {
	APPLICATION_PROCEDURE,
	APPLICATION_PROCEDURE_ID,
	APPLICATION_SUB_TYPE_ID,
	APPLICATION_SUB_TYPES,
	APPLICATION_TYPE_ID,
	APPLICATION_TYPES
} from '@pins/crowndev-database/src/seed/data-static.ts';
import {
	APPLICANT_TYPE_ID,
	APPLICANT_TYPES,
	ADDITIONAL_CONTACT_ROLE_IDS,
	CONTACT_ROLES,
	DECISION_OUTCOMES,
	INSPECTOR_BANDS,
	MAJOR_OR_NON_MAJORS,
	OUTCOME_TYPES,
	PRE_APPLICATION_ADVICE,
	PRE_APPLICATION_OR_APPLICATION_ID,
	PRE_APPLICATION_OR_APPLICATIONS,
	VEHICLE_PARKING_CATEGORIES,
	VEHICLE_PARKING_CATEGORY_MAP,
	S62A_APPLICATION_STATUSES,
	S62A_CATEGORIES,
	S62A_PRE_APPLICATION_STATUSES,
	S62A_STAGES,
	SITE_VISIT_TYPE_ID,
	SITE_VISIT_TYPES,
	SPECIALISMS,
	WASTE_TYPES,
	WASTE_UNIT_ID,
	WASTE_UNITS,
	WASTE_TYPES_WITHOUT_VOID_CAPACITY,
	PRE_APPLICATION_ADVICE_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import {
	AddressValidator,
	BOOLEAN_OPTIONS,
	COMPONENT_TYPES,
	ConditionalRequiredValidator,
	CoordinatesValidator,
	createQuestions,
	CrossQuestionValidator,
	DateValidator,
	DateTimeValidator,
	EmailValidator,
	NumericValidator,
	questionClasses,
	RequiredValidator,
	SameAnswerValidator,
	StringValidator
} from '@planning-inspectorate/dynamic-forms';
import { UniqueMultipleListFieldValidator } from '@pins/crowndev-lib/validators/unique-multiple-list-field-validator.ts';
import { ConditionalLengthValidator } from '@pins/crowndev-lib/validators/conditional-length-validator.ts';
import {
	type CaseTeamInspectorItem,
	type NonResidentialFloorspaceItem,
	type ResidentialHousingItem,
	type S62aCaseViewModel
} from './view-model.ts';
import { CUSTOM_COMPONENT_CLASSES, CUSTOM_COMPONENTS } from '@pins/crowndev-lib/forms/custom-components/index.ts';
import { SEPARATOR_TYPE } from '@pins/crowndev-lib/forms/custom-components/custom-multi-field-input/question.js';
import MultiFieldInputValidator from '@pins/crowndev-lib/validators/multi-field-input-validator.js';
import { CASE_DETAILS_QUESTION_TEXT } from './constants.ts';
import { getApplicantContactsValidator, isApplicationType } from '../util/questions.ts';
import { inspectorsToOffer } from '../util/case-team-inspectors.ts';
import { getLpaOptions, referenceDataToRadioOptions } from '@pins/crowndev-lib/util/questions.ts';
import CustomDatePeriodValidator from '@pins/crowndev-lib/validators/custom-date-period-validator.js';
import FeeAmountValidator from '@pins/crowndev-lib/forms/custom-components/fee-amount/fee-amount-validator.js';
import CILAmountValidator from '@pins/crowndev-lib/forms/custom-components/cil-amount/cil-amount-validator.ts';
import CILAmountLengthValidator from '@pins/crowndev-lib/forms/custom-components/cil-amount/cil-amount-length-validator.ts';
import SiteVisitDateTimeValidator from '@pins/crowndev-lib/forms/custom-components/site-visit-date-time/validator.ts';
import { multiContactQuestions, createLpaContactQuestion } from '../util/question-factories.ts';
import { getApplicantOrganisationOptions } from '../../../cases/util/applicant-organisation-options.ts';
import TelephoneNumberValidator from '@pins/crowndev-lib/validators/telephone-number-validator.ts';
import MultiConditionalNumericValidator from '@pins/crowndev-lib/forms/custom-components/multi-conditional-radio/multi-conditional-numeric-validator.ts';
import UniqueListFieldValidator from '@pins/crowndev-lib/validators/unique-list-field-validator.ts';
import { toIntOrNull } from '@pins/crowndev-lib/util/numbers.ts';
import {
	MAX_VEHICLE_PARKING_SPACES,
	toVehicleParkingRow,
	vehicleParkingRemovalSummary,
	vehicleTypeName
} from '../util/vehicle-parking.ts';
import { escapeHtml, insertWbr } from '@pins/crowndev-lib/util/string.ts';
import type { EntraGroupMembers, UserMap } from '@pins/crowndev-lib/util/entra-groups.ts';
import RequiredGroupValidator from '@pins/crowndev-lib/validators/required-group-validator.ts';
import { housingQuestions, residentialTotalQuestions } from '../util/housing-questions.ts';
import { floorspaceQuestions } from '../util/floorspace-questions.ts';
import type { ResidentialTotals } from '../util/residential-totals.ts';
import type { ColumnFormatContext } from '@pins/crowndev-lib/forms/custom-components/manage-list/table/defined-columns-list-table/question.ts';
import {
	additionalContactColumns,
	applicantOrganisationColumns,
	caseTeamInspectorColumns,
	contactColumns
} from '../util/table-columns.ts';
import ManageListItemsCompleteValidator from '@pins/crowndev-lib/validators/manage-list-items-complete-validator.ts';
import type { PreApplicationCaseOption } from '../util/pre-application.ts';
import NoOptionsValidator from '@pins/crowndev-lib/validators/no-options-validator.ts';
import NameValidator from '@pins/crowndev-lib/validators/name-validator.ts';
import { HEARING_DATE_PREREQUISITES, SITE_VISIT_DATE_PREREQUISITES } from './prerequisite-errors.ts';
import { PrerequisitesValidator } from '@pins/crowndev-lib/validators/prerequisites-validator.ts';
import { getAndSortLegacyUsers } from '../util/users.ts';

interface QuestionOverrides {
	isQuestionView?: boolean;
	groupMembers: EntraGroupMembers;
	userMap: UserMap;
	manageListItemId?: string | null;
	/**
	 * Passed separately because getQuestions otherwise receives DB-only answers,
	 * and a new entry's occupancy exists only in session until Save and continue.
	 */
	proposedHousing?: ResidentialHousingItem[];
	existingHousing?: ResidentialHousingItem[];
	nonResidentialFloorspace?: NonResidentialFloorspaceItem[];
	residentialTotals?: ResidentialTotals;
	preApplicationCaseOptions?: PreApplicationCaseOption[];
	/** Applicant organisation pre-selected on a new applicant contact, from the contact prompt banner's link */
	preselectedApplicantOrganisationId?: string;
	/**
	 * Passed separately for the same reason as the housing entries, so an
	 * inspector added this session isn't offered again before Save.
	 */
	caseTeamInspectors?: CaseTeamInspectorItem[];
}

type ApplicantOrg = {
	id: string;
	organisationName: string;
	organisationAddress?: Record<string, unknown>;
};

export function getQuestions(
	answers: S62aCaseViewModel,
	{
		isQuestionView,
		groupMembers,
		userMap,
		manageListItemId,
		proposedHousing,
		existingHousing,
		residentialTotals,
		preApplicationCaseOptions,
		preselectedApplicantOrganisationId,
		caseTeamInspectors
	}: QuestionOverrides
) {
	const isLbcCase = answers?.typeId === APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT;
	// The LBC case of a connected application, which has no fee
	const isLbcSubTypeCase = answers?.subTypeId === APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT;
	const applicationTypesNotLBC = APPLICATION_TYPES.filter(
		(type) => type.id !== APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT
	);
	const lbcApplicationType = APPLICATION_TYPES.filter(
		(type) => type.id === APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT
	);

	const preAppOrAppPath = isApplicationType(answers.applicationPhaseId)
		? answers.applicationPhaseId
		: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION;

	const isPreApp = preAppOrAppPath === PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION;
	const statusOptions = isPreApp ? S62A_PRE_APPLICATION_STATUSES : S62A_APPLICATION_STATUSES;

	// S62A only permits Hearing and Written representations
	const S62A_PROCEDURE_IDS: string[] = [APPLICATION_PROCEDURE_ID.HEARING, APPLICATION_PROCEDURE_ID.WRITTEN_REPS];
	const s62aProcedures = APPLICATION_PROCEDURE.filter((p) => S62A_PROCEDURE_IDS.includes(p.id));

	const CIL_DATA = {
		type: CUSTOM_COMPONENTS.CIL_AMOUNT,
		question: 'Is the application liable for the Community Infrastructure Levy (CIL)?',
		fieldName: 'cilLiable',
		url: 'cil-liable',
		cilAmountInputFieldName: 'cilAmount',
		cilAmountQuestion: 'What is the Community Infrastructure Levy (CIL) amount?',
		validators: [new CILAmountValidator(), new CILAmountLengthValidator()]
	};

	const isPinsAdvice = answers?.preApplicationAdviceId === PRE_APPLICATION_ADVICE_ID.PINS;

	const isIndividual = answers?.applicantType === APPLICANT_TYPE_ID.INDIVIDUAL;
	const manageApplicantOrganisations = !isIndividual ? (answers?.manageApplicantOrganisations as ApplicantOrg[]) : [];
	const applicantOrganisationOptions = getApplicantOrganisationOptions(manageApplicantOrganisations);
	const hasAgent = answers?.hasAgent === BOOLEAN_OPTIONS.YES;

	const applicantContactsValidator = getApplicantContactsValidator(hasAgent, isIndividual);

	const throughputUnits = WASTE_UNITS.filter((u) => u.id !== WASTE_UNIT_ID.CUBIC_METRES);

	const WASTE_UNIT_SUFFIXES: Record<string, string> = {
		[WASTE_UNIT_ID.CUBIC_METRES]: 'm³',
		[WASTE_UNIT_ID.TONNES]: 't',
		[WASTE_UNIT_ID.LITRES]: 'l'
	};

	const HEARING_DURATION_FIELDS: { fieldName: string; label: string }[] = [
		{ fieldName: 'prepDuration', label: 'Prep' },
		{ fieldName: 'sittingDuration', label: 'Sitting' },
		{ fieldName: 'reportingDuration', label: 'Reporting' }
	];

	const existing = housingQuestions({
		side: 'existing',
		items: existingHousing ?? [],
		manageListItemId,
		isQuestionView
	});

	const proposed = housingQuestions({
		side: 'proposed',
		items: proposedHousing ?? [],
		manageListItemId,
		isQuestionView
	});

	const floorspace = floorspaceQuestions(isQuestionView);

	// Show the warning if the email hasn't been sent yet (only for non-migrated cases)
	const showNotificationReceivedDateWarningMessage =
		!answers?.publishedToLegacyGovUk && answers?.acknowledgePreNotificationEmailSent !== BOOLEAN_OPTIONS.YES;

	const legacyOptions = getAndSortLegacyUsers(userMap);

	const questions = {
		reference: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Case reference',
			question: 'not editable',
			fieldName: 'reference',
			url: '',
			validators: [],
			editable: false
		},
		historicalReference: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Historical reference',
			question: 'not editable',
			fieldName: 'historicalReference',
			url: '',
			validators: [],
			editable: false
		},
		developmentDescription: {
			type: COMPONENT_TYPES.TEXT_ENTRY,
			title: 'Development description',
			question: 'What is the description of the development?',
			fieldName: 'developmentDescription',
			url: 'development-description',
			validators: [
				new RequiredValidator('Enter a description of the development'),
				new StringValidator({
					maxLength: {
						maxLength: 1000,
						maxLengthMessage: 'Description of the development must be 1000 characters or less'
					}
				})
			]
		},
		likelyIssues: {
			type: COMPONENT_TYPES.TEXT_ENTRY,
			title: 'Likely issues',
			question: 'What are the likely issues with this application? (optional)',
			fieldName: 'likelyIssues',
			url: 'likely-issues',
			validators: [
				new StringValidator({
					maxLength: {
						maxLength: 1000,
						maxLengthMessage: 'Likely issues must be less than 1000 characters'
					}
				})
			]
		},
		applicationType: {
			type: CUSTOM_COMPONENTS.RADIO_WITH_HIDDEN_OPTIONS,
			title: 'Application type',
			question: 'Which type of application is it?',
			fieldName: 'typeId',
			url: 'application-type',
			validators: [new RequiredValidator('Select the type of application')],
			options: applicationTypesNotLBC.map((t) => ({ text: t.displayName, value: t.id })),
			hiddenOptions: lbcApplicationType.map((t) => ({ text: t.displayName, value: t.id })),
			editable: !isLbcCase
		},
		applicationSubType: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Application subtype',
			question: 'not editable',
			fieldName: 'subTypeId',
			url: '',
			validators: [],
			options: APPLICATION_SUB_TYPES.map((t) => ({ text: t.displayName, value: t.id })),
			editable: false
		},
		connectedApplication: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Connected application',
			question: 'not editable',
			fieldName: 'connectedApplication',
			url: '',
			validators: [],
			editable: false,
			formatSummaryValue: ({ formattedAnswer }: { formattedAnswer: string }) =>
				answers.connectedApplicationId && answers.connectedApplication
					? `<a class="govuk-link" href="/s62a/cases/${answers.connectedApplicationId}" target="_blank" rel="noopener noreferrer">${insertWbr(escapeHtml(answers.connectedApplication))}</a>`
					: formattedAnswer
		},
		applicationClassification: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Application classification',
			question: 'Is this a major or non-major application?',
			fieldName: 'classificationId',
			url: 'classification',
			validators: [new RequiredValidator('Select whether this is a major or non-major application')],
			options: MAJOR_OR_NON_MAJORS.map((t) => ({ text: t.displayName, value: t.id })),
			// Pre-application cases are always major
			editable: !isPreApp
		},
		applicationPhase: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Application phase',
			question: 'not editable',
			fieldName: 'applicationPhaseId',
			url: '',
			validators: [new RequiredValidator('Select whether this is a pre-application or an application')],
			options: PRE_APPLICATION_OR_APPLICATIONS.map((t) => ({ text: t.displayName, value: t.id })),
			editable: false
		},
		specialism: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Specialism',
			question: 'Which specialism is this case?',
			fieldName: 'specialismId',
			url: 'specialism',
			validators: [new RequiredValidator('Select the specialism of this case')],
			options: SPECIALISMS.map((t) => ({ text: t.displayName, value: t.id })),
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'specialism/remove'
					}
				]
			}
		},
		inspectorBand: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Inspector band',
			question: 'Which level of inspector is required? (optional)',
			fieldName: 'inspectorBandId',
			url: 'inspector-band',
			validators: [new RequiredValidator('Select the level of inspector required')],
			options: INSPECTOR_BANDS.map((t) => ({ text: t.displayName, value: t.id })),
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'inspector-band/remove'
					}
				]
			}
		},
		localPlanningAuthority: {
			type: COMPONENT_TYPES.SELECT,
			title: 'Local planning authority name',
			question: 'Which local planning authority is this application related to?',
			fieldName: 'lpaId',
			url: 'local-planning-authority',
			validators: [
				new RequiredValidator('Enter the local planning authority'),
				new SameAnswerValidator(
					['secondaryLpaId'],
					'Local planning authority cannot be the same as the secondary local planning authority'
				)
			],
			options: getLpaOptions()
		},
		hasSecondaryLpa: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Has secondary local planning authority',
			question: 'Is there a secondary local planning authority for this application?',
			fieldName: 'hasSecondaryLpa',
			url: 'has-secondary-local-planning-authority',
			validators: [new RequiredValidator('Select yes if there is a secondary local planning authority')]
		},
		secondaryLocalPlanningAuthority: {
			type: COMPONENT_TYPES.SELECT,
			title: 'Secondary local planning authority name',
			question: 'Which secondary local planning authority is this application related to?',
			fieldName: 'secondaryLpaId',
			url: 'secondary-local-planning-authority',
			validators: [
				new RequiredValidator('Enter the secondary local planning authority'),
				new SameAnswerValidator(
					['lpaId'],
					'Secondary local planning authority cannot be the same as the local planning authority'
				)
			],
			options: getLpaOptions()
		},
		siteAddress: {
			type: COMPONENT_TYPES.ADDRESS,
			title: 'Site address',
			question: 'What is the site address?',
			hint: 'Optional',
			fieldName: 'siteAddress',
			url: 'site-address',
			validators: [new AddressValidator()]
		},
		siteCoordinates: {
			type: COMPONENT_TYPES.MULTI_FIELD_INPUT,
			title: 'Site coordinates',
			question: 'What are the coordinates of the site? (optional)',
			fieldName: 'siteCoordinates',
			url: 'site-coordinates',
			inputFields: [
				{
					fieldName: 'siteEasting',
					label: 'Easting',
					formatPrefix: 'Easting: '
				},
				{
					fieldName: 'siteNorthing',
					label: 'Northing',
					formatPrefix: 'Northing: '
				}
			],
			validators: [
				new CoordinatesValidator(
					{ title: 'Northing', fieldName: 'siteNorthing' },
					{ title: 'Easting', fieldName: 'siteEasting' }
				)
			]
		},
		siteVisibility: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Site visibility',
			question: 'Is site visible from Public Land?',
			fieldName: 'siteIsVisibleFromPublicLand',
			url: 'site-visibility',
			validators: [new RequiredValidator('Select yes if the site is visible from public land')]
		},
		siteArea: {
			type: CUSTOM_COMPONENTS.CUSTOM_MULTI_FIELD_INPUT,
			title: 'Site area',
			question: 'What is the area of the site? (optional)',
			hint: 'You can enter the site area in either hectares or square metres. Use numbers, for example 10.4 or 5.',
			fieldName: 'siteArea',
			url: 'site-area',
			inputFields: [
				{
					fieldName: 'siteAreaHectares',
					type: 'single-line-input',
					label: 'Site area in hectares (optional)',
					classes: 'govuk-input--width-5',
					suffix: { text: 'ha' },
					formatPrefix: 'Hectares: '
				},
				{
					type: SEPARATOR_TYPE,
					value: 'or'
				},
				{
					fieldName: 'siteAreaSquareMetres',
					type: 'single-line-input',
					label: 'Site area in square metres (optional)',
					classes: 'govuk-input--width-5',
					suffix: { text: 'm²' },
					formatPrefix: 'Square metres: '
				}
			],
			validators: [
				new MultiFieldInputValidator({
					fields: [
						{
							fieldName: 'siteAreaHectares',
							validators: [
								new CrossQuestionValidator({
									dependencyFieldName: 'siteAreaSquareMetres',
									useBodyValues: true,
									validationFunction: (ha, sqm) => {
										if (typeof ha === 'string' && ha?.trim() && typeof sqm === 'string' && sqm?.trim()) {
											throw new Error('Enter the site area in either hectares or square metres, not both');
										}
										return true;
									}
								}),
								new NumericValidator({
									regex: /^$|^\d+(\.\d+)?$/,
									regexMessage: 'Site area in hectares must only contain numbers'
								}),
								new NumericValidator({
									regex: /^$|^(?!0+(\.0+)?$).+$/,
									regexMessage: 'Site area in hectares must be greater than 0'
								}),
								new NumericValidator({
									regex: /^$|^\d{1,12}(\.\d+)?$/,
									regexMessage: 'Site area in hectares must be 12 digits or less'
								})
							]
						},
						{
							fieldName: 'siteAreaSquareMetres',
							validators: [
								new NumericValidator({
									regex: /^$|^\d+(\.\d+)?$/,
									regexMessage: 'Site area in square metres must only contain numbers'
								}),
								new NumericValidator({
									regex: /^$|^(?!0+(\.0+)?$).+$/,
									regexMessage: 'Site area in square metres must be greater than 0'
								}),
								new NumericValidator({
									regex: /^$|^\d{1,12}(\.\d+)?$/,
									regexMessage: 'Site area in square metres must be 12 digits or less'
								})
							]
						}
					]
				})
			]
		},
		expectedSubmissionDate: {
			type: COMPONENT_TYPES.DATE,
			title: CASE_DETAILS_QUESTION_TEXT[preAppOrAppPath].expectedSubmissionDateTitle,
			question: CASE_DETAILS_QUESTION_TEXT[preAppOrAppPath].expectedSubmissionDateQuestion,
			hint: 'For example, 27 3 2007',
			fieldName: 'expectedSubmissionDate',
			url: 'expected-date-of-submission',
			validators: [new DateValidator('expected submission date')]
		},
		applicationStatus: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Status',
			question: isPreApp ? 'Which is the pre-application status?' : 'Which is the application status?',
			fieldName: 's62aStatusId',
			url: 'application-status',
			validators: [
				new RequiredValidator(isPreApp ? 'Select the pre-application status' : 'Select the application status')
			],
			options: statusOptions.map((t) => ({ text: t.displayName, value: t.id }))
		},
		stage: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Stage',
			question: 'Which is the application stage?',
			fieldName: 'stageId',
			url: 'stage',
			validators: [new RequiredValidator('Select the application stage')],
			options: S62A_STAGES.map((t) => ({ text: t.displayName, value: t.id })),
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'stage/remove' }]
			}
		},
		category: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Category',
			question: 'Which category does the application sit under?',
			fieldName: 'categoryId',
			url: 'category',
			validators: [new RequiredValidator('Select the application category')],
			options: S62A_CATEGORIES.map((t) => ({ text: t.displayName, value: t.id }))
		},
		procedure: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Procedure',
			question: 'Which application procedure applies?',
			fieldName: 'procedureId',
			url: 'procedure',
			validators: [new RequiredValidator('Select the application procedure')],
			options: s62aProcedures.map((t) => ({ text: t.displayName, value: t.id }))
		},
		lpaReference: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Local planning authority reference',
			question: 'What is the local planning authority reference for this application?',
			fieldName: 'lpaReference',
			url: 'lpa-reference',
			validators: [
				new RequiredValidator('Enter the local planning authority reference'),
				new StringValidator({
					maxLength: {
						maxLength: 250,
						maxLengthMessage: 'Local planning authority reference must be 250 characters or less'
					}
				})
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'lpa-reference/remove' }]
			}
		},
		listedBuildingReference: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Listed building reference',
			question: 'What is the listed building reference?',
			fieldName: 'listedBuildingReference',
			url: 'listed-building-reference',
			validators: [
				new RequiredValidator('Enter the listed building reference'),
				new StringValidator({
					maxLength: {
						maxLength: 250,
						maxLengthMessage: 'Listed building reference must be 250 characters or less'
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{ text: 'Remove and save', type: 'submit', formaction: 'listed-building-reference/remove' }
				]
			}
		},
		greenBelt: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Green belt',
			question: 'Is the proposed development in green belt land?',
			fieldName: 'isGreenBelt',
			url: 'green-belt',
			validators: [new RequiredValidator('Select yes if the application is in green belt land')],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'green-belt/remove' }]
			}
		},
		healthAndSafetyIssues: {
			type: COMPONENT_TYPES.TEXT_ENTRY,
			title: 'Health and safety issues',
			question: 'What are the health and safety issues for the site?',
			fieldName: 'healthAndSafetyIssue',
			url: 'health-and-safety-issues',
			validators: [
				new RequiredValidator('Enter the health and safety issues'),
				new StringValidator({
					maxLength: {
						maxLength: 2000,
						maxLengthMessage: 'Health and safety issues must be 2000 characters or less'
					}
				})
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'health-and-safety-issues/remove' }]
			}
		},
		cilLiable: {
			...CIL_DATA,
			title: 'CIL liable',
			fieldToShow: 'cilLiable'
		},
		cilAmount: {
			...CIL_DATA,
			title: 'CIL amount',
			fieldToShow: 'cilAmount'
		},
		bngExempt: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'BNG exempt',
			question: 'Is the application exempt from biodiversity net gain (BNG)?',
			fieldName: 'bngExempt',
			url: 'bng-exempt',
			validators: [new RequiredValidator('Select yes if the application is exempt from biodiversity net gain (BNG)')],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'bng-exempt/remove' }]
			}
		},
		notificationReceivedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Notification received date',
			question: 'When was the notification of intent submitted?',
			fieldName: 'notificationReceivedDate',
			url: 'notification-received',
			validators: [new DateValidator('notification received date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'notification-received/remove'
					}
				],
				...(showNotificationReceivedDateWarningMessage
					? { warningMessage: 'Adding a date will send a notification to the applicant/agent' }
					: {})
			}
		},
		applicationReceivedDate: {
			type: COMPONENT_TYPES.DATE,
			title: CASE_DETAILS_QUESTION_TEXT[preAppOrAppPath].applicationReceivedDateTitle,
			question: CASE_DETAILS_QUESTION_TEXT[preAppOrAppPath].applicationReceivedDateQuestion,
			fieldName: 'applicationReceivedDate',
			url: 'application-received',
			validators: [
				new DateValidator('application received date'),
				new CrossQuestionValidator({
					dependencyFieldName: 'hasSiteLocation',
					useBodyValuesForCurrent: true,
					validationFunction: (valueToSave, hasSiteLocation) => {
						if (!hasSiteLocation)
							throw new Error(
								`Add the site address or site coordinates before you add the ${isPreApp ? 'pre-application' : 'application'} received date`
							);

						return true;
					}
				}),
				new CrossQuestionValidator({
					dependencyFieldName: 'isApplicationFeeComplete',
					useBodyValuesForCurrent: true,
					validationFunction: (valueToSave, isApplicationFeeComplete) => {
						if (isPreApp) return true; // Pre-applications do not have fees

						if (!isApplicationFeeComplete)
							throw new Error('Add the application fee before you add the application received date');

						return true;
					}
				})
			],
			hint: CASE_DETAILS_QUESTION_TEXT[preAppOrAppPath].applicationReceivedDateHint,
			viewData: {
				warningMessage: CASE_DETAILS_QUESTION_TEXT[preAppOrAppPath].applicationReceivedDateWarning
			}
		},
		applicationAcknowledgedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Application acknowledged',
			question: 'When was the application acknowledgement letter sent to the applicant/agent?',
			fieldName: 'applicationAcknowledgedDate',
			url: 'application-acknowledged',
			validators: [new DateValidator('application acknowledged date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'application-acknowledged/remove'
					}
				]
			}
		},
		furtherInformationRequestedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Further information requested',
			question: 'When was the invalid letter sent requesting further information for application?',
			fieldName: 'furtherInformationRequestedDate',
			url: 'further-information-requested',
			validators: [
				new DateValidator('further information requested date'),
				new CrossQuestionValidator({
					dependencyFieldName: 'agreedForAdditionalInformationDate',
					useBodyValuesForCurrent: true,
					validationFunction: (infoRequestedDate, additionalInfoDate) => {
						if (
							(typeof infoRequestedDate !== 'string' && !(infoRequestedDate instanceof Date)) ||
							(typeof additionalInfoDate !== 'string' && !(additionalInfoDate instanceof Date))
						) {
							return true;
						}

						if (new Date(infoRequestedDate).getTime() >= new Date(additionalInfoDate).getTime()) {
							throw new Error(
								'Further information requested date must be before Date agreed for additional information'
							);
						}

						return true;
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'further-information-requested/remove'
					}
				]
			}
		},
		agreedForAdditionalInformationDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Date agreed for additional information',
			question: 'When is the agreed deadline for submission of additional documents?',
			fieldName: 'agreedForAdditionalInformationDate',
			url: 'date-agreed-additional-information',
			validators: [
				new DateValidator('date agreed for additional information'),
				new CrossQuestionValidator({
					dependencyFieldName: 'furtherInformationRequestedDate',
					useBodyValuesForCurrent: true,
					validationFunction: (additionalInfoDate, infoRequestedDate) => {
						if (
							(typeof infoRequestedDate !== 'string' && !(infoRequestedDate instanceof Date)) ||
							(typeof additionalInfoDate !== 'string' && !(additionalInfoDate instanceof Date))
						) {
							return true;
						}

						if (new Date(infoRequestedDate).getTime() >= new Date(additionalInfoDate).getTime()) {
							throw new Error(
								'Date agreed for additional information must be after Further information requested date'
							);
						}

						return true;
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'date-agreed-additional-information/remove'
					}
				]
			}
		},
		applicationValidDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Application valid date',
			question: 'When was the application confirmed as valid?',
			fieldName: 'applicationValidDate',
			url: 'application-valid',
			validators: [new DateValidator('application valid date')]
		},
		validLettersSentDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Valid letters sent',
			question: 'When were the valid letters sent to the local planning authority?',
			fieldName: 'validLettersSentDate',
			url: 'valid-letters-sent',
			validators: [new DateValidator('valid letters sent date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'valid-letters-sent/remove'
					}
				]
			}
		},
		lpaQuestionnaireSentDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Local planning authority questionnaire sent date',
			question: 'When was the local planning authority questionnaire sent?',
			fieldName: 'lpaQuestionnaireSentDate',
			url: 'lpa-questionnaire-sent',
			validators: [
				new DateValidator('local planning authority questionnaire sent date'),
				new CrossQuestionValidator({
					dependencyFieldName: 'lpaQuestionnaireReceivedDate',
					useBodyValuesForCurrent: true,
					validationFunction: (sentDate, receivedDate) => {
						if (
							(typeof sentDate !== 'string' && !(sentDate instanceof Date)) ||
							(typeof receivedDate !== 'string' && !(receivedDate instanceof Date))
						) {
							return true;
						}

						if (new Date(sentDate).getTime() >= new Date(receivedDate).getTime()) {
							throw new Error(
								'Local planning authority questionnaire sent date must be before local planning authority questionnaire received date'
							);
						}

						return true;
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'lpa-questionnaire-sent/remove'
					}
				]
			}
		},
		lpaQuestionnaireReceivedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Local planning authority questionnaire received date',
			question: 'When was the local planning authority questionnaire received?',
			fieldName: 'lpaQuestionnaireReceivedDate',
			url: 'lpa-questionnaire-received',
			validators: [
				new DateValidator('local planning authority questionnaire received date'),
				new CrossQuestionValidator({
					dependencyFieldName: 'lpaQuestionnaireSentDate',
					useBodyValuesForCurrent: true,
					validationFunction: (receivedDate, sentDate) => {
						if (
							(typeof sentDate !== 'string' && !(sentDate instanceof Date)) ||
							(typeof receivedDate !== 'string' && !(receivedDate instanceof Date))
						) {
							return true;
						}

						if (new Date(sentDate).getTime() >= new Date(receivedDate).getTime()) {
							throw new Error(
								'Local planning authority questionnaire received date must be after local planning authority questionnaire sent date'
							);
						}

						return true;
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'lpa-questionnaire-received/remove'
					}
				]
			}
		},
		targetPublishDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Target publish date',
			question: 'not editable',
			fieldName: 'targetPublishDate',
			url: '',
			editable: false
		},
		publishDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Publish date',
			question: 'not editable',
			fieldName: 'publishDate',
			url: '',
			editable: false
		},
		pressNoticeCost: {
			type: COMPONENT_TYPES.MULTI_FIELD_INPUT, // TODO: PEAS-390 Change from multi-field to single-line once it supports prefixes
			title: 'Press notice cost',
			question: 'What is the cost of the press notice?',
			fieldName: 'pressNoticeCost',
			url: 'cost',
			hint: 'For example, £1000.00',
			inputFields: [
				{
					fieldName: 'pressNoticeCost',
					prefix: { text: '£' },
					formatPrefix: '£'
				}
			],
			validators: [
				new RequiredValidator('Enter the cost of the press notice'),
				new StringValidator({
					regex: {
						regex: '^[0-9]+(\\.[0-9]{1,2})?$',
						regexMessage: 'Cost of press notice should include numbers only'
					}
				}),
				new StringValidator({
					regex: {
						regex: '^(?!(?:.*\\d){9,})\\d+(?:\\.\\d{1,2})?$',
						regexMessage: 'Cost of press notice must be 8 digits or less'
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'cost/remove'
					}
				]
			}
		},
		pressNoticePlaced: {
			type: COMPONENT_TYPES.TEXT_ENTRY,
			title: 'Press notice placed',
			question: 'Where has the press notice been placed?',
			fieldName: 'pressNoticePlaced',
			url: 'placed',
			validators: [
				new RequiredValidator('Enter where the press notice has been placed'),
				new StringValidator({
					maxLength: {
						maxLength: 250,
						maxLengthMessage: 'Where the press notice has been placed must be 250 characters or less'
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'placed/remove'
					}
				]
			}
		},
		pressNoticeReference: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Press notice reference',
			question: 'What is the reference of the press notice?',
			fieldName: 'pressNoticeReference',
			url: 'reference',
			validators: [
				new RequiredValidator('Enter press notice reference'),
				new StringValidator({
					maxLength: {
						maxLength: 250,
						maxLengthMessage: 'Press notice reference must be 250 characters or less'
					}
				})
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'reference/remove'
					}
				]
			}
		},
		pressNoticeDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Press notice date',
			question: 'When was the press notice published?',
			fieldName: 'pressNoticeDate',
			url: 'press-notice-date',
			validators: [new DateValidator('press notice date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'press-notice-date/remove'
					}
				]
			}
		},
		neighboursNotifiedByLpaDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Neighbours notified by local planning authority date',
			question: 'When were the neighbours notified by local planning authority?',
			fieldName: 'neighboursNotifiedByLpaDate',
			url: 'neighbours-notified',
			validators: [new DateValidator('neighbours notified by local planning authority date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'neighbours-notified/remove'
					}
				]
			}
		},
		lpaInterestedPartiesDeadlineDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Local planning authority interested parties deadline',
			question: 'When is the deadline date the council have provided to interested parties for consultations?',
			fieldName: 'lpaInterestedPartiesDeadlineDate',
			url: 'lpa-interested-parties-deadline',
			validators: [new DateValidator('local planning authority interested parties deadline')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'lpa-interested-parties-deadline/remove'
					}
				]
			}
		},
		siteNoticeByLpaDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Site notice by local planning authority date',
			question: 'When was the site notice erected by the local planning authority?',
			fieldName: 'siteNoticeByLpaDate',
			url: 'site-notice-by-lpa',
			validators: [new DateValidator('site notice by local planning authority date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'site-notice-by-lpa/remove'
					}
				]
			}
		},
		interestedPartiesPressNoticeDeadlineDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Interested parties press notice deadline',
			question: 'When is the Planning Inspectorate interested parties press notice deadline?',
			fieldName: 'interestedPartiesPressNoticeDeadlineDate',
			url: 'interested-parties-press-notice-deadline',
			validators: [new DateValidator('interested parties press notice deadline')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'interested-parties-press-notice-deadline/remove'
					}
				]
			}
		},
		mineralApplicationsDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Mineral applications',
			question: 'When was the notification of mineral application received?',
			fieldName: 'mineralApplicationsDate',
			url: 'mineral-applications',
			validators: [new DateValidator('mineral applications date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'mineral-applications/remove'
					}
				]
			}
		},
		interimFindingsDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Interim findings date',
			question: 'When was the interim findings letter sent out?',
			fieldName: 'interimFindingsDate',
			url: 'interim-findings',
			validators: [new DateValidator('interim findings date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'interim-findings/remove'
					}
				]
			}
		},
		reconsultationDetailsDate: {
			type: COMPONENT_TYPES.DATE_PERIOD,
			title: 'Reconsultation details',
			question: 'What are the updated reconsultation details?',
			fieldName: 'reconsultationDetailsDate',
			url: 'reconsultation-details',
			validators: [
				new CustomDatePeriodValidator(
					'reconsultation details',
					{ ensureFuture: false, ensurePast: false },
					{ ensureFuture: true, ensurePast: false },
					true
				)
			],
			labels: { start: 'Sent', end: 'Deadline' },
			endTime: { hour: 0, minute: 0 },
			dateFormat: 'd MMMM yyyy'
		},
		s106SubmittedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'S106 submitted date',
			question: 'When was the S106 submitted?',
			fieldName: 's106SubmittedDate',
			url: 's106-submitted',
			validators: [new DateValidator('S106 submitted date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 's106-submitted/remove'
					}
				]
			}
		},
		targetDecisionDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Target decision date',
			question: 'not editable',
			fieldName: 'targetDecisionDate',
			url: '',
			editable: false
		},
		extendedTargetDecisionDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Extended target decision date',
			question: 'When is the extended target decision date?',
			fieldName: 'extendedTargetDecisionDate',
			url: 'extended-target-decision-date',
			validators: [new DateValidator('extended target decision date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'extended-target-decision-date/remove'
					}
				]
			}
		},
		recoveredDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Recovered date',
			question: 'When was the recovered date?',
			fieldName: 'recoveredDate',
			url: 'recovered-date',
			validators: [new DateValidator('recovered date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'recovered-date/remove'
					}
				]
			}
		},
		withdrawnDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Withdrawn date',
			question: 'When was the application withdrawn?',
			fieldName: 'withdrawnDate',
			url: 'withdrawn-date',
			validators: [new DateValidator('withdrawn date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'withdrawn-date/remove'
					}
				]
			}
		},
		turnedAwayDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Turned away date',
			question: 'When was the application turned away?',
			fieldName: 'turnedAwayDate',
			url: 'turned-away-date',
			validators: [new DateValidator('turned away date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'turned-away-date/remove'
					}
				]
			}
		},
		hasPreApplicationFee: {
			type: CUSTOM_COMPONENTS.FEE_AMOUNT,
			title: 'Pre-application fee',
			question: 'Is there a pre-application fee?',
			fieldName: 'hasPreApplicationFee',
			url: 'pre-application-fee',
			feeAmountInputFieldName: 'preApplicationFee',
			feeAmountQuestion: 'For example, £1000.00',
			validators: [new FeeAmountValidator()]
		},
		chargingScheduleSentDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Charging schedule sent',
			question: 'When was the charging schedule sent to applicant?',
			fieldName: 'chargingScheduleSentDate',
			url: 'charging-schedule-sent',
			validators: [new DateValidator('charging schedule sent date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'charging-schedule-sent/remove'
					}
				]
			}
		},
		customerNumber: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Customer number',
			question: 'What is the customer number?',
			fieldName: 'customerNumber',
			url: 'customer-number',
			validators: [
				new NumericValidator({
					regex: /^$|^\d+(\.\d+)?$/,
					regexMessage: 'Customer number must only contain numbers'
				}),
				new NumericValidator({
					regex: /^$|^\d{6}$/,
					regexMessage: 'Customer number must contain 6 digits'
				})
			]
		},
		invoiceDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Invoice date',
			question: 'When was the pre-application invoice sent to the applicant?',
			fieldName: 'invoiceDate',
			url: 'invoice-date',
			validators: [new DateValidator('invoice date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'invoice-date/remove'
					}
				]
			}
		},
		preApplicationFeeReceivedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Pre-application fee received date',
			question: 'When was the pre-application fee received?',
			fieldName: 'preApplicationFeeReceivedDate',
			url: 'pre-application-fee-received-date',
			validators: [new DateValidator('pre-application fee received date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'pre-application-fee-received-date/remove'
					}
				]
			}
		},
		hasApplicationFee: {
			type: CUSTOM_COMPONENTS.FEE_AMOUNT,
			title: 'Fee amount',
			question: 'Does the application have a fee?',
			fieldName: 'hasApplicationFee',
			url: 'fee-amount',
			feeAmountInputFieldName: 'applicationFee',
			feeAmountQuestion: 'For example, £1000.00',
			validators: [new FeeAmountValidator()],
			// The LBC case has no fee: the view model always answers No, which shows as 'N/A'
			editable: !isLbcSubTypeCase
		},
		applicationFeeReceivedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Fee received date',
			question: 'When was the application fee received?',
			fieldName: 'applicationFeeReceivedDate',
			url: 'fee-received-date',
			validators: [new DateValidator('fee received date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'fee-received-date/remove'
					}
				]
			}
		},
		eligibleForFeeRefund: {
			type: CUSTOM_COMPONENTS.FEE_AMOUNT,
			title: 'Fee refund',
			question: 'Is the applicant eligible for a refund?',
			fieldName: 'eligibleForFeeRefund',
			url: 'refund-amount',
			feeAmountInputFieldName: 'applicationFeeRefundAmount',
			feeAmountQuestion: 'For example, £1000.00',
			validators: [new FeeAmountValidator()]
		},
		applicationFeeRefundDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Fee refund paid date',
			question: 'When was the refund paid?',
			fieldName: 'applicationFeeRefundDate',
			url: 'fee-refund-paid-date',
			validators: [new DateValidator('fee refund paid date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'fee-refund-paid-date/remove'
					}
				]
			}
		},
		representationsPeriod: {
			type: COMPONENT_TYPES.DATE_PERIOD,
			title: 'Representations period',
			question: 'What is the representations period?',
			fieldName: 'representationsPeriod',
			url: 'representations-period',
			validators: [
				new CustomDatePeriodValidator(
					'representations period',
					{ ensureFuture: false, ensurePast: false },
					{ ensureFuture: true, ensurePast: false },
					true
				)
			],
			labels: { start: 'Start date', end: 'End date' },
			endTime: { hour: 23, minute: 59 },
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'representations-period/remove'
					}
				]
			}
		},
		representationsPublishDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Representations publish date',
			question: 'When were or will written representations be published?',
			fieldName: 'representationsPublishDate',
			url: 'publish-date',
			validators: [
				new DateValidator('representations publish date'),
				new CrossQuestionValidator({
					dependencyFieldName: 'publishDate',
					useBodyValuesForCurrent: true,
					validationFunction: (valueToSave, publishDate) => {
						if (!publishDate) throw new Error('You must publish the case');

						return true;
					}
				})
			],
			viewData: {
				warningMessage: 'Adding a date will send notifications to interested parties',
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'publish-date/remove'
					}
				]
			}
		},
		eiaScreening: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'EIA screening',
			question: 'Has an Environmental Impact Assessment screening been undertaken by Planning Casework Unit?',
			fieldName: 'eiaScreening',
			url: 'screening',
			validators: [
				new RequiredValidator(
					'Select yes if an Environmental Impact Assessment has been undertaken by Planning Casework Unit'
				)
			],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'screening/remove'
					}
				]
			}
		},
		eiaScreeningOutcome: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'EIA screening outcome',
			question: 'What is the Environmental Impact Screening outcome?',
			fieldName: 'eiaScreeningOutcome',
			url: 'screening-outcome',
			validators: [new RequiredValidator('Select yes if an Environmental Impact Assessment is required')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'screening-outcome/remove'
					}
				]
			}
		},
		vehicleParking: {
			type: CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE,
			title: isQuestionView ? 'Check vehicle parking details' : 'Vehicle parking',
			question: 'Check vehicle parking details',
			url: 'vehicle-parking',
			fieldName: 'vehicleParking',
			// Heads the 'Remove vehicle type' page, its button and prompt
			titleSingular: 'vehicle type',
			removalSummary: (item: Record<string, unknown>) => vehicleParkingRemovalSummary(toVehicleParkingRow(item)),
			// The table only reads emptyListText from viewData
			viewData: {
				emptyListText: 'Add one or more vehicle parking details. No vehicle parking details have been added.'
			},
			showAnswersInSummary: true,
			maximumAnswers: 10,
			hideCancel: true,
			validators: [
				new ManageListItemsCompleteValidator({
					describeItem: (item) =>
						(typeof item.vehicleType === 'string' ? VEHICLE_PARKING_CATEGORY_MAP.get(item.vehicleType) : undefined) ??
						'Incomplete entry'
				})
			],
			columns: [
				{
					header: 'Type of vehicle',
					fieldName: 'vehicleType',
					format: (_rawValue: unknown, item: Record<string, unknown>) => {
						const name = vehicleTypeName(toVehicleParkingRow(item));
						return name ? `<strong>${escapeHtml(name)}</strong>` : '-';
					}
				},
				{
					header: 'Existing spaces',
					fieldName: 'existingSpaces'
				},
				{
					header: 'Proposed spaces',
					fieldName: 'proposedSpaces'
				},
				{
					header: 'Differences in spaces',
					fieldName: 'differenceInSpaces',
					sortType: 'number',
					hideInSummary: true,
					format: (_rawValue: unknown, item: Record<string, null>) => {
						const existing = toIntOrNull(item.existingSpaces);
						const proposed = toIntOrNull(item.proposedSpaces);

						if (existing === null || proposed === null) {
							return '-';
						}

						return String(proposed - existing);
					}
				}
			]
		},
		vehicleParkingType: {
			type: CUSTOM_COMPONENTS.MULTI_CONDITIONAL_RADIO,
			title: 'Type of vehicle',
			question: 'What is the type of vehicle for the proposed on-site parking spaces?',
			fieldName: 'vehicleType',
			url: 'vehicle-type',
			viewData: { continueButtonText: 'Continue' },
			boldSummaryValue: true,
			conditionalTriggerValue: 'other',
			conditionalDbFieldName: 'otherVehicleType',
			summaryLabel: 'Vehicle type',
			options: VEHICLE_PARKING_CATEGORIES.map((t) => ({
				text: t.displayName,
				value: t.id,
				...(t.id === 'other' && {
					conditional: {
						type: 'text',
						fieldName: 'otherVehicleType',
						label: 'Other vehicle type'
					}
				})
			})),
			validators: [
				new RequiredValidator('Select the type of vehicle for the proposed onsite parking spaces'),
				new UniqueMultipleListFieldValidator({
					listFieldName: 'vehicleParking',
					secondaryFieldNames: ['otherVehicleType', 'vehicleType_otherVehicleType'],
					// Names the duplicate as the user sees it, not by its id
					displayNameFor: (value, item) =>
						vehicleTypeName(toVehicleParkingRow({ ...item, vehicleType: value })) ?? value,
					buildErrorMessage: (name) =>
						`You have already added ${name}. Select a different vehicle type or change the existing entry`
				}),
				new ConditionalRequiredValidator("Enter the 'Other' type of vehicle"),
				new ConditionalLengthValidator({
					min: 1,
					max: 50,
					errorMessage: "The 'Other' vehicle type must be 50 characters or less"
				})
			]
		},
		vehicleParkingExistingSpaces: {
			type: CUSTOM_COMPONENTS.CUSTOM_NUMBER_INPUT,
			title: 'Total existing spaces',
			question: 'What is the total number of existing spaces for this vehicle type?',
			fieldName: 'existingSpaces',
			url: 'existing-spaces',
			viewData: { continueButtonText: 'Continue' },
			suffix: { text: 'spaces' },
			summaryLabel: 'Existing spaces',
			summarySuffixes: {
				['existingSpaces']: 'Existing spaces'
			},
			validators: [
				new RequiredValidator('Enter the total number of existing spaces for this vehicle type'),
				new NumericValidator({
					regex: /^(?!-\d*(?:\.\d+)?$).*/,
					regexMessage: 'The total number of existing spaces must be 0 or more'
				}),
				new NumericValidator({
					regex: /^(?!\d*\.\d+).*$/,
					regexMessage: 'The total number of existing spaces must be a whole number'
				}),
				new NumericValidator({
					regex: /^\d+$/,
					regexMessage: 'The total number of existing spaces must be a number'
				}),
				new NumericValidator({
					max: MAX_VEHICLE_PARKING_SPACES,
					maxMessage: 'The total number of existing spaces must be 99,999 spaces or less'
				})
			]
		},
		vehicleParkingProposedSpaces: {
			type: CUSTOM_COMPONENTS.CUSTOM_NUMBER_INPUT,
			title: 'Total proposed spaces',
			question: 'What is the total number of proposed spaces for this vehicle type?',
			fieldName: 'proposedSpaces',
			url: 'proposed-spaces',
			viewData: { continueButtonText: 'Continue' },
			suffix: { text: 'spaces' },
			summaryLabel: 'Proposed spaces',
			summarySuffixes: {
				['proposedSpaces']: 'Proposed spaces'
			},
			validators: [
				new RequiredValidator('Enter the total number of proposed spaces for this vehicle type'),
				new NumericValidator({
					regex: /^(?!-\d*(?:\.\d+)?$).*/,
					regexMessage: 'The total number of proposed spaces must be 0 or more'
				}),
				new NumericValidator({
					regex: /^(?!\d*\.\d+).*$/,
					regexMessage: 'The total number of proposed spaces must be a whole number'
				}),
				new NumericValidator({
					regex: /^\d+$/,
					regexMessage: 'The total number of proposed spaces must be a number'
				}),
				new NumericValidator({
					max: MAX_VEHICLE_PARKING_SPACES,
					maxMessage: 'The total number of proposed spaces must be 99,999 spaces or less'
				})
			]
		},
		environmentalStatementReceivedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Date environment statement was received',
			question: 'What date did the Planning Inspectorate receive the Environmental Statement (ES)?',
			hint: 'For example, 27 3 2007',
			fieldName: 'environmentalStatementReceivedDate',
			url: 'environmental-statement-received-date',
			validators: [new DateValidator('environmental statement received date')],
			viewData: {
				extraActionButtons: [
					{
						text: 'Remove and save',
						type: 'submit',
						formaction: 'environmental-statement-received-date/remove'
					}
				]
			}
		},
		manageCaseTeamInspectors: {
			type: CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE,
			title: isQuestionView ? 'Check appointed person/inspector details' : 'Appointed persons/inspectors',
			question: 'Check inspectors assigned to this case',
			url: 'check-case-team-inspectors',
			fieldName: 'manageCaseTeamInspectors',
			titleSingular: 'Inspector',
			showAnswersInSummary: true,
			maximumAnswers: 10,
			hideRemoveOnLastItem: true,
			emptyListText: 'Add one or more appointed person/inspector details. No details have been added.',
			emptyStateAddStyle: 'force',
			hideCancel: true,
			columns: caseTeamInspectorColumns(),
			validators: []
		},
		inspectorId: {
			type: CUSTOM_COMPONENTS.LEGACY_SELECT,
			title: 'Inspector',
			question: 'Which appointed person/inspector is assigned to this case?',
			fieldName: 'inspectorId',
			url: 'inspector',
			viewData: { continueButtonText: 'Continue' },
			validators: [
				new RequiredValidator('Select an inspector'),
				new UniqueListFieldValidator({
					listFieldName: 'manageCaseTeamInspectors',
					displayNameFor: (id) =>
						groupMembers.s62aInspectors.find((inspector) => inspector.id === id)?.displayName ?? 'this inspector',
					buildErrorMessage: (name) =>
						`${name} is already assigned to this case. Select a different appointed person/inspector`
				})
			],
			options: referenceDataToRadioOptions(
				inspectorsToOffer(groupMembers.s62aInspectors, caseTeamInspectors, manageListItemId),
				true
			),
			legacyOptions
		},
		inspectorAssignedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Date assigned',
			question: 'What date was this appointed person/inspector assigned?',
			hint: 'For example, 27 3 2007',
			fieldName: 'inspectorAssignedDate',
			url: 'inspector-assigned-date',
			viewData: { continueButtonText: 'Continue' },
			validators: [new DateValidator('inspector assigned date')]
		},
		inspectorAppointedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Date appointed',
			question: 'What date was this appointed person/inspector appointed?',
			hint: 'For example, 27 3 2007',
			fieldName: 'inspectorAppointedDate',
			url: 'inspector-appointed-date',
			viewData: { continueButtonText: 'Continue' },
			validators: [new DateValidator('inspector appointed date')]
		},
		caseOfficer: {
			type: CUSTOM_COMPONENTS.LEGACY_SELECT,
			title: 'Case officer',
			question: 'Which case officer is assigned to this case?',
			fieldName: 'caseOfficerId',
			url: 'case-officer',
			validators: [new RequiredValidator('Select a case officer')],
			options: referenceDataToRadioOptions(groupMembers.caseOfficers, true),
			legacyOptions,
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'case-officer/remove' }]
			}
		},
		assessorInspector: {
			type: CUSTOM_COMPONENTS.LEGACY_SELECT,
			title: 'Assessor inspector',
			question: 'Which assessor inspector is assigned to this case?',
			fieldName: 'assessorInspectorId',
			url: 'assessor-inspector',
			validators: [new RequiredValidator('Select an assessor inspector')],
			options: referenceDataToRadioOptions(groupMembers.s62aAssessors, true),
			legacyOptions,
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'assessor-inspector/remove' }]
			}
		},
		planningOfficer: {
			type: CUSTOM_COMPONENTS.LEGACY_SELECT,
			title: 'Planning officer',
			question: 'Which planning officer is assigned to this case?',
			fieldName: 'planningOfficerId',
			url: 'planning-officer',
			validators: [new RequiredValidator('Select a planning officer')],
			options: referenceDataToRadioOptions(groupMembers.s62aPlanningOfficers, true),
			legacyOptions,
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'planning-officer/remove' }]
			}
		},
		reader: {
			type: CUSTOM_COMPONENTS.LEGACY_SELECT,
			title: 'Reader',
			question: 'Who is the reader for this decision?',
			fieldName: 'readerId',
			url: 'reader',
			validators: [new RequiredValidator('Select a reader')],
			options: referenceDataToRadioOptions(groupMembers.s62aReaders, true),
			legacyOptions,
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'reader/remove' }]
			}
		},
		applicantType: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Applicant type',
			question: 'Is the applicant an organisation or an individual?',
			url: 'applicant-type',
			fieldName: 'applicantType',
			validators: [new RequiredValidator('Select whether the applicant is an organisation or an individual')],
			options: APPLICANT_TYPES.map((t) => ({ text: t.displayName, value: t.id }))
		},
		manageApplicantOrganisations: {
			type: CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE,
			title: isQuestionView ? 'Check applicant organisation details' : 'Applicant organisations',
			question: 'Check applicant organisation details',
			url: 'check-applicant-details',
			fieldName: 'manageApplicantOrganisations',
			titleSingular: 'Applicant organisation',
			showAnswersInSummary: true,
			maximumAnswers: 10,
			hideRemoveOnLastItem: true,
			emptyListText: 'No applicants found',
			emptyStateAddStyle: 'prominent',
			hideCancel: true,
			columns: applicantOrganisationColumns(),
			removalPrompt:
				'Removing this organisation will also remove any linked contacts. You will not be able to undo this.'
		},
		applicantOrganisationName: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Applicant organisation name',
			question: 'What is the name of the applicant organisation?',
			url: 'applicant-organisation-name',
			viewData: { continueButtonText: 'Continue' },
			fieldName: 'organisationName',
			validators: [new RequiredValidator('Enter the name of the applicant organisation')]
		},
		applicantOrganisationAddress: {
			type: COMPONENT_TYPES.ADDRESS,
			title: 'Applicant address',
			question: 'What is the address of the applicant organisation?',
			url: 'applicant-organisation-address',
			viewData: { continueButtonText: 'Continue' },
			fieldName: 'organisationAddress',
			validators: [new AddressValidator()]
		},
		manageApplicantContactDetails: {
			type: CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE,
			title: isQuestionView ? 'Check applicant contact details' : 'Applicant contacts',
			question: 'Check applicant contact details',
			url: 'check-applicant-contact-details',
			fieldName: 'manageApplicantContactDetails',
			titleSingular: 'Applicant contact',
			showAnswersInSummary: true,
			maximumAnswers: 10,
			hideRemoveOnLastItem: true,
			emptyListText: 'No applicant contacts found',
			emptyStateAddStyle: 'prominent',
			hideCancel: true,
			columns: contactColumns('applicant', applicantOrganisationOptions),
			validators: applicantContactsValidator
		},
		...multiContactQuestions({
			prefix: 'applicant',
			title: 'applicant',
			organisationOptions: applicantOrganisationOptions.length ? applicantOrganisationOptions : null,
			defaultOrganisation: preselectedApplicantOrganisationId
		}),
		hasAgent: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Agent?',
			question: 'Is the applicant using an agent?',
			fieldName: 'hasAgent',
			url: 'has-agent',
			validators: [new RequiredValidator('Select yes if the applicant is using an agent')]
		},
		agentName: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Agent organisation name',
			question: 'What is the name of the agent organisation?',
			fieldName: 'agentName',
			url: 'add-agent-details',
			hint: 'Enter the name of the organisation acting as the agent, for example a planning consultancy or architectural firm',
			validators: [
				new RequiredValidator('Enter the agent organisation name'),
				new StringValidator({
					maxLength: {
						maxLength: 250,
						maxLengthMessage: 'Agent organisation name must be 250 characters or less'
					},
					regex: {
						regex: "^[A-Za-z0-9 ',’(),&-]+$",
						regexMessage:
							'Agent organisation name must only include letters, spaces, hyphens, apostrophes, commas and numbers'
					}
				})
			]
		},
		agentAddress: {
			type: COMPONENT_TYPES.ADDRESS,
			title: 'Agent address',
			question: 'What is the address of the agent organisation?',
			fieldName: 'agentAddress',
			url: 'agent-address',
			validators: [new AddressValidator()]
		},
		manageAgentContacts: {
			type: CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE,
			title: isQuestionView ? 'Check agent contact details' : 'Agent contacts',
			question: 'Check agent contact details',
			url: 'check-agent-contact-details',
			fieldName: 'manageAgentContactDetails',
			titleSingular: 'Contact',
			showAnswersInSummary: true,
			maximumAnswers: 10,
			hideRemoveOnLastItem: true,
			emptyListText: 'No agent contacts found',
			emptyStateAddStyle: 'prominent',
			hideCancel: true,
			columns: contactColumns('agent')
		},
		...multiContactQuestions({
			prefix: 'agent',
			title: 'agent',
			organisationOptions: null
		}),
		lpaContactDetails: createLpaContactQuestion(false),
		lpaAddress: {
			type: COMPONENT_TYPES.ADDRESS,
			title: 'Local planning authority address',
			question: 'What is the address of the local planning authority?',
			fieldName: 'lpaAddress',
			url: 'lpa-address',
			validators: [new AddressValidator()],
			editable: false
		},
		secondaryLpaContactDetails: createLpaContactQuestion(true),
		secondaryLpaAddress: {
			type: COMPONENT_TYPES.ADDRESS,
			title: 'Secondary local planning authority address',
			question: 'What is the address of the Secondary local planning authority?',
			fieldName: 'secondaryLpaAddress',
			url: 'secondary-lpa-address',
			validators: [new AddressValidator()],
			editable: false
		},
		manageAdditionalContacts: {
			type: CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE,
			title: isQuestionView ? 'Check additional contact details' : 'Additional contact(s)',
			question: 'Check additional contact details',
			url: 'check-additional-contact-details',
			fieldName: 'manageAdditionalContacts',
			titleSingular: 'Additional contact',
			showAnswersInSummary: false,
			hideRemoveOnLastItem: false,
			emptyListText: 'No additional contacts found',
			emptyStateAddStyle: 'prominent',
			hideCancel: true,
			columns: additionalContactColumns((id) => CONTACT_ROLES.find((role) => role.id === id)?.displayName)
		},
		additionalContactType: {
			type: CUSTOM_COMPONENTS.CONDITIONAL_RADIO,
			title: 'Contact type',
			question: 'What is the contact type?',
			fieldName: 'additionalContactType',
			url: 'additional-contact-type',
			viewData: { continueButtonText: 'Continue' },
			conditionalTriggerValue: 'other',
			conditionalDbFieldName: 'otherContactType',
			options: [
				...CONTACT_ROLES.filter((i) => ADDITIONAL_CONTACT_ROLE_IDS.includes(i.id)).map((t) => ({
					text: t.displayName,
					value: t.id
				})),
				{
					text: 'Other',
					value: 'other',
					conditional: {
						type: 'text',
						fieldName: 'otherContactType',
						label: 'Other contact type'
					}
				}
			],
			validators: [
				new RequiredValidator('Select the contact type'),
				new ConditionalLengthValidator({
					min: 1,
					max: 30,
					errorMessage: 'Other contact type must be between 1 and 30 characters'
				})
			]
		},
		additionalContactName: {
			type: CUSTOM_COMPONENTS.CUSTOM_MULTI_FIELD_INPUT,
			title: 'Contact name',
			question: 'Who is the contact?',
			fieldName: 'additionalContactName',
			url: 'additional-contact-name',
			viewData: { continueButtonText: 'Continue' },
			inputFields: [
				{
					fieldName: 'firstName',
					label: 'First name',
					formatJoinString: ' ',
					type: 'single-line-input'
				},
				{
					fieldName: 'lastName',
					label: 'Last name',
					type: 'single-line-input'
				},
				{
					fieldName: 'organisationName',
					label: 'Organisation name (optional)',
					type: 'single-line-input'
				}
			],
			validators: [
				new MultiFieldInputValidator({
					fields: [
						{
							fieldName: 'firstName',
							validators: [
								new RequiredValidator('First name must be between 1 and 250 characters'),
								new NameValidator({
									label: 'Last name'
								})
							]
						},
						{
							fieldName: 'lastName',
							validators: [
								new RequiredValidator('Last name must be between 1 and 250 characters'),
								new NameValidator({
									label: 'Last name'
								})
							]
						},
						{
							fieldName: 'organisationName',
							validators: [
								new StringValidator({
									maxLength: {
										maxLength: 250,
										maxLengthMessage: 'Organisation name must be 250 characters or less'
									}
								})
							]
						}
					]
				})
			]
		},
		additionalContactAddress: {
			type: COMPONENT_TYPES.ADDRESS,
			title: 'Contact address details',
			question: 'Contact address details (optional)',
			fieldName: 'additionalContactAddress',
			url: 'additional-contact-address',
			viewData: { continueButtonText: 'Continue' },
			validators: [new AddressValidator()]
		},
		additionalContactDetails: {
			type: CUSTOM_COMPONENTS.CUSTOM_MULTI_FIELD_INPUT,
			title: 'Contact details',
			question: 'What are the contact details?',
			fieldName: 'additionalContactDetails',
			url: 'additional-contact-details',
			viewData: { continueButtonText: 'Continue' },
			inputFields: [
				{
					fieldName: 'emailAddress',
					label: 'Email address',
					type: 'single-line-input'
				},
				{
					fieldName: 'phoneNumber',
					label: 'Phone number (optional)',
					type: 'single-line-input'
				}
			],
			validators: [
				new MultiFieldInputValidator({
					fields: [
						{
							fieldName: 'emailAddress',
							validators: [
								new RequiredValidator('Enter email address of the contact'),
								new StringValidator({
									maxLength: {
										maxLength: 250,
										maxLengthMessage: 'Contact email must be 250 characters or less'
									}
								}),
								new EmailValidator({
									errorMessage: 'Enter an email address in the correct format, like name@example.com'
								})
							]
						},
						{
							fieldName: 'phoneNumber',
							validators: [
								new TelephoneNumberValidator({
									maxLengthParams: {
										maxLength: 15,
										maxLengthMessage: `Telephone number of the contact must be 15 characters or less`
									}
								})
							]
						}
					]
				})
			]
		},
		preApplicationAdvice: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Pre-application advice',
			question: 'Has pre-application advice been requested for this case?',
			fieldName: 'preApplicationAdviceId',
			url: 'advice',
			validators: [new RequiredValidator('Select if pre-application advice has been requested')],
			options: PRE_APPLICATION_ADVICE.map((t) => ({ text: t.displayName, value: t.id }))
		},
		preApplicationReceivedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Pre-application received date',
			question: 'When was the pre-application received?',
			hint: 'For example, 27 3 2007',
			fieldName: 'preApplicationReceivedDate',
			url: 'received-date',
			validators: [new DateValidator('pre-application received date')],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'received-date/remove' }]
			}
		},
		preApplicationAdviceIssuedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Pre-application advice issued date',
			question: 'When was the pre-application advice issued?',
			hint: 'For example, 27 3 2007',
			fieldName: 'preApplicationAdviceIssuedDate',
			url: 'advice-issued-date',
			validators: [new DateValidator('pre-application advice issued date')],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'advice-issued-date/remove' }]
			}
		},
		preApplicationReference: isPinsAdvice
			? {
					type: COMPONENT_TYPES.SELECT,
					title: 'Pre-application reference',
					question: 'What is the pre-application reference?',
					fieldName: 'preApplicationCaseId',
					url: 'reference',
					validators: [
						new NoOptionsValidator(
							(preApplicationCaseOptions ?? []).length > 0,
							'All pre-application cases are either withdrawn or already linked to an application.'
						),
						new RequiredValidator('Enter the pre-application reference')
					],
					options: [{ text: '', value: '' }, ...(preApplicationCaseOptions ?? [])],
					formatSummaryValue: ({ formattedAnswer }: { formattedAnswer: string }) =>
						answers.preApplicationCaseId && answers.preApplicationReference
							? `<a class="govuk-link" href="/s62a/cases/${answers.preApplicationCaseId}" target="_blank" rel="noopener noreferrer">${insertWbr(escapeHtml(answers.preApplicationReference))}</a>`
							: formattedAnswer,
					viewData: {
						extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'reference/remove' }]
					}
				}
			: {
					type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
					title: 'Pre-application reference',
					question: 'What is the pre-application reference?',
					fieldName: 'preApplicationReference',
					url: 'reference',
					validators: [
						new RequiredValidator('Enter the pre-application reference'),
						new StringValidator({
							maxLength: {
								maxLength: 250,
								maxLengthMessage: 'Pre-application reference must be 250 characters or less'
							}
						})
					],
					viewData: {
						extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'reference/remove' }]
					}
				},
		outcomeType: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Outcome type',
			question: 'Was the outcome of the case a decision or a recommendation?',
			fieldName: 'outcomeTypeId',
			url: 'outcome-type',
			validators: [new RequiredValidator('Select the outcome type')],
			options: OUTCOME_TYPES.map((t) => ({ text: t.displayName, value: t.id })),
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'outcome-type/remove' }]
			}
		},
		decisionOutcome: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Decision outcome',
			question: 'Which decision was made?',
			fieldName: 'decisionOutcomeId',
			url: 'decision-outcome',
			validators: [new RequiredValidator('Select the decision outcome')],
			options: DECISION_OUTCOMES.map((t) => ({ text: t.displayName, value: t.id })),
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'decision-outcome/remove' }]
			}
		},
		decisionDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Decision date',
			question: 'What date was the decision made?',
			hint: 'You must first add the decision outcome and publish the decision notice',
			fieldName: 'decisionDate',
			url: 'decision-date',
			validators: [
				new DateValidator('decision date'),
				new CrossQuestionValidator({
					dependencyFieldName: 'publishDate',
					useBodyValuesForCurrent: true,
					validationFunction: (valueToSave, publishDate) => {
						if (!publishDate) throw new Error('Publish the case before you add the decision date');

						return true;
					}
				}),
				new CrossQuestionValidator({
					dependencyFieldName: 'hasSiteLocation',
					useBodyValuesForCurrent: true,
					validationFunction: (valueToSave, hasSiteLocation) => {
						if (!hasSiteLocation)
							throw new Error('Add the site address or site coordinates before you add the decision date');

						return true;
					}
				}),
				new CrossQuestionValidator({
					dependencyFieldName: 'decisionOutcomeId',
					useBodyValuesForCurrent: true,
					validationFunction: (valueToSave, decisionOutcome) => {
						if (!decisionOutcome) throw new Error('Add the decision outcome before you add the decision date');

						return true;
					}
				})
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'decision-date/remove' }],
				warningMessage: 'Adding a date will send notifications to all parties'
			}
		},
		recoveredReportSentDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Recovered report sent date',
			question: 'What is the recovered report sent date?',
			hint: 'For example, 27 3 2007',
			fieldName: 'recoveredReportSentDate',
			url: 'recovered-report-sent-date',
			validators: [new DateValidator('recovered report sent date')],
			viewData: {
				extraActionButtons: [
					{ text: 'Remove and save', type: 'submit', formaction: 'recovered-report-sent-date/remove' }
				]
			}
		},
		noticeOfProcedureDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Notice of procedure date',
			question: 'When is the notice of procedure date?',
			hint: 'For example, 27 3 2007',
			fieldName: 'procedureNotificationDate',
			url: 'notice-of-procedure-date',
			validators: [new DateValidator('notice of procedure date')]
		},
		hearingDate: {
			// shows the hint and warning text, which the dynamic-forms DATE_TIME template doesn't
			type: CUSTOM_COMPONENTS.DATE_TIME_WITH_HINT,
			title: 'Hearing date',
			question: 'When is the hearing date?',
			hint: 'You must first add the hearing venue and the appointed inspector, and publish the case.',
			fieldName: 'hearingDate',
			url: 'hearing-date',
			timeFormat: 'h:mmaaa',
			validators: [
				new DateTimeValidator(
					'Hearing',
					'Hearing date',
					{ ensureFuture: false, ensurePast: false },
					{ emptyErrorMessage: 'Enter the hearing date' }
				),
				// The hearing notification email needs this data. Every missing item is shown,
				// each linking to the page where it's added.
				new PrerequisitesValidator([
					{
						dependencyFieldName: 'hasSiteLocation',
						isMissing: (hasSiteLocation) => !hasSiteLocation,
						message: HEARING_DATE_PREREQUISITES.siteLocation.message
					},
					{
						dependencyFieldName: 'manageCaseTeamInspectors',
						isMissing: (inspectors) => !Array.isArray(inspectors) || inspectors.length === 0,
						message: HEARING_DATE_PREREQUISITES.inspector.message
					},
					{
						dependencyFieldName: 'publishDate',
						isMissing: (publishDate) => !publishDate,
						message: HEARING_DATE_PREREQUISITES.published.message
					},
					{
						dependencyFieldName: 'venue',
						isMissing: (venue) => typeof venue !== 'string' || !venue.trim(),
						message: HEARING_DATE_PREREQUISITES.venue.message
					}
				])
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'hearing-date/remove' }],
				warningMessage: 'Adding a date will send a notification to all parties.'
			}
		},
		hearingDuration: {
			type: COMPONENT_TYPES.MULTI_FIELD_INPUT,
			title: 'Hearing duration',
			question: 'What is the hearing duration?',
			fieldName: 'hearingDuration',
			url: 'hearing-duration',
			inputFields: [
				{
					fieldName: 'prepDuration',
					label: 'Prep',
					classes: 'govuk-input--width-5',
					formatPrefix: 'Prep: ',
					formatJoinString: ' days\r\n',
					inputmode: 'numeric',
					pattern: '[0-9]*',
					suffix: { text: 'days' }
				},
				{
					fieldName: 'sittingDuration',
					label: 'Sitting',
					classes: 'govuk-input--width-5',
					formatPrefix: 'Sitting: ',
					formatJoinString: ' days\r\n',
					inputmode: 'numeric',
					pattern: '[0-9]*',
					suffix: { text: 'days' }
				},
				{
					fieldName: 'reportingDuration',
					label: 'Reporting',
					classes: 'govuk-input--width-5',
					formatPrefix: 'Reporting: ',
					formatJoinString: ' days',
					inputmode: 'numeric',
					pattern: '[0-9]*',
					suffix: { text: 'days' }
				}
			],
			validators: [
				new RequiredGroupValidator({
					fieldNames: HEARING_DURATION_FIELDS.map(({ fieldName }) => fieldName),
					errorMessage: 'Enter a prep, sitting or reporting duration'
				}),
				new MultiFieldInputValidator({
					fields: HEARING_DURATION_FIELDS.map(({ fieldName, label }) => ({
						fieldName,
						validators: [
							new NumericValidator({
								regex: /^$|^\d+(\.\d+)?$/,
								regexMessage: `${label} duration must be a number`
							}),
							new NumericValidator({
								regex: /^$|^\d{1,4}(\.\d+)?$/,
								regexMessage: `${label} duration must be 9999 days or less`
							}),
							new NumericValidator({
								regex: /^$|^\d+(\.\d{1,2})?$/,
								regexMessage: `${label} duration must have 2 decimal places or less`
							})
						]
					}))
				})
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'hearing-duration/remove' }]
			}
		},
		hearingVenue: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Hearing venue',
			question: 'What is the venue of the hearing?',
			fieldName: 'venue',
			url: 'hearing-venue',
			validators: [
				new RequiredValidator('Enter the hearing venue'),
				new StringValidator({
					maxLength: { maxLength: 250, maxLengthMessage: 'Hearing venue must be 250 characters or less' }
				})
			]
		},
		hearingNotificationDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Hearing notification date',
			question: 'When is the hearing notification date?',
			hint: 'For example, 27 3 2007',
			fieldName: 'notificationDate',
			url: 'hearing-notification-date',
			validators: [new DateValidator('hearing notification date')]
		},
		additionalMeeting: {
			type: COMPONENT_TYPES.DATE,
			title: 'Additional meetings required',
			question: 'What date was an additional meeting held?',
			hint: 'For example, 27 3 2007',
			fieldName: 'additionalMeetingDate',
			url: 'additional-meeting',
			validators: [new DateValidator('additional meeting date')],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'additional-meeting/remove' }]
			}
		},
		hearingIssuesReportPublishedDate: {
			type: COMPONENT_TYPES.DATE,
			title: 'Hearing issues report published date',
			question: 'When was the hearing issues report published?',
			hint: 'For example, 27 3 2007',
			fieldName: 'issuesReportingPublishedDate',
			url: 'hearing-issues-report-published-date',
			validators: [new DateValidator('hearing issues report published date')]
		},
		siteVisit: {
			type: CUSTOM_COMPONENTS.SITE_VISIT_DATE_TIME,
			title: 'Site visit',
			question: 'When is the site visit?',
			hint: 'For example, 27 3 2007',
			headingHint: 'You must first add the site address or site coordinates',
			warningText: 'Adding a date will send a notification to the applicant/agent',
			fieldName: 'siteVisitDate',
			url: 'site-visit',
			typeFieldName: 'siteVisitTypeId',
			// An access required site visit (ARSV) also records a start and end time
			typesWithTimes: [SITE_VISIT_TYPE_ID.ACCESS_REQUIRED],
			startTimeFieldName: 'siteVisitStartTime',
			endTimeFieldName: 'siteVisitEndTime',
			validators: [
				new SiteVisitDateTimeValidator('site visit date'),
				// The site visit notification email needs the site address. The error links to where it's added.
				new PrerequisitesValidator([
					{
						dependencyFieldName: 'hasSiteLocation',
						isMissing: (hasSiteLocation) => !hasSiteLocation,
						message: SITE_VISIT_DATE_PREREQUISITES.siteLocation.message
					}
				])
			]
		},
		siteVisitType: {
			type: COMPONENT_TYPES.RADIO,
			title: 'Site visit type',
			question: 'Which type of site visit is taking place?',
			fieldName: 'siteVisitTypeId',
			url: 'site-visit-type',
			validators: [new RequiredValidator('Select the type of site visit')],
			options: SITE_VISIT_TYPES.map((t) => ({ text: t.displayName, value: t.id }))
		},
		wasteActivitiesDescription: {
			type: COMPONENT_TYPES.TEXT_ENTRY,
			title: 'Description of the activities and processes',
			question: 'Provide a description of the activities and processes which would be carried out on the site',
			fieldName: 'wasteActivitiesDescription',
			url: 'activities',
			validators: [
				new RequiredValidator(
					'Enter description of the activities and processes which would be carried out on the site'
				),
				new StringValidator({
					maxLength: {
						maxLength: 1000,
						maxLengthMessage: 'Description of activities and processes must be 1000 characters or less'
					}
				})
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'activities/remove' }]
			}
		},
		wasteManagementDevelopment: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Waste management development',
			question: 'Is the proposal a waste management development?',
			fieldName: 'isWasteManagementDevelopment',
			url: 'waste-management-development',
			validators: [new RequiredValidator('Select yes if the proposal is a waste management development')],
			viewData: {
				extraActionButtons: [
					{ text: 'Remove and save', type: 'submit', formaction: 'waste-management-development/remove' }
				]
			}
		},
		manageWasteTypes: {
			type: CUSTOM_COMPONENTS.DEFINED_COLUMNS_TABLE,
			title: isQuestionView ? 'Check types of waste details' : 'Type of waste',
			question: 'Check types of waste details',
			url: 'check-waste-types',
			fieldName: 'manageWasteTypes',
			titleSingular: 'Waste type',
			emptyName: 'waste type',
			emptyNamePlural: 'waste types',
			showAnswersInSummary: true,
			summaryLimit: 3,
			hideCancel: true,
			validators: [
				new ManageListItemsCompleteValidator({
					describeItem: (item) => WASTE_TYPES.find((t) => t.id === item.wasteTypeId)?.displayName ?? 'Incomplete entry'
				})
			],
			columns: [
				{
					header: 'Type',
					fieldName: 'wasteTypeId'
				},
				{
					header: 'Capacity',
					fieldName: 'voidCapacityUnitId',
					sortType: 'number',
					format: (_rawValue: unknown, item: Record<string, unknown>, { formatDefault }: ColumnFormatContext) => {
						const wasteTypeId = typeof item.wasteTypeId === 'string' ? item.wasteTypeId : undefined;

						// The void capacity question is skipped for these waste types, so
						// the absence of a value is "N/A" rather than "-".
						if (wasteTypeId && WASTE_TYPES_WITHOUT_VOID_CAPACITY.includes(wasteTypeId)) {
							return 'N/A';
						}

						return formatDefault() || '-';
					}
				},
				{
					header: 'Throughput',
					fieldName: 'maxAnnualThroughputUnitId',
					sortType: 'number'
				}
			]
		},
		wasteType: {
			// TODO: Retire MultiConditionalRadioQuestion once RadioQuestion
			// supports summary labels, unit suffixes and bolding directly.
			type: CUSTOM_COMPONENTS.MULTI_CONDITIONAL_RADIO,
			title: 'Type of waste',
			question: 'Which types of waste are applicable to this development?',
			fieldName: 'wasteTypeId',
			url: 'waste-types',
			viewData: { continueButtonText: 'Continue' },
			boldSummaryValue: true,
			validators: [
				new RequiredValidator('Select type of waste'),
				new UniqueListFieldValidator({
					listFieldName: 'manageWasteTypes',
					displayNameFor: (id) => WASTE_TYPES.find((t) => t.id === id)?.displayName ?? 'this waste type',
					buildErrorMessage: (name) =>
						`You have already added ${name}. Select a different waste type or change the existing entry`
				})
			],
			options: WASTE_TYPES.map((t) => ({ text: t.displayName, value: t.id }))
		},
		voidCapacity: {
			// TODO: Retire MultiConditionalRadioQuestion once RadioQuestion
			// supports summary labels, unit suffixes and bolding directly.
			type: CUSTOM_COMPONENTS.MULTI_CONDITIONAL_RADIO,
			title: 'Total capacity of void',
			question: 'What is the total capacity of the void?',
			hint: 'This includes engineering surcharge and making no allowance for cover or restoration material in cubic metres. For solid waste use tonnes or litres for liquid waste. e.g. 100.25',
			fieldName: 'voidCapacityUnitId',
			url: 'total-void-capacity',
			viewData: { continueButtonText: 'Continue' },
			summaryLabel: 'Capacity',
			summarySuffixes: WASTE_UNIT_SUFFIXES,
			roundDecimals: true,
			options: WASTE_UNITS.map((unit) => ({
				text: unit.displayName,
				value: unit.id,
				conditional: {
					type: 'text',
					fieldName: unit.id,
					label: unit.displayName,
					inputClasses: 'govuk-input--width-10',
					inputmode: 'numeric',
					suffix: { text: WASTE_UNIT_SUFFIXES[unit.id] }
				}
			})),
			validators: [
				new RequiredValidator('Select the unit of measurement'),
				new ConditionalRequiredValidator('Enter the total capacity of the void'),
				new MultiConditionalNumericValidator({
					regexMessage: 'Total capacity of the void must be a number'
				}),
				new MultiConditionalNumericValidator({
					regex: /^\d{1,12}(\.\d+)?$/,
					regexMessage: 'Total capacity of the void must be 12 digits or less'
				})
			]
		},
		maxAnnualThroughput: {
			// TODO: Retire MultiConditionalRadioQuestion once RadioQuestion
			// supports summary labels, unit suffixes and bolding directly.
			type: CUSTOM_COMPONENTS.MULTI_CONDITIONAL_RADIO,
			title: 'Maximum annual throughput',
			question: 'What is the maximum annual operational throughput in tonnes (or litres if liquid waste)?',
			hint: 'e.g. 10.25',
			fieldName: 'maxAnnualThroughputUnitId',
			url: 'max-annual-throughput',
			viewData: { continueButtonText: 'Continue' },
			summaryLabel: 'Throughput',
			summarySuffixes: WASTE_UNIT_SUFFIXES,
			roundDecimals: true,
			options: throughputUnits.map((unit) => ({
				text: unit.displayName,
				value: unit.id,
				conditional: {
					type: 'text',
					fieldName: unit.id,
					label: unit.displayName,
					inputClasses: 'govuk-input--width-10',
					inputmode: 'numeric',
					suffix: { text: WASTE_UNIT_SUFFIXES[unit.id] }
				}
			})),
			validators: [
				new RequiredValidator('Select the unit of measurement'),
				new ConditionalRequiredValidator('Enter the maximum annual operational throughput'),
				new MultiConditionalNumericValidator({
					regexMessage: 'Maximum annual operational throughput must be a number'
				}),
				new MultiConditionalNumericValidator({
					regex: /^\d{1,12}(\.\d+)?$/,
					regexMessage: 'Maximum annual operational throughput must be less than 12 characters'
				})
			]
		},
		residentialUnitsChange: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Residential units change',
			question: 'Does the proposal include the gain, loss or change of use of residential units?',
			fieldName: 'hasResidentialUnitsChange',
			url: 'units-change',
			validators: [
				new RequiredValidator('Select yes if the proposal includes gain, loss or change of use of residential units')
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'units-change/remove' }]
			}
		},
		hasExistingHousing: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Has existing',
			question: 'Does the proposal include existing housing?',
			fieldName: 'hasExistingHousing',
			url: 'has-existing',
			validators: [new RequiredValidator('Select yes if the proposal includes existing housing')],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'has-existing/remove' }]
			}
		},
		manageExistingHousing: existing.manageHousing,
		existingOccupancyType: existing.occupancyType,
		existingUnitType: existing.unitType,
		existingBedrooms: existing.bedrooms,
		manageProposedHousing: proposed.manageHousing,
		proposedOccupancyType: proposed.occupancyType,
		proposedUnitType: proposed.unitType,
		proposedBedrooms: proposed.bedrooms,
		...(residentialTotals ? residentialTotalQuestions('existing', residentialTotals.existing) : {}),
		...(residentialTotals ? residentialTotalQuestions('proposed', residentialTotals.proposed) : {}),
		hasProposedHousing: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Has proposed',
			question: 'Does the proposal include proposed housing?',
			fieldName: 'hasProposedHousing',
			url: 'has-proposed',
			validators: [new RequiredValidator('Select yes if the proposal includes proposed housing')],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'has-proposed/remove' }]
			}
		},
		totalNetGainOrLossOfUnits: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Total net gain or loss of residential units',
			question: 'Total net gain or loss of residential units',
			fieldName: 'totalNetGainOrLossOfUnits',
			url: 'total-net-gain-or-loss',
			editable: false
		},
		// Non-residential tab
		nonResidentialFloorspaceChange: {
			type: COMPONENT_TYPES.BOOLEAN,
			title: 'Non-residential floorspace change',
			question: 'Does the proposal involve loss or gain of non-residential floorspace?',
			fieldName: 'hasNonResidentialFloorspaceChange',
			url: 'floorspace-change',
			validators: [
				new RequiredValidator('Select yes if the proposal involves loss or gain of non-residential floorspace')
			],
			viewData: {
				extraActionButtons: [{ text: 'Remove and save', type: 'submit', formaction: 'floorspace-change/remove' }]
			}
		},
		// Summed across the entries in the totals ticket. Read-only here so the
		// rows appear showing a dash, per Scenario 3.
		totalExistingInternalFloorspace: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Total existing internal floorspace',
			question: 'Existing gross internal floorspace',
			fieldName: 'totalExistingInternalFloorspace',
			url: 'total-existing-internal-floorspace',
			editable: false
		},
		totalGrossInternalFloorspaceLost: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Total gross internal floorspace lost',
			question: 'Total gross internal floorspace lost',
			fieldName: 'totalGrossInternalFloorspaceLost',
			url: 'total-gross-internal-floorspace-lost',
			editable: false
		},
		totalGrossInternalFloorspaceProposed: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Total gross internal floorspace proposed',
			question: 'Total gross internal floorspace proposed',
			fieldName: 'totalGrossInternalFloorspaceProposed',
			url: 'total-gross-internal-floorspace-proposed',
			editable: false
		},
		totalNetAdditionalGrossInternalFloorspace: {
			type: COMPONENT_TYPES.SINGLE_LINE_INPUT,
			title: 'Total net additional gross internal floorspace following development',
			question: 'Total net additional gross internal floorspace following development',
			fieldName: 'totalNetAdditionalGrossInternalFloorspace',
			url: 'total-net-additional-gross-internal-floorspace',
			editable: false
		},
		manageNonResidentialFloorspace: floorspace.manageFloorspace,
		floorspaceUseClass: floorspace.useClass,
		floorspaceSubtypeCommercial: floorspace.subtypeCommercial,
		floorspaceSubtypeLearning: floorspace.subtypeLearning,
		floorspaceSubtypeCommunity: floorspace.subtypeCommunity,
		floorspaceDetails: floorspace.floorspaceDetails,
		shopFloorspace: floorspace.shopFloorspace,
		netTradeableArea: floorspace.netTradeableArea,
		floorspaceRoomsChange: floorspace.roomsChange,
		floorspaceRooms: floorspace.rooms
	};

	const textOverrides = {
		notStartedText: '-',
		continueButtonText: 'Save',
		changeActionText: 'Change',
		answerActionText: 'Add'
	};

	const classes = {
		...questionClasses,
		...CUSTOM_COMPONENT_CLASSES
	};

	return createQuestions(questions, classes, {}, textOverrides);
}
