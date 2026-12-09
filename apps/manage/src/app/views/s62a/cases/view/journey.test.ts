import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createJourney, JOURNEY_ID } from './journey.ts';
import type { Question, JourneyResponse } from '@planning-inspectorate/dynamic-forms';
import type { Request } from 'express';
import { APPLICATION_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';

describe('s62a case details journey', () => {
	it('should error if used with the wrong router structure', () => {
		const mockQuestions = {} as Record<string, Question>;
		const mockRes = {} as unknown as JourneyResponse;
		const mockReq = {
			params: { id: 'case-123', tab: 'overview' },
			baseUrl: '/s62a/cases/wrong-path/overview'
		} as unknown as Request;

		assert.throws(() => createJourney(mockQuestions, mockRes, mockReq), {
			message: `not a valid request for the ${JOURNEY_ID} journey (invalid baseUrl)`
		});
	});

	it('should create a journey with the correct configuration', () => {
		const mockRes = {} as unknown as JourneyResponse;
		const mockReq = {
			params: { id: 'case-123', tab: 'overview' },
			baseUrl: '/s62a/cases/case-123/overview'
		} as unknown as Request;

		const mockQuestions = new Proxy(
			{},
			{
				get: (_target, prop) => ({ fieldName: prop })
			}
		) as unknown as Record<string, Question>;

		const journey = createJourney(mockQuestions, mockRes, mockReq);

		assert.strictEqual(journey.journeyId, JOURNEY_ID);
		assert.strictEqual(journey.journeyTitle, 'Case details');
		assert.strictEqual(journey.returnToListing, false);
		assert.strictEqual(journey.journeyTemplate, 'views/layouts/forms-question.njk');
		assert.strictEqual(journey.taskListTemplate, 'views/s62a/cases/view/view.njk');
		assert.strictEqual(journey.taskListUrl, '/s62a/cases/case-123/overview');

		assert.strictEqual(journey.makeBaseUrl(mockRes), '/s62a/cases/case-123/overview');
	});

	it('should create static sections with the correct order and questions', () => {
		const mockRes = {} as unknown as JourneyResponse;
		const mockReq = {
			params: { id: 'case-123', tab: 'overview' },
			baseUrl: '/s62a/cases/case-123/overview'
		} as unknown as Request;

		const mockQuestions = new Proxy(
			{},
			{
				get: (_target, prop) => ({ fieldName: prop })
			}
		) as unknown as Record<string, Question>;

		const journey = createJourney(mockQuestions, mockRes, mockReq);

		const expectedSections = [
			{
				title: '',
				segment: 'overview',
				questions: [
					'reference',
					'historicalReference',
					'developmentDescription',
					'likelyIssues',
					'applicationType',
					'applicationSubType',
					'connectedApplication',
					'applicationClassification',
					'applicationPhase',
					'specialism',
					'inspectorBand',
					'localPlanningAuthority',
					'hasSecondaryLpa',
					'secondaryLocalPlanningAuthority',
					'siteAddress',
					'siteCoordinates',
					'siteVisibility',
					'siteArea',
					'expectedSubmissionDate',
					'preApplicationAdvice'
				]
			},
			{
				title: '',
				segment: 'details',
				questions: [
					'category',
					'procedure',
					'applicationStatus',
					'stage',
					'lpaReference',
					'listedBuildingReference',
					'greenBelt',
					'healthAndSafetyIssues',
					'cilLiable',
					'cilAmount',
					'bngExempt'
				]
			},
			{
				title: '',
				segment: 'contacts',
				questions: [
					'applicantType',
					'manageApplicantOrganisations',
					'manageApplicantContactDetails',
					'hasAgent',
					'agentName',
					'agentAddress',
					'manageAgentContacts',
					'lpaContactDetails',
					'lpaAddress',
					'secondaryLpaContactDetails',
					'secondaryLpaAddress',
					'manageAdditionalContacts'
				]
			},
			{
				title: '',
				segment: 'dates',
				questions: [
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
					'reconsultationDetailsDate',
					's106SubmittedDate',
					'targetDecisionDate',
					'extendedTargetDecisionDate',
					'recoveredDate',
					'withdrawnDate',
					'turnedAwayDate'
				]
			},
			{
				title: '',
				segment: 'representations',
				questions: ['representationsPeriod', 'representationsPublishDate']
			},
			{
				title: '',
				segment: 'case-team',
				questions: ['manageCaseTeamInspectors', 'caseOfficer', 'assessorInspector', 'planningOfficer', 'reader']
			},
			{
				title: '',
				segment: 'fee',
				questions: [
					'hasPreApplicationFee',
					'chargingScheduleSentDate',
					'customerNumber',
					'invoiceDate',
					'preApplicationFeeReceivedDate',
					'hasApplicationFee',
					'applicationFeeReceivedDate',
					'eligibleForFeeRefund',
					'applicationFeeRefundDate'
				]
			},
			{
				title: '',
				segment: 'event',
				questions: [
					'noticeOfProcedureDate',
					'siteVisitType',
					'siteVisit',
					'hearingDate',
					'hearingDuration',
					'hearingVenue',
					'hearingNotificationDate',
					'additionalMeeting',
					'hearingIssuesReportPublishedDate'
				]
			},
			{
				title: '',
				segment: 'outcome',
				questions: ['outcomeType', 'decisionOutcome', 'decisionDate', 'recoveredReportSentDate']
			},
			{
				title: '',
				segment: 'eia',
				questions: ['eiaScreening', 'eiaScreeningOutcome', 'environmentalStatementReceivedDate']
			},
			{
				title: '',
				segment: 'press-notice',
				questions: ['pressNoticeCost', 'pressNoticePlaced', 'pressNoticeReference']
			},
			{
				title: '',
				segment: 'vehicle-parking',
				questions: ['vehicleParking']
			},
			{
				title: '',
				segment: 'waste',
				questions: ['wasteActivitiesDescription', 'wasteManagementDevelopment', 'manageWasteTypes']
			},
			{
				title: '',
				segment: 'pre-application',
				questions: ['preApplicationReceivedDate', 'preApplicationAdviceIssuedDate', 'preApplicationReference']
			},
			{
				title: '',
				segment: 'residential',
				questions: ['residentialUnitsChange', 'totalNetGainOrLossOfUnits']
			},
			{
				title: 'Existing residential',
				segment: 'existing',
				questions: ['hasExistingHousing', 'manageExistingHousing']
			},
			{
				title: 'Proposed residential',
				segment: 'proposed',
				questions: ['hasProposedHousing', 'manageProposedHousing']
			},
			{
				title: '',
				segment: 'non-residential',
				questions: [
					'nonResidentialFloorspaceChange',
					'totalExistingInternalFloorspace',
					'totalGrossInternalFloorspaceLost',
					'totalGrossInternalFloorspaceProposed',
					'totalNetAdditionalGrossInternalFloorspace',
					'manageNonResidentialFloorspace'
				]
			}
		];

		assert.strictEqual(
			journey.sections.length,
			expectedSections.length,
			`Journey should have exactly ${expectedSections.length} section(s)`
		);

		expectedSections.forEach((expected, index) => {
			const actualSection = journey.sections[index];

			assert.ok(actualSection, `Section '${expected.title}' should exist`);
			assert.strictEqual(actualSection.name, expected.title, `Section title mismatch at index ${index}`);
			assert.strictEqual(actualSection.segment, expected.segment, `Section '${expected.title}' segment mismatch`);

			assert.strictEqual(
				actualSection.questions.length,
				expected.questions.length,
				`Section '${expected.title}' has incorrect number of questions`
			);

			expected.questions.forEach((qKey, qIndex) => {
				const actualQuestion = actualSection.questions[qIndex];
				assert.strictEqual(
					actualQuestion.fieldName,
					qKey,
					`Section '${expected.title}' question at index ${qIndex} should be '${qKey}'`
				);
			});
		});
	});
});

describe('residential total rows', () => {
	const mockReq = {
		params: { id: 'case-123', tab: 'residential' },
		baseUrl: '/s62a/cases/case-123/residential'
	} as unknown as Request;

	/** Every question the residential sections reference, plus any derived rows. */
	const questionsWith = (...derived: string[]) =>
		new Proxy(Object.fromEntries(derived.map((name) => [name, { fieldName: name }])), {
			get: (target, prop: string) => target[prop] ?? { fieldName: prop }
		}) as unknown as Record<string, Question>;

	const sectionQuestions = (journey: ReturnType<typeof createJourney>, segment: string) => {
		const section = journey.sections.find((s) => s.segment === segment);
		if (!section) throw new Error(`section ${segment} not found`);
		return section.questions.map((question) => question.fieldName);
	};

	const response = { answers: {} } as unknown as JourneyResponse;

	it('adds no rows when the questions object has none', () => {
		const journey = createJourney(questionsWith(), response, mockReq);

		assert.deepStrictEqual(sectionQuestions(journey, 'existing'), ['hasExistingHousing', 'manageExistingHousing']);
	});

	it('appends the side total and its occupancy rows, in the order they were defined', () => {
		const journey = createJourney(
			questionsWith('totalExistingUnits', 'totalExistingUnits_market-housing', 'totalExistingUnits_starter-homes'),
			response,
			mockReq
		);

		assert.deepStrictEqual(sectionQuestions(journey, 'existing'), [
			'hasExistingHousing',
			'manageExistingHousing',
			'totalExistingUnits',
			'totalExistingUnits_market-housing',
			'totalExistingUnits_starter-homes'
		]);
	});

	it('matches rows to their own side by field name prefix', () => {
		const journey = createJourney(
			questionsWith('totalExistingUnits', 'totalProposedUnits', 'totalProposedUnits_market-housing'),
			response,
			mockReq
		);

		assert.deepStrictEqual(sectionQuestions(journey, 'existing'), [
			'hasExistingHousing',
			'manageExistingHousing',
			'totalExistingUnits'
		]);
		assert.deepStrictEqual(sectionQuestions(journey, 'proposed'), [
			'hasProposedHousing',
			'manageProposedHousing',
			'totalProposedUnits',
			'totalProposedUnits_market-housing'
		]);
	});

	it('does not hide the net row, which stays calculable when a side is No', () => {
		const journey = createJourney(questionsWith('totalExistingUnits'), response, mockReq);

		assert.ok(sectionQuestions(journey, 'residential').includes('totalNetGainOrLossOfUnits'));
	});
});

describe('site visit rows', () => {
	const mockReq = {
		params: { id: 'case-123', tab: 'event' },
		baseUrl: '/s62a/cases/case-123/event'
	} as unknown as Request;

	const getEventQuestions = () => {
		const mockQuestions = new Proxy(
			{},
			{
				get: (_target, prop) => ({ fieldName: prop })
			}
		) as unknown as Record<string, Question>;
		const journey = createJourney(mockQuestions, {} as JourneyResponse, mockReq);
		const eventSection = journey.sections.find((section) => section.segment === 'event');
		assert.ok(eventSection, 'event section should exist');
		return eventSection.questions;
	};

	const responseWith = (answers: Record<string, unknown>) => ({ answers }) as unknown as JourneyResponse;

	for (const applicationPhaseId of ['pre-application', 'application']) {
		describe(`for a ${applicationPhaseId} case`, () => {
			it('should show the site visit type row but not the site visit row when no type is saved', () => {
				const questions = getEventQuestions();
				const siteVisitType = questions.find((q) => q.fieldName === 'siteVisitType');
				const siteVisit = questions.find((q) => q.fieldName === 'siteVisit');
				const response = responseWith({ applicationPhaseId });

				assert.strictEqual(siteVisitType?.shouldDisplay(response), true);
				assert.strictEqual(siteVisit?.shouldDisplay(response), false);
			});

			it('should show the site visit row below the site visit type row once a type is saved', () => {
				const questions = getEventQuestions();
				const typeIndex = questions.findIndex((q) => q.fieldName === 'siteVisitType');
				const siteVisitIndex = questions.findIndex((q) => q.fieldName === 'siteVisit');

				for (const siteVisitTypeId of ['access-required', 'unaccompanied']) {
					const response = responseWith({ applicationPhaseId, siteVisitTypeId });
					assert.strictEqual(questions[siteVisitIndex].shouldDisplay(response), true);
				}
				assert.strictEqual(siteVisitIndex, typeIndex + 1);
			});
		});
	}
});

describe('connected application rows', () => {
	const mockReq = {
		params: { id: 'case-123', tab: 'overview' },
		baseUrl: '/s62a/cases/case-123/overview'
	} as unknown as Request;

	const getOverviewQuestions = () => {
		// Field names match the question names, so answers are keyed by question name here
		const mockQuestions = new Proxy(
			{},
			{
				get: (_target, prop) => ({ fieldName: prop })
			}
		) as unknown as Record<string, Question>;
		const journey = createJourney(mockQuestions, {} as JourneyResponse, mockReq);
		const overviewSection = journey.sections.find((section) => section.segment === 'overview');
		assert.ok(overviewSection, 'overview section should exist');
		return overviewSection.questions;
	};

	const responseWith = (answers: Record<string, unknown>) => ({ answers }) as unknown as JourneyResponse;
	const LBC_TYPE = APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT;

	it('should show the application type, sub type and connected application rows for either connected case', () => {
		const questions = getOverviewQuestions();
		const find = (fieldName: string) => questions.find((q) => q.fieldName === fieldName);

		for (const connectedApplication of ['S62A/2026/0000001/LBC', 'S62A/2026/0000001']) {
			const response = responseWith({ applicationType: LBC_TYPE, connectedApplication });
			assert.strictEqual(find('applicationType')?.shouldDisplay(response), true);
			assert.strictEqual(find('applicationSubType')?.shouldDisplay(response), true);
			assert.strictEqual(find('connectedApplication')?.shouldDisplay(response), true);
		}
	});

	it('should show the connected application row straight after the sub type', () => {
		const questions = getOverviewQuestions();
		const subTypeIndex = questions.findIndex((q) => q.fieldName === 'applicationSubType');
		assert.strictEqual(questions[subTypeIndex + 1].fieldName, 'connectedApplication');
	});

	it('should not show the sub type or connected application rows for a case that is not connected', () => {
		const questions = getOverviewQuestions();
		const response = responseWith({ applicationType: APPLICATION_TYPE_ID.PLANNING_PERMISSION });
		assert.strictEqual(questions.find((q) => q.fieldName === 'applicationSubType')?.shouldDisplay(response), false);
		assert.strictEqual(questions.find((q) => q.fieldName === 'connectedApplication')?.shouldDisplay(response), false);
	});
});
