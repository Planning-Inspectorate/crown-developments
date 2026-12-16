import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert';
import {
	applicantContactPromptMessages,
	buildGetJourneyMiddleware,
	getBannerMessages,
	residentialPromptMessage
} from './controller.ts';
import type { ManageService } from '../../../../service.js';
import type { Request, Response } from 'express';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import {
	APPLICANT_TYPE_ID,
	OCCUPANCY_TYPE_ID,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID,
	UNIT_TYPES,
	UNIT_TYPES_BY_OCCUPANCY,
	VIEW_TAB_ID,
	VIEW_TABS
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { BOOLEAN_OPTIONS, Journey, Question } from '@planning-inspectorate/dynamic-forms';
import type { ResidentialHousingItem, S62aCaseViewModel } from './view-model.ts';
import type { ResidentialAnswers } from '../util/residential-totals.ts';
import { linkablePreApplicationWhere, showPreApplicationTab } from '../util/pre-application.ts';
import { APPLICATION_SUB_TYPE_ID, ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { configureNunjucks } from '../../../../nunjucks.js';
import CustomMultiFieldInputQuestion from '@pins/crowndev-lib/forms/custom-components/custom-multi-field-input/question.js';
import { nestSharedDetails } from '@pins/crowndev-lib/testing/s62a-shared-details.ts';

type HousingInclude = {
	include: { HousingType: boolean; OccupancyType: boolean; UnitType: boolean };
	orderBy: Record<string, { order: string }>[];
};

/** Runtime shape of a question: options and nested sections aren't on the shipped Question type. */
type ViewQuestion = Question & {
	options?: { value: string; text: string }[];
	section?: { questions?: Question[] };
};

/** Finds a question by fieldName, including inside manage list sections. */
function findQuestion(journey: Journey, segment: string, fieldName: string): ViewQuestion {
	const section = journey.sections.find((s) => s.segment === segment);
	if (!section) throw new Error(`section ${segment} not found`);

	for (const question of section.questions) {
		if (question.fieldName === fieldName) {
			return question as ViewQuestion;
		}

		const nested = (question as ViewQuestion).section?.questions ?? [];
		const match = nested.find((q: Question) => q.fieldName === fieldName);

		if (match) {
			return match as ViewQuestion;
		}
	}

	throw new Error(`question ${fieldName} not found in ${segment}`);
}

export function visibleViewTabs(answers?: S62aCaseViewModel) {
	return VIEW_TABS.filter((tab) => tab.hide !== answers?.applicationPhaseId).filter(
		(tab) => tab.id !== VIEW_TAB_ID.PRE_APPLICATION || showPreApplicationTab(answers)
	);
}

describe('S62A Controller Middleware', () => {
	describe('buildGetJourneyMiddleware', () => {
		let mockService: ManageService;
		let dbFindUniqueCalls: Prisma.S62aCaseFindUniqueArgs[];

		/** Runs the middleware for the residential tab and returns the Housing include. */
		async function getHousingInclude(): Promise<HousingInclude> {
			const handler = buildGetJourneyMiddleware(mockService, false);

			const req = {
				params: { id: 'case-123', tab: 'residential' },
				baseUrl: '/s62a/cases/case-123/residential'
			} as unknown as Request;

			await handler(req, { locals: {} } as unknown as Response, () => {});

			const include = dbFindUniqueCalls[0].include as {
				SharedDetails: { include: { S62aResidential: { include: { Housing: HousingInclude } } } };
			};

			return include.SharedDetails.include.S62aResidential.include.Housing;
		}

		beforeEach(() => {
			dbFindUniqueCalls = [];
			mockService = {
				db: {
					s62aCase: {
						findUnique: async (args: Prisma.S62aCaseFindUniqueArgs) => {
							dbFindUniqueCalls.push(args);
							return nestSharedDetails({
								id: 'case-123',
								reference: 'S62A/2026/0001',
								description: 'Test',
								S62aStatus: { id: 'NEW', name: 'New' }
							});
						}
					}
				},
				audit: {
					record: async () => {},
					recordMany: async () => {},
					getAllForCase: async () => [],
					countForCase: async () => 0,
					getLastModifiedInfo: async () => ({
						updatedDate: null,
						by: null
					})
				},
				logger: {
					info: () => {},
					error: () => {},
					warn: () => {}
				},
				getEntraClient: () => null,
				entraGroupIds: { caseOfficers: 'group-1', inspectors: 'group-2' }
			} as unknown as ManageService;
			process.env.ENVIRONMENT = 'dev';
		});

		it('populates res.locals and calls next() on success', async () => {
			const handler = buildGetJourneyMiddleware(mockService, false);

			const req = {
				params: { id: 'case-123', tab: 'overview' },
				baseUrl: '/s62a/cases/case-123/overview',
				originalUrl: '/s62a/cases/case-123/overview/edit'
			} as unknown as Request;

			const res = { locals: {} } as unknown as Response;
			let nextCalled = false;

			await handler(req, res, () => {
				nextCalled = true;
			});

			assert.strictEqual(dbFindUniqueCalls.length, 1);
			assert.deepStrictEqual(dbFindUniqueCalls[0].where, { id: 'case-123' });

			assert.ok(res.locals.originalAnswers, 'originalAnswers should be populated');
			assert.ok(res.locals.journeyResponse, 'journeyResponse should be instantiated');
			assert.ok(res.locals.journey, 'journey should be created');
			assert.strictEqual(res.locals.backLinkUrl, '/s62a/cases/case-123/overview');

			assert.strictEqual(nextCalled, true, 'next() should be called on success');
		});

		it('should include the occupancy and unit type lookups the card title needs', async () => {
			const housing = await getHousingInclude();

			assert.ok(housing.include.OccupancyType, 'occupancy lookup needed for the card title');
			assert.ok(housing.include.UnitType, 'unit type lookup needed for the card title');
			assert.deepStrictEqual(housing.orderBy, [{ OccupancyType: { order: 'asc' } }, { UnitType: { order: 'asc' } }]);
		});

		describe('applicant contact organisation pre-selection', () => {
			const orgA = { id: 'org-a', name: 'Bob and Co LLC' };
			const orgB = { id: 'org-b', name: 'Lilac Group' };

			/** Runs the question middleware on a new applicant contact, returning the organisation radio's checked values. */
			async function checkedOrganisations(query: Record<string, unknown> | undefined): Promise<string[]> {
				mockService.db.s62aCase.findUnique = (async () =>
					nestSharedDetails({
						id: 'case-123',
						reference: 'S62A/2026/0001',
						applicantTypeId: APPLICANT_TYPE_ID.ORGANISATION,
						S62aToApplicants: [orgA, orgB].map((org) => ({
							id: `rel-${org.id}`,
							roleId: ORGANISATION_ROLES_ID.APPLICANT,
							Organisation: { id: org.id, name: org.name, addressId: null, Address: null, OrganisationToContact: [] }
						}))
					})) as unknown as ManageService['db']['s62aCase']['findUnique'];

				const handler = buildGetJourneyMiddleware(mockService, true);
				const req = {
					params: {
						id: 'case-123',
						tab: VIEW_TAB_ID.CONTACTS,
						section: 'contacts',
						question: 'check-applicant-contact-details',
						manageListAction: 'add',
						manageListItemId: 'new-contact',
						manageListQuestion: 'applicant-contact'
					},
					query,
					baseUrl: '/s62a/cases/case-123/contacts'
				} as unknown as Request;
				const res = { locals: {} } as unknown as Response;

				await handler(req, res, () => {});

				const question = findQuestion(res.locals.journey as Journey, 'contacts', 'applicantContactDetails');
				assert.ok(question instanceof CustomMultiFieldInputQuestion);
				const fields = question.answerForViewModel({}) as {
					fieldName: string;
					options?: { value: string; checked: boolean }[];
				}[];
				const organisationField = fields.find((field) => field.fieldName === 'applicantContactOrganisation');
				assert.ok(organisationField?.options, 'expected an organisation radio');

				return organisationField.options.filter((option) => option.checked).map((option) => option.value);
			}

			it('pre-selects the organisation named in the query', async () => {
				assert.deepStrictEqual(await checkedOrganisations({ organisation: orgB.id }), [orgB.id]);
			});

			it('pre-selects nothing without the query', async () => {
				assert.deepStrictEqual(await checkedOrganisations({}), []);
				assert.deepStrictEqual(await checkedOrganisations(undefined), []);
			});

			it('pre-selects nothing for an organisation not on the case', async () => {
				assert.deepStrictEqual(await checkedOrganisations({ organisation: 'org-elsewhere' }), []);
			});

			it('ignores a repeated query parameter rather than erroring', async () => {
				assert.deepStrictEqual(await checkedOrganisations({ organisation: [orgA.id, orgB.id] }), []);
			});
		});

		describe('appointed person/inspector options', () => {
			const inspectors = [
				{ id: 'tom', displayName: 'Tom Reeves' },
				{ id: 'lisa', displayName: 'Lisa Knowles' },
				{ id: 'sam', displayName: 'Sam Patel' }
			];

			/** Runs the middleware on a case team page, returning the inspector options offered */
			async function inspectorOptions(
				params: Record<string, string>,
				sessionAnswers: Record<string, unknown> = {}
			): Promise<string[]> {
				mockService.getEntraClient = (() => ({
					listAllGroupMembers: async (groupId: string) => (groupId === 's62a-inspectors-group' ? inspectors : [])
				})) as unknown as ManageService['getEntraClient'];
				mockService.entraGroupIds = {
					...mockService.entraGroupIds,
					s62aInspectors: 's62a-inspectors-group'
				} as ManageService['entraGroupIds'];

				const handler = buildGetJourneyMiddleware(mockService, true);
				const req = {
					params: {
						id: 'case-123',
						tab: 'case-team',
						section: 'case-team',
						question: 'check-case-team-inspectors',
						...params
					},
					baseUrl: '/s62a/cases/case-123/case-team',
					session: {}
				} as unknown as Request;
				const res = { locals: { journeyResponse: { answers: sessionAnswers } } } as unknown as Response;

				await handler(req, res, () => {});

				const question = findQuestion(res.locals.journey as Journey, 'case-team', 'inspectorId');
				return (question.options ?? []).map((option) => option.value).filter(Boolean);
			}

			const caseTeam = {
				manageCaseTeamInspectors: [
					{ id: 'entry-1', inspectorId: 'tom' },
					{ id: 'entry-2', inspectorId: 'lisa' }
				]
			};

			it('does not offer inspectors already on the case when adding one', async () => {
				const params = { manageListAction: 'add', manageListItemId: 'new-entry', manageListQuestion: 'inspector' };

				assert.deepStrictEqual(await inspectorOptions(params, caseTeam), ['sam']);
			});

			it("still offers the entry's own inspector when changing it", async () => {
				const params = { manageListAction: 'edit', manageListItemId: 'entry-1', manageListQuestion: 'inspector' };

				assert.deepStrictEqual(await inspectorOptions(params, caseTeam), ['tom', 'sam']);
			});

			it('offers every inspector on the check page, which names them all', async () => {
				assert.deepStrictEqual(await inspectorOptions({}, caseTeam), ['tom', 'lisa', 'sam']);
			});
		});

		it('passes session housing to getQuestions for the existing side too', async () => {
			const handler = buildGetJourneyMiddleware(mockService, true);

			const itemId = 'housing-existing-1';

			const req = {
				params: {
					id: 'case-123',
					tab: 'residential',
					section: 'existing',
					question: 'unit-type',
					manageListAction: 'add',
					manageListItemId: itemId
				},
				baseUrl: '/s62a/cases/case-123/residential'
			} as unknown as Request;

			const res = {
				locals: {
					journeyResponse: {
						answers: {
							manageExistingHousing: [{ id: itemId, occupancyTypeId: OCCUPANCY_TYPE_ID.SELF_BUILD_AND_CUSTOM_BUILD }]
						}
					}
				}
			} as unknown as Response;

			await handler(req, res, () => {});

			const question = findQuestion(res.locals.journey as Journey, 'existing', 'unitTypeId');
			const values = question.options?.map((option) => option.value) ?? [];

			assert.deepStrictEqual(values, UNIT_TYPES_BY_OCCUPANCY[OCCUPANCY_TYPE_ID.SELF_BUILD_AND_CUSTOM_BUILD]);
		});

		it('does not narrow the other side when only one side has a session entry', async () => {
			const handler = buildGetJourneyMiddleware(mockService, true);

			const req = {
				params: {
					id: 'case-123',
					tab: 'residential',
					section: 'proposed',
					question: 'unit-type',
					manageListAction: 'add',
					manageListItemId: 'housing-1'
				},
				baseUrl: '/s62a/cases/case-123/residential'
			} as unknown as Request;

			const res = {
				locals: {
					journeyResponse: {
						answers: {
							manageProposedHousing: [{ id: 'housing-1', occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES }]
						}
					}
				}
			} as unknown as Response;

			await handler(req, res, () => {});

			const existing = findQuestion(res.locals.journey as Journey, 'existing', 'unitTypeId');

			assert.strictEqual(existing.options?.length, UNIT_TYPES.length);
		});

		describe('residential totals', () => {
			/** Builds a residential tab request with the given session answers. */
			const residentialRequest = (answers: Record<string, unknown>) => ({
				req: {
					params: { id: 'case-123', tab: 'residential' },
					baseUrl: '/s62a/cases/case-123/residential'
				} as unknown as Request,
				res: { locals: { journeyResponse: { answers } } } as unknown as Response
			});

			/** The field names of every question in a section, in render order. */
			const sectionFieldNames = (journey: Journey, segment: string) => {
				const section = journey.sections.find((s) => s.segment === segment);
				if (!section) throw new Error(`section ${segment} not found`);
				return section.questions.map((question: Question) => question.fieldName);
			};

			const housingEntry = (overrides: Record<string, unknown> = {}) => ({
				id: 'housing-1',
				occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING,
				unitTypeId: UNIT_TYPES[0].id,
				bedroomsUnknown: '',
				bedroomsOne: '4',
				bedroomsTwo: '',
				bedroomsThree: '',
				bedroomsFourPlus: '',
				...overrides
			});

			/** Runs the middleware and hands back the populated locals. */
			const render = async (answers: Record<string, unknown>) => {
				const handler = buildGetJourneyMiddleware(mockService, false);
				const { req, res } = residentialRequest(answers);

				await handler(req, res, () => {});

				return {
					journey: res.locals.journey as Journey,
					answers: res.locals.journeyResponse.answers as unknown as Record<string, string>
				};
			};

			describe('rows', () => {
				it('builds no total rows for a side with no entries', async () => {
					const { journey } = await render({ hasResidentialUnitsChange: 'yes' });

					assert.deepStrictEqual(sectionFieldNames(journey, 'existing'), [
						'hasExistingHousing',
						'manageExistingHousing'
					]);
				});

				it('builds the side total and one row per occupancy present', async () => {
					const { journey } = await render({
						hasResidentialUnitsChange: 'yes',
						hasExistingHousing: 'yes',
						manageExistingHousing: [
							housingEntry(),
							housingEntry({ id: 'housing-2', occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES, bedroomsOne: '2' })
						]
					});

					assert.deepStrictEqual(sectionFieldNames(journey, 'existing'), [
						'hasExistingHousing',
						'manageExistingHousing',
						'totalExistingUnits',
						`totalExistingUnits_${OCCUPANCY_TYPE_ID.MARKET_HOUSING}`,
						`totalExistingUnits_${OCCUPANCY_TYPE_ID.STARTER_HOMES}`
					]);
				});

				it('keeps each side to its own rows', async () => {
					const { journey } = await render({
						hasResidentialUnitsChange: 'yes',
						hasExistingHousing: 'yes',
						manageExistingHousing: [housingEntry()]
					});

					const proposed = sectionFieldNames(journey, 'proposed');

					assert.ok(!proposed.some((name: string) => name.startsWith('totalProposedUnits')));
					assert.ok(!proposed.some((name: string) => name.startsWith('totalExistingUnits')));
				});

				it('builds rows on both sides when both have entries', async () => {
					const { journey } = await render({
						hasResidentialUnitsChange: 'yes',
						hasExistingHousing: 'yes',
						manageExistingHousing: [housingEntry()],
						hasProposedHousing: 'yes',
						manageProposedHousing: [housingEntry({ id: 'housing-2', bedroomsOne: '10' })]
					});

					assert.ok(sectionFieldNames(journey, 'existing').includes('totalExistingUnits'));
					assert.ok(sectionFieldNames(journey, 'proposed').includes('totalProposedUnits'));
				});
			});

			describe('merged figures', () => {
				it('merges the calculated figures onto the answers, so the rows resolve them', async () => {
					const { answers } = await render({
						hasResidentialUnitsChange: 'yes',
						hasExistingHousing: 'yes',
						manageExistingHousing: [housingEntry()],
						hasProposedHousing: 'no'
					});

					assert.strictEqual(answers.totalExistingUnits, '4');
					assert.strictEqual(answers[`totalExistingUnits_${OCCUPANCY_TYPE_ID.MARKET_HOUSING}`], '4');
					assert.strictEqual(answers.totalProposedUnits, '0');
					assert.strictEqual(answers.totalNetGainOrLossOfUnits, '-4');
				});

				it('counts a session entry that has not been saved yet', async () => {
					const { answers } = await render({
						hasResidentialUnitsChange: 'yes',
						hasExistingHousing: 'yes',
						manageExistingHousing: [housingEntry({ bedroomsOne: '9' })]
					});

					assert.strictEqual(answers.totalExistingUnits, '9');
				});

				it('leaves the net unset while one side is outstanding', async () => {
					const { answers } = await render({
						hasResidentialUnitsChange: 'yes',
						hasExistingHousing: 'yes',
						manageExistingHousing: [housingEntry()]
					});

					assert.strictEqual(answers.totalNetGainOrLossOfUnits, undefined);
				});

				it('merges no figures when the main gate is not Yes', async () => {
					const { answers } = await render({
						hasResidentialUnitsChange: 'no',
						hasExistingHousing: 'yes',
						manageExistingHousing: [housingEntry()]
					});

					assert.strictEqual(answers.totalExistingUnits, undefined);
					assert.strictEqual(answers.totalNetGainOrLossOfUnits, undefined);
				});
			});
		});

		describe('non-residential totals', () => {
			/** Runs the middleware for the non-residential tab and returns the merged answers. */
			const render = async (answers: Record<string, unknown>) => {
				const handler = buildGetJourneyMiddleware(mockService, false);

				const req = {
					params: { id: 'case-123', tab: 'non-residential' },
					baseUrl: '/s62a/cases/case-123/non-residential'
				} as unknown as Request;

				const res = { locals: { journeyResponse: { answers } } } as unknown as Response;

				await handler(req, res, () => {});

				return res.locals.journeyResponse.answers as unknown as Record<string, string>;
			};

			/** A standard floorspace entry. The set prefix is spelt out, so a change
			 * to the flattening convention shows up here rather than moving with it. */
			const floorspaceEntry = (figures: Record<string, string>, id = 'entry-1') => ({
				id,
				useClassId: 'b2-general-industrial',
				...Object.fromEntries(Object.entries(figures).map(([field, value]) => [`standard_${field}`, value]))
			});

			it('merges the calculated totals onto the answers, so the rows resolve them', async () => {
				const answers = await render({
					hasNonResidentialFloorspaceChange: 'yes',
					manageNonResidentialFloorspace: [
						floorspaceEntry({ existingGross: '100', grossLost: '20', grossProposed: '250', netAdditionalGross: '130' })
					]
				});

				assert.strictEqual(answers.totalExistingInternalFloorspace, '100 m²');
				assert.strictEqual(answers.totalGrossInternalFloorspaceLost, '20 m²');
				assert.strictEqual(answers.totalGrossInternalFloorspaceProposed, '250 m²');
				assert.strictEqual(answers.totalNetAdditionalGrossInternalFloorspace, '130 m²');
			});

			it('sums across several entries', async () => {
				const answers = await render({
					hasNonResidentialFloorspaceChange: 'yes',
					manageNonResidentialFloorspace: [
						floorspaceEntry({ existingGross: '100' }),
						floorspaceEntry({ existingGross: '234' }, 'entry-2')
					]
				});

				assert.strictEqual(answers.totalExistingInternalFloorspace, '334 m²');
			});

			it('counts a session entry that has not been saved yet', async () => {
				const answers = await render({
					hasNonResidentialFloorspaceChange: 'yes',
					manageNonResidentialFloorspace: [floorspaceEntry({ existingGross: '75' })]
				});

				assert.strictEqual(answers.totalExistingInternalFloorspace, '75 m²');
			});

			it('leaves the totals unset when no entries exist, so the rows show a dash', async () => {
				const answers = await render({
					hasNonResidentialFloorspaceChange: 'yes',
					manageNonResidentialFloorspace: []
				});

				assert.strictEqual(answers.totalExistingInternalFloorspace, undefined);
				assert.strictEqual(answers.totalNetAdditionalGrossInternalFloorspace, undefined);
			});

			it('merges no figures when the gate is not Yes', async () => {
				const answers = await render({
					hasNonResidentialFloorspaceChange: 'no',
					manageNonResidentialFloorspace: [floorspaceEntry({ existingGross: '100' })]
				});

				assert.strictEqual(answers.totalExistingInternalFloorspace, undefined);
			});

			it('does not merge the residential totals onto a non-residential case', async () => {
				const answers = await render({
					hasNonResidentialFloorspaceChange: 'yes',
					manageNonResidentialFloorspace: [floorspaceEntry({ existingGross: '100' })]
				});

				assert.strictEqual(answers.totalExistingUnits, undefined);
				assert.strictEqual(answers.totalNetGainOrLossOfUnits, undefined);
			});
		});

		it('includes the linked pre-application case the reference row needs', async () => {
			const req = {
				params: { id: 'case-123', tab: 'pre-application' },
				baseUrl: '/s62a/cases/case-123/pre-application'
			} as unknown as Request;

			await buildGetJourneyMiddleware(mockService, false)(req, { locals: {} } as unknown as Response, () => {});

			const include = dbFindUniqueCalls[0].include as { SharedDetails: { include: { PreApplicationCase?: unknown } } };
			assert.deepStrictEqual(include.SharedDetails.include.PreApplicationCase, {
				select: { id: true, reference: true }
			});
		});

		describe('pre-application reference options', () => {
			/** The shared mock service, with this case's fields and a pre-application query. */
			const serviceWith = (caseFields: Record<string, unknown>) => {
				const findMany = mock.fn(async (_args: Prisma.S62aCaseFindManyArgs) => [
					{ id: 'pre-1', reference: 'S62A/2026/0000001/PRE' }
				]);

				const service = {
					...mockService,
					db: {
						s62aCase: {
							findUnique: async () =>
								nestSharedDetails({
									id: 'case-123',
									reference: 'S62A/2026/0001',
									description: 'Test',
									S62aStatus: { id: 'NEW', name: 'New' },
									...caseFields
								}),
							findMany
						}
					}
				} as unknown as ManageService;

				return { service, findMany };
			};

			const render = async (service: ManageService) => {
				const req = {
					params: { id: 'case-123', tab: 'pre-application' },
					baseUrl: '/s62a/cases/case-123/pre-application'
				} as unknown as Request;
				const res = { locals: {} } as unknown as Response;

				await buildGetJourneyMiddleware(service, true)(req, res, () => {});

				return res.locals.journey as Journey;
			};

			const application = (preApplicationAdviceId: string) => ({
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
				preApplicationAdviceId
			});

			it('loads them for PINS advice, keeping this case’s own link selectable', async () => {
				const { service, findMany } = serviceWith(application(PRE_APPLICATION_ADVICE_ID.PINS));

				await render(service);

				assert.strictEqual(findMany.mock.callCount(), 1);
				assert.deepStrictEqual(findMany.mock.calls[0].arguments[0].where, linkablePreApplicationWhere('case-123'));
			});

			it('passes them to the select', async () => {
				const { service } = serviceWith(application(PRE_APPLICATION_ADVICE_ID.PINS));

				const journey = await render(service);
				const question = findQuestion(journey, 'pre-application', 'preApplicationCaseId');

				assert.deepStrictEqual(
					question.options?.map((option) => option.value),
					['', 'pre-1']
				);
			});

			it('does not query for council advice', async () => {
				const { service, findMany } = serviceWith(application(PRE_APPLICATION_ADVICE_ID.COUNCIL));

				await render(service);

				assert.strictEqual(findMany.mock.callCount(), 0);
			});

			it('does not query when no advice was requested', async () => {
				const { service, findMany } = serviceWith(application(PRE_APPLICATION_ADVICE_ID.NO));

				await render(service);

				assert.strictEqual(findMany.mock.callCount(), 0);
			});

			it('does not query on a pre-application case', async () => {
				const { service, findMany } = serviceWith({
					applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS
				});

				await render(service);

				assert.strictEqual(findMany.mock.callCount(), 0);
			});
		});
	});

	describe('applicantContactPromptMessages', () => {
		const id = 'a4f3e2d1-0000-4000-8000-000000000000';
		const newItemId = () => 'new-item';
		const addUrl = `/s62a/cases/${id}/contacts/contacts/check-applicant-contact-details/add/new-item/applicant-contact`;

		const organisations = [
			{ id: 'org-a', organisationName: 'Bob and Co LLC' },
			{ id: 'org-b', organisationName: 'Lilac Group' }
		];

		/** Prompts for an organisation applicant without an agent, with the given overrides. */
		const promptsFor = (overrides: Parameters<typeof applicantContactPromptMessages>[0] = {}) =>
			applicantContactPromptMessages(
				{
					applicantType: APPLICANT_TYPE_ID.ORGANISATION,
					hasAgent: BOOLEAN_OPTIONS.NO,
					manageApplicantOrganisations: organisations,
					manageApplicantContactDetails: [],
					...overrides
				},
				id,
				newItemId
			);

		it('prompts for each organisation without a contact, linking to a new contact with it pre-selected', () => {
			assert.deepStrictEqual(promptsFor(), [
				`<a class="govuk-link" href="${addUrl}?organisation=org-a">Add a contact for Bob and Co LLC</a>`,
				`<a class="govuk-link" href="${addUrl}?organisation=org-b">Add a contact for Lilac Group</a>`
			]);
		});

		it('only prompts for the organisations still missing a contact', () => {
			const prompts = promptsFor({
				manageApplicantContactDetails: [{ id: 'contact-1', applicantContactOrganisation: 'org-a' }]
			});

			assert.deepStrictEqual(prompts, [
				`<a class="govuk-link" href="${addUrl}?organisation=org-b">Add a contact for Lilac Group</a>`
			]);
		});

		it('returns no prompts once every organisation has a contact', () => {
			const prompts = promptsFor({
				manageApplicantContactDetails: [
					{ id: 'contact-1', applicantContactOrganisation: 'org-a' },
					{ id: 'contact-2', applicantContactOrganisation: 'org-b' }
				]
			});

			assert.deepStrictEqual(prompts, []);
		});

		it('returns no prompts when the applicant is an individual', () => {
			assert.deepStrictEqual(promptsFor({ applicantType: APPLICANT_TYPE_ID.INDIVIDUAL }), []);
		});

		it('returns no prompts when the applicant has an agent, as in Create a case', () => {
			assert.deepStrictEqual(promptsFor({ hasAgent: BOOLEAN_OPTIONS.YES }), []);
		});

		it('returns no prompts when there are no organisations', () => {
			assert.deepStrictEqual(promptsFor({ manageApplicantOrganisations: undefined }), []);
		});

		it('skips an organisation without an id, as it cannot be linked to', () => {
			assert.deepStrictEqual(promptsFor({ manageApplicantOrganisations: [{ organisationName: 'Unsaved Ltd' }] }), []);
		});

		it('escapes the organisation name', () => {
			const [prompt] = promptsFor({
				manageApplicantOrganisations: [{ id: 'org-a', organisationName: '<script>alert("x")</script> & Sons' }]
			});

			assert.ok(prompt.includes('Add a contact for &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; Sons'));
			assert.ok(!prompt.includes('<script>'));
		});

		it('uses a new item id for each link by default', () => {
			const prompts = applicantContactPromptMessages(
				{ applicantType: APPLICANT_TYPE_ID.ORGANISATION, manageApplicantOrganisations: organisations },
				id
			);
			const itemIds = prompts.map((prompt) => /\/add\/([^/]+)\/applicant-contact/.exec(prompt)?.[1]);

			assert.strictEqual(itemIds.length, 2);
			assert.ok(itemIds.every(Boolean));
			assert.notStrictEqual(itemIds[0], itemIds[1]);
		});
	});

	describe('residentialPromptMessage', () => {
		const id = 'a4f3e2d1-0000-4000-8000-000000000000';
		const residentialUrl = `/s62a/cases/${id}/residential`;

		/** A saved housing entry with four units on it. */
		const housingEntry = (overrides: Partial<ResidentialHousingItem> = {}): ResidentialHousingItem => ({
			id: 'housing-1',
			occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING,
			unitTypeId: UNIT_TYPES[0].id,
			bedroomsUnknown: '',
			bedroomsOne: '4',
			bedroomsTwo: '',
			bedroomsThree: '',
			bedroomsFourPlus: '',
			...overrides
		});

		/** The prompt for a set of answers, with the main gate open. */
		const promptFor = (overrides: Partial<ResidentialAnswers> = {}) =>
			residentialPromptMessage({ hasResidentialUnitsChange: BOOLEAN_OPTIONS.YES, ...overrides }, id);

		/** The prompt, failing the test if there wasn't one. */
		const requirePrompt = (overrides: Partial<ResidentialAnswers> = {}) => {
			const prompt = promptFor(overrides);
			assert.ok(prompt, 'expected a prompt');
			return prompt;
		};

		describe('when there is nothing to prompt for', () => {
			it('returns null before the user has started', () => {
				assert.strictEqual(promptFor(), null);
			});

			it('returns null when both sides are known', () => {
				assert.strictEqual(
					promptFor({ hasExistingHousing: BOOLEAN_OPTIONS.NO, hasProposedHousing: BOOLEAN_OPTIONS.NO }),
					null
				);
			});

			it('returns null when both sides have entries', () => {
				assert.strictEqual(
					promptFor({
						hasExistingHousing: BOOLEAN_OPTIONS.YES,
						manageExistingHousing: [housingEntry()],
						hasProposedHousing: BOOLEAN_OPTIONS.YES,
						manageProposedHousing: [housingEntry({ id: 'housing-2' })]
					}),
					null
				);
			});
		});

		describe('which side it prompts for', () => {
			it('prompts for proposed when existing is answered No', () => {
				assert.match(promptFor({ hasExistingHousing: BOOLEAN_OPTIONS.NO }) ?? '', /Add proposed housing/);
			});

			it('prompts for proposed when existing has entries', () => {
				const prompt = requirePrompt({
					hasExistingHousing: BOOLEAN_OPTIONS.YES,
					manageExistingHousing: [housingEntry()]
				});
				assert.match(prompt, /Add proposed housing/);
			});

			it('prompts for existing when proposed is the known side', () => {
				const prompt = requirePrompt({ hasProposedHousing: BOOLEAN_OPTIONS.NO });
				assert.match(prompt, /Add existing housing/);
				assert.ok(prompt.includes(`${residentialUrl}/existing/`));
			});
		});

		describe('where it links to', () => {
			it('links to the gating question when the outstanding side has not been asked', () => {
				const prompt = requirePrompt({ hasExistingHousing: BOOLEAN_OPTIONS.NO });
				assert.ok(prompt.includes(`href="${residentialUrl}/proposed/has-proposed"`));
			});

			it('skips the gating question and links to the add-to-list once the gate is Yes', () => {
				const prompt = requirePrompt({
					hasExistingHousing: BOOLEAN_OPTIONS.NO,
					hasProposedHousing: BOOLEAN_OPTIONS.YES,
					manageProposedHousing: []
				});
				assert.ok(prompt.includes(`href="${residentialUrl}/proposed/housing"`));
			});

			it('names the gating question after the side it belongs to', () => {
				const prompt = requirePrompt({ hasProposedHousing: BOOLEAN_OPTIONS.NO });
				assert.ok(prompt.includes(`href="${residentialUrl}/existing/has-existing"`));
			});
		});

		describe('the message itself', () => {
			it('is a govuk link', () => {
				const prompt = requirePrompt({ hasExistingHousing: BOOLEAN_OPTIONS.NO });
				assert.ok(prompt.includes('class="govuk-link"'));
			});

			it('says what answering will produce', () => {
				const prompt = requirePrompt({ hasExistingHousing: BOOLEAN_OPTIONS.NO });
				assert.ok(prompt.endsWith('to calculate Total net gain or loss of residential units'));
			});

			it('carries the case id, so the link is scoped to this case', () => {
				const prompt = requirePrompt({ hasExistingHousing: BOOLEAN_OPTIONS.NO });
				assert.ok(prompt.includes(`/s62a/cases/${id}/`));
			});
		});
	});

	describe('visibleViewTabs', () => {
		const tabIds = (answers: Partial<S62aCaseViewModel>) =>
			visibleViewTabs(answers as S62aCaseViewModel).map((tab) => tab.id);

		it('shows the pre-application tab on an application with PINS advice', () => {
			assert.ok(
				tabIds({
					applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS
				}).includes(VIEW_TAB_ID.PRE_APPLICATION)
			);
		});

		it('hides the pre-application tab on an application with no advice', () => {
			assert.ok(
				!tabIds({
					applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO
				}).includes(VIEW_TAB_ID.PRE_APPLICATION)
			);
		});

		it('hides the pre-application tab while the advice question is unanswered', () => {
			assert.ok(
				!tabIds({ applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION }).includes(
					VIEW_TAB_ID.PRE_APPLICATION
				)
			);
		});

		it('still hides the tabs each phase hides', () => {
			const ids = tabIds({
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
			});
			assert.ok(!ids.includes(VIEW_TAB_ID.RESIDENTIAL), 'phase-based hiding should still apply');
		});
	});

	describe('connected application banner', () => {
		const planningCase = {
			subTypeId: APPLICATION_SUB_TYPE_ID.PLANNING_PERMISSION,
			connectedApplication: 'S62A/2026/0000001/LBC',
			connectedApplicationId: 'lbc-id'
		};
		const lbcCase = {
			subTypeId: APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT,
			connectedApplication: 'S62A/2026/0000001',
			connectedApplicationId: 'parent-id'
		};

		const bannerFor = (
			answers: Record<string, unknown>,
			{ query = {}, session = {}, errorSummary }: { query?: object; session?: object; errorSummary?: unknown } = {}
		) => {
			const req = { params: { id: 'case-1', tab: 'overview' }, query, session } as unknown as Request;
			const res = { locals: { journeyResponse: { answers }, errorSummary } } as unknown as Response;
			return getBannerMessages('case-1', res, req);
		};

		it('should link the planning permission case to its LBC case', () => {
			assert.deepStrictEqual(bannerFor(planningCase), {
				type: 'info',
				html: '<p class="govuk-notification-banner__heading">This application is connected to a <a href="/s62a/cases/lbc-id" class="govuk-link govuk-link--no-visited-state">Listed Building Consent (LBC) application</a>.</p>'
			});
		});

		it('should link the LBC case to its planning permission case', () => {
			assert.deepStrictEqual(bannerFor(lbcCase), {
				type: 'info',
				html: '<p class="govuk-notification-banner__heading">This application is connected to a <a href="/s62a/cases/parent-id" class="govuk-link govuk-link--no-visited-state">planning permission application</a>.</p>'
			});
		});

		it('should not show a banner for a case that is not connected', () => {
			assert.strictEqual(bannerFor({ subTypeId: null }), null);
		});

		it('should keep the link alongside a case updated message', () => {
			const banner = bannerFor(lbcCase, { session: { cases: { 'case-1': { updated: true } } } });

			assert.strictEqual(banner?.type, 'success');
			assert.match(banner?.html ?? '', /<li><p class="govuk-body">Case has been updated.<\/p><\/li>/);
			assert.match(
				banner?.html ?? '',
				/connected to a <a href="\/s62a\/cases\/parent-id"[^>]*>planning permission application<\/a>/
			);
		});

		it('should not show a banner when there are errors to show', () => {
			assert.strictEqual(bannerFor(planningCase, { errorSummary: [{ text: 'Error' }] }), null);
		});

		it('should show the banner above the case reference', () => {
			const nunjucks = configureNunjucks();
			const html = nunjucks.render('views/s62a/cases/view/view.njk', {
				reference: 'S62A/2026/0000001/LBC',
				journeyTitle: 'Case details',
				banner: bannerFor(lbcCase),
				viewTabs: [],
				summaryListData: { sections: [] }
			});

			const bannerIndex = html.indexOf('This application is connected to a');
			const referenceIndex = html.indexOf('<h1 class="govuk-heading-l">');
			assert.ok(bannerIndex > -1, 'banner should be shown');
			assert.ok(referenceIndex > -1, 'reference should be shown');
			assert.ok(bannerIndex < referenceIndex, 'banner should be above the reference');
			assert.match(html, /<div class="govuk-notification-banner"/);
		});
	});
});
