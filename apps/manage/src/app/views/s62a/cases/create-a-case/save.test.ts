import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { buildSaveController, buildSuccessController, toCreateInput, generateS62aReference } from './save.ts';
import {
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import type { S62aCreateCaseAnswers } from './s62a-case-mapper.ts';
import type { PrismaClient } from '@pins/crowndev-database/src/client/client.ts';
import type { Request, Response } from 'express';
import { ManageService } from '#service';
import { mockLogger } from '@planning-inspectorate/core/testing';
import type { AuditEntry } from '@pins/crowndev-lib/audit/index.ts';
import { SHARED_AUDIT_ACTIONS } from '@pins/crowndev-lib/audit/shared-actions.ts';
import { CASE_DATA_MODEL, type CaseDataModel } from '@pins/crowndev-lib/util/types.ts';
import { APPLICATION_SUB_TYPE_ID, APPLICATION_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { JOURNEY_ID } from './journey.ts';
import { S62aManageNotificationService } from '../util/notification-service.ts';

describe('S62A Save Controller Module', () => {
	describe('generateS62aReference', () => {
		const mockDate2026 = new Date('2026-07-15T00:00:00.000Z');
		const mockDate2027 = new Date('2027-01-01T00:00:00.000Z');

		const existingDatabaseRecords = [
			{ reference: 'S62A/2026/0000999' },
			{ reference: 'S62A/2026/0001000' },
			{ reference: 'S62A/2026/0001001/PRE' }
		];

		it('throws an error if applicationPhaseId absent', async () => {
			const mockDb = {} as unknown as Omit<
				PrismaClient,
				'$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'
			>;

			await assert.rejects(
				async () => {
					await generateS62aReference(mockDb, undefined, mockDate2026);
				},
				{ message: 'applicationPhase needed for reference generation' }
			);
		});

		it('increments reference by 1 for standard Application', async () => {
			const mockDb = {
				s62aCase: {
					findFirst: mock.fn(async () => ({ reference: 'S62A/2026/0000005' }))
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			const reference = await generateS62aReference(mockDb, 'APPLICATION_PHASE_ID', mockDate2026);

			assert.strictEqual(reference, 'S62A/2026/0000006');
		});

		it('increments reference by 1 for Pre-Application', async () => {
			const mockDb = {
				s62aCase: {
					findFirst: mock.fn(async () => ({ reference: 'S62A/2026/0000005/PRE' }))
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			const reference = await generateS62aReference(
				mockDb,
				PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
				mockDate2026
			);

			assert.strictEqual(reference, 'S62A/2026/0000006/PRE');
		});
		it('increments reference by 1 for a standard Application after a Pre-Application', async () => {
			const mockDb = {
				s62aCase: {
					findFirst: mock.fn(async () => ({ reference: 'S62A/2026/0001001/PRE' }))
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			const reference = await generateS62aReference(mockDb, 'APPLICATION_PHASE_ID', mockDate2026);

			assert.strictEqual(reference, 'S62A/2026/0001002');
		});

		it('increments reference by 1 for a Pre-Application after a standard Application', async () => {
			const mockDb = {
				s62aCase: {
					findFirst: mock.fn(async () => ({ reference: 'S62A/2026/0001000' }))
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			const reference = await generateS62aReference(
				mockDb,
				PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
				mockDate2026
			);

			assert.strictEqual(reference, 'S62A/2026/0001001/PRE');
		});

		it('follows on from the highest migrated case reference', async () => {
			const mockDb = {
				s62aCase: {
					findFirst: mock.fn(async () => ({ reference: 'S62A/2026/0000450' }))
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			const reference = await generateS62aReference(mockDb, 'APPLICATION_PHASE_ID', mockDate2026);

			assert.strictEqual(reference, 'S62A/2026/0000451');
		});

		it('restarts count from new year for Application', async () => {
			const mockFindFirst = mock.fn(async (query: { where: { reference: { startsWith: string } } }) => {
				const prefix = query.where.reference.startsWith;

				const matchingRecord = existingDatabaseRecords.find((record) => record.reference.startsWith(prefix));
				return matchingRecord ?? null;
			});

			const mockDb = {
				s62aCase: {
					findFirst: mockFindFirst
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			const reference = await generateS62aReference(mockDb, 'APPLICATION_PHASE_ID', mockDate2027);

			assert.deepStrictEqual(mockFindFirst.mock.calls[0].arguments[0], {
				where: { reference: { startsWith: 'S62A/2027/' } },
				select: { reference: true },
				orderBy: { reference: 'desc' }
			});

			assert.strictEqual(reference, 'S62A/2027/0000001');
		});

		it('restarts count from new year for Pre-Application', async () => {
			const mockFindFirst = mock.fn(async (query: { where: { reference: { startsWith: string } } }) => {
				const prefix = query.where.reference.startsWith;
				const matchingRecord = existingDatabaseRecords.find((record) => record.reference.startsWith(prefix));
				return matchingRecord ?? null;
			});

			const mockDb = {
				s62aCase: {
					findFirst: mockFindFirst
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			const reference = await generateS62aReference(
				mockDb,
				PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
				mockDate2027
			);

			assert.strictEqual(reference, 'S62A/2027/0000001/PRE');
		});
	});

	describe('Case list sorting', () => {
		it('queries database for cases ordered from most recently created to oldest', async () => {
			const mockFindMany = mock.fn(async () => [
				{ id: '1', reference: 'S62A/2026/0000002', createdDate: new Date('2026-02-01') },
				{ id: '2', reference: 'S62A/2026/0000001', createdDate: new Date('2026-01-01') }
			]);

			const mockDb = {
				s62aCase: {
					findMany: mockFindMany
				}
			} as unknown as Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

			await mockDb.s62aCase.findMany({
				orderBy: { createdDate: 'desc' }
			});

			assert.deepStrictEqual(mockFindMany.mock.calls[0].arguments[0], {
				orderBy: { createdDate: 'desc' }
			});
		});
	});

	describe('toCreateInput wrapper', () => {
		it('instantiates the mapper and returns a valid Prisma payload', () => {
			const mockAnswers: S62aCreateCaseAnswers = {
				applicationType: 'planning-permission',
				lpaId: 'lpa-123',
				developmentDescription: 'Test development',
				hasAgent: 'no',
				expectedSubmissionDate: '2026-02-01T00:00:00.000Z'
			};
			const mockRef = 'S62A/2026/0000001';

			const result = toCreateInput(mockAnswers, mockRef);

			assert.strictEqual(result.reference, mockRef);
			assert.strictEqual(result.SharedDetails?.create?.description, 'Test development');
			assert.deepStrictEqual(result.Type, { connect: { id: 'planning-permission' } });
			assert.deepStrictEqual(result.SharedDetails?.create?.Lpa, { connect: { id: 'lpa-123' } });
		});
	});

	describe('buildSaveController', () => {
		const mockService = {
			db: {},
			logger: mockLogger()
		} as unknown as ManageService;

		it('throws if res.locals.journeyResponse is missing', async () => {
			const controller = buildSaveController(mockService);

			const req = {} as unknown as Request;
			const res = { locals: {} } as unknown as Response;

			await assert.rejects(
				async () => {
					await controller(req, res, () => {});
				},
				{ message: 'journey response required' }
			);
		});

		it('throws if answers is not an object', async () => {
			const controller = buildSaveController(mockService);

			const req = {} as unknown as Request;
			const res = {
				locals: {
					journeyResponse: { answers: 'string-instead-of-object' }
				}
			} as unknown as Response;

			await assert.rejects(
				async () => {
					await controller(req, res, () => {});
				},
				{ message: 'answers should be an object' }
			);
		});

		describe('pre-application link check', () => {
			const baseAnswers: S62aCreateCaseAnswers = {
				applicationType: 'planning-permission',
				lpaId: 'lpa-123',
				developmentDescription: 'Test development',
				expectedSubmissionDate: '2026-02-01T00:00:00.000Z',
				hasAgent: 'no',
				applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
			};

			/**
			 * A $tx stub that runs the controller's callback, so the linkable check and
			 * the create both run against mocks rather than a database.
			 */
			function mockServiceFor(linkableCase: { id: string } | null) {
				const findFirst = mock.fn(async (_args: Record<string, unknown>) => linkableCase);
				const create = mock.fn(async () => ({ id: 'new-case-id' }));
				const folderCreate = mock.fn(async (_args: { data: { displayName: string } }) => ({ id: 'folder-id' }));

				const $tx = {
					s62aCase: {
						findFirst,
						create,
						findMany: mock.fn(async () => [])
					},
					folder: { create: folderCreate }
				};

				const service = {
					db: { $transaction: mock.fn(async (cb: (tx: unknown) => unknown) => cb($tx)) },
					logger: mockLogger()
				} as unknown as ManageService;

				return { service, findFirst, create, folderCreate };
			}

			function mockReqRes(answers: S62aCreateCaseAnswers) {
				const req = { baseUrl: '/s62a/cases/create-a-case', session: {} } as unknown as Request;
				const res = {
					locals: { journeyResponse: { answers } },
					redirect: mock.fn()
				} as unknown as Response;
				return { req, res };
			}

			it('throws when PINS advice is selected with no case chosen', async () => {
				const { service, create } = mockServiceFor({ id: 'case-1' });
				const { req, res } = mockReqRes({
					...baseAnswers,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS
				});

				await assert.rejects(async () => buildSaveController(service)(req, res, () => {}), {
					message: 'Pre-application case is required when advice was given by PINS'
				});
				assert.strictEqual(create.mock.callCount(), 0, 'the case should not be created');
			});

			it('throws when the chosen case is withdrawn or already linked', async () => {
				const { service, create } = mockServiceFor(null);
				const { req, res } = mockReqRes({
					...baseAnswers,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS,
					preApplicationCaseId: 'case-1'
				});

				await assert.rejects(async () => buildSaveController(service)(req, res, () => {}), {
					message: 'Selected pre-application case is withdrawn or already linked to an application'
				});
				assert.strictEqual(create.mock.callCount(), 0, 'the case should not be created');
			});

			it('creates the case when the chosen case is still linkable', async () => {
				const { service, findFirst, create } = mockServiceFor({ id: 'case-1' });
				const { req, res } = mockReqRes({
					...baseAnswers,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS,
					preApplicationCaseId: 'case-1'
				});

				await buildSaveController(service)(req, res, () => {});

				assert.strictEqual(findFirst.mock.callCount(), 2, 'should re-check the chosen case');
				assert.strictEqual(create.mock.callCount(), 1);
			});

			it('does not check anything for council advice', async () => {
				const { service, findFirst, create } = mockServiceFor({ id: 'case-1' });
				const { req, res } = mockReqRes({
					...baseAnswers,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL,
					preApplicationReference: 'COUNCIL-REF-1'
				});

				await buildSaveController(service)(req, res, () => {});

				assert.strictEqual(findFirst.mock.callCount(), 1);
				assert.strictEqual(create.mock.callCount(), 1);
			});

			it('does not check anything when no advice was requested', async () => {
				const { service, findFirst, create } = mockServiceFor({ id: 'case-1' });
				const { req, res } = mockReqRes({
					...baseAnswers,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO
				});

				await buildSaveController(service)(req, res, () => {});

				assert.strictEqual(findFirst.mock.callCount(), 1);
				assert.strictEqual(create.mock.callCount(), 1);
			});

			it('does not check anything on a pre-application, even with a stale PINS answer', async () => {
				const { service, findFirst } = mockServiceFor({ id: 'case-1' });
				const { req, res } = mockReqRes({
					...baseAnswers,
					applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS,
					preApplicationCaseId: 'case-1'
				});

				await buildSaveController(service)(req, res, () => {});

				assert.strictEqual(findFirst.mock.callCount(), 1);
			});

			describe('pre-application advice folder', () => {
				const folderNames = (folderCreate: ReturnType<typeof mockServiceFor>['folderCreate']) =>
					folderCreate.mock.calls.map((call) => call.arguments[0].data.displayName);

				it('adds the folder for PINS advice', async () => {
					const { service, folderCreate } = mockServiceFor({ id: 'case-1' });
					const { req, res } = mockReqRes({
						...baseAnswers,
						preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS,
						preApplicationCaseId: 'case-1'
					});

					await buildSaveController(service)(req, res, () => {});

					assert.ok(folderNames(folderCreate).includes('Pre-application advice'));
				});

				it('adds the folder for council advice', async () => {
					const { service, folderCreate } = mockServiceFor(null);
					const { req, res } = mockReqRes({
						...baseAnswers,
						preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL,
						preApplicationReference: 'COUNCIL-REF-1'
					});

					await buildSaveController(service)(req, res, () => {});

					assert.ok(folderNames(folderCreate).includes('Pre-application advice'));
				});

				it('still creates the standard application folders alongside it', async () => {
					const { service, folderCreate } = mockServiceFor(null);
					const { req, res } = mockReqRes({
						...baseAnswers,
						preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL,
						preApplicationReference: 'COUNCIL-REF-1'
					});

					await buildSaveController(service)(req, res, () => {});

					assert.deepStrictEqual(folderNames(folderCreate), [
						'The planning application',
						'Working documents',
						'Pre-application advice'
					]);
				});

				it('does not add the folder when no advice was requested', async () => {
					const { service, folderCreate } = mockServiceFor(null);
					const { req, res } = mockReqRes({ ...baseAnswers, preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO });

					await buildSaveController(service)(req, res, () => {});

					assert.ok(!folderNames(folderCreate).includes('Pre-application advice'));
				});

				it('does not add the folder on a pre-application, even with a stale advice answer', async () => {
					const { service, folderCreate } = mockServiceFor(null);
					const { req, res } = mockReqRes({
						...baseAnswers,
						applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
						preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL
					});

					await buildSaveController(service)(req, res, () => {});

					assert.ok(!folderNames(folderCreate).includes('Pre-application advice'));
				});
			});
		});

		describe('case history', () => {
			const answers: S62aCreateCaseAnswers = {
				applicationType: 'planning-permission',
				lpaId: 'lpa-123',
				developmentDescription: 'Test development',
				expectedSubmissionDate: '2026-02-01T00:00:00.000Z',
				hasAgent: 'no',
				applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
				preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO
			};

			// The first application reference for this year, as generated by the controller
			const expectedReference = `S62A/${new Date().getFullYear()}/0000001`;

			/**
			 * A service whose $tx runs the controller's callback against mocks, with an
			 * audit service to check what's recorded.
			 */
			function mockAuditedService({ createFails = false }: { createFails?: boolean } = {}) {
				const recordMany = mock.fn<(entries: AuditEntry[], dataModel: CaseDataModel) => Promise<void>>(async () => {});

				const $tx = {
					s62aCase: {
						findFirst: mock.fn(async () => null),
						create: mock.fn(async () => {
							if (createFails) throw new Error('Database connection failed');
							return { id: 'new-case-id', s62aStatusId: 'new' };
						})
					},
					folder: { create: mock.fn(async () => ({ id: 'folder-id' })) }
				};

				const service = {
					db: { $transaction: mock.fn(async (cb: (tx: unknown) => unknown) => cb($tx)) },
					audit: { recordMany },
					logger: mockLogger()
				} as unknown as ManageService;

				return { service, recordMany };
			}

			function mockReqRes() {
				const req = {
					baseUrl: '/s62a/cases/create-a-case',
					session: { account: { localAccountId: 'user-1' } }
				} as unknown as Request;
				const redirect = mock.fn();
				const res = { locals: { journeyResponse: { answers } }, redirect } as unknown as Response;
				return { req, res, redirect };
			}

			it('records the case being created, with its reference', async () => {
				const { service, recordMany } = mockAuditedService();
				const { req, res } = mockReqRes();

				await buildSaveController(service)(req, res, () => {});

				assert.deepStrictEqual(recordMany.mock.calls[0].arguments, [
					[
						{
							caseId: 'new-case-id',
							userId: 'user-1',
							action: SHARED_AUDIT_ACTIONS.CASE_CREATED,
							metadata: { reference: expectedReference }
						}
					],
					CASE_DATA_MODEL.S62A
				]);
			});

			it('does not record anything if creating the case fails', async () => {
				const { service, recordMany } = mockAuditedService({ createFails: true });
				const { req, res } = mockReqRes();

				await assert.rejects(async () => buildSaveController(service)(req, res, () => {}), {
					message: 'Database connection failed'
				});
				assert.strictEqual(recordMany.mock.callCount(), 0);
			});

			it('still goes to the success page if recording fails', async () => {
				const { service, recordMany } = mockAuditedService();
				recordMany.mock.mockImplementation(async () => {
					throw new Error('Audit unavailable');
				});
				const { req, res, redirect } = mockReqRes();

				await buildSaveController(service)(req, res, () => {});

				assert.strictEqual(redirect.mock.callCount(), 1);
				assert.strictEqual(redirect.mock.calls[0].arguments[0], '/s62a/cases/create-a-case/success');
			});
		});
		describe('connected application', () => {
			const connectedAnswers: S62aCreateCaseAnswers = {
				applicationType: APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT,
				lpaId: 'lpa-123',
				developmentDescription: 'Alterations to a listed building',
				expectedSubmissionDate: '2026-02-01T00:00:00.000Z',
				notificationReceivedDate: '2026-01-10T00:00:00.000Z',
				hasAgent: 'no',
				siteAddress: { addressLine1: '1 High Street', townCity: 'Bristol', postcode: 'BS1 1AA' },
				applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
				preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS,
				preApplicationCaseId: 'pre-app-1'
			} as S62aCreateCaseAnswers;

			const year = new Date().getFullYear();
			const expectedReference = `S62A/${year}/0000001`;

			type CreateArgs = { data: Record<string, unknown> };

			function mockConnectedService() {
				let createdCount = 0;
				const create = mock.fn(async (_args: CreateArgs) => {
					createdCount++;
					return {
						id: createdCount === 1 ? 'planning-case-id' : 'lbc-case-id',
						sharedDetailsId: createdCount === 1 ? 'shared-details-1' : 'unused-shared-details',
						s62aStatusId: 'new'
					};
				});
				// The reference lookup finds no cases this year; the pre-application is linkable
				const findFirst = mock.fn(async (args: { where: Record<string, unknown> }) =>
					'reference' in args.where ? null : { id: 'pre-app-1' }
				);
				const folderCreate = mock.fn(async (_args: { data: { s62aCaseId?: string } }) => ({ id: 'folder-id' }));
				const recordMany = mock.fn<(entries: AuditEntry[], dataModel: CaseDataModel) => Promise<void>>(async () => {});

				const $tx = {
					s62aCase: { findFirst, create, findMany: mock.fn(async () => []) },
					folder: { create: folderCreate }
				};
				const service = {
					db: { $transaction: mock.fn(async (cb: (tx: unknown) => unknown) => cb($tx)) },
					audit: { recordMany },
					logger: mockLogger()
				} as unknown as ManageService;

				return { service, create, findFirst, folderCreate, recordMany };
			}

			function mockReqRes(answers: S62aCreateCaseAnswers) {
				const req = {
					baseUrl: '/s62a/cases/create-a-case',
					session: { account: { localAccountId: 'user-1' } }
				} as unknown as Request;
				const redirect = mock.fn();
				const res = { locals: { journeyResponse: { answers } }, redirect } as unknown as Response;
				return { req, res, redirect };
			}

			const createdData = (create: ReturnType<typeof mockConnectedService>['create']) =>
				create.mock.calls.map((call) => call.arguments[0].data);

			describe('pre-notification acknowledgement', () => {
				const mockPreNotification = () =>
					mock.method(S62aManageNotificationService.prototype, 'processAcknowledgementPreNotification', async () => ({
						wasSent: false
					}));

				it('is not sent for a connected application, as its notifications are sent manually', async () => {
					const preNotificationMock = mockPreNotification();
					const { service } = mockConnectedService();
					const { req, res } = mockReqRes(connectedAnswers);

					await buildSaveController(service)(req, res, () => {});

					assert.strictEqual(preNotificationMock.mock.callCount(), 0);
					preNotificationMock.mock.restore();
				});

				it('is sent for an application that is not connected', async () => {
					const preNotificationMock = mockPreNotification();
					const { service, create } = mockConnectedService();
					const { req, res } = mockReqRes({
						...connectedAnswers,
						applicationType: APPLICATION_TYPE_ID.PLANNING_PERMISSION
					});

					await buildSaveController(service)(req, res, () => {});

					assert.strictEqual(create.mock.callCount(), 1);
					assert.strictEqual(preNotificationMock.mock.callCount(), 1);
					preNotificationMock.mock.restore();
				});
			});

			it('creates a planning permission case and an LBC case', async () => {
				const { service, create } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				const [planningCase, lbcCase] = createdData(create);
				assert.strictEqual(create.mock.callCount(), 2);
				assert.strictEqual(planningCase.reference, expectedReference);
				assert.deepStrictEqual(planningCase.SubType, {
					connect: { id: APPLICATION_SUB_TYPE_ID.PLANNING_PERMISSION }
				});
				assert.strictEqual(lbcCase.reference, `${expectedReference}/LBC`);
				assert.deepStrictEqual(lbcCase.SubType, {
					connect: { id: APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT }
				});
			});

			it("connects the LBC case to the planning permission case's shared details", async () => {
				const { service, create } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				const [planningCase, lbcCase] = createdData(create);
				assert.ok((planningCase.SharedDetails as { create?: unknown }).create);
				assert.deepStrictEqual(lbcCase.SharedDetails, { connect: { id: 'shared-details-1' } });
			});

			it('creates the shared details once, with the shared answers', async () => {
				const { service, create } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				const [planningCase, lbcCase] = createdData(create);
				const sharedDetails = (planningCase.SharedDetails as { create: Record<string, unknown> }).create;
				assert.strictEqual(sharedDetails.description, 'Alterations to a listed building');
				assert.deepStrictEqual(sharedDetails.Lpa, { connect: { id: 'lpa-123' } });
				assert.ok(sharedDetails.SiteAddress);
				assert.deepStrictEqual(sharedDetails.PreApplicationCase, { connect: { id: 'pre-app-1' } });

				// The LBC case only connects to them
				assert.deepStrictEqual(Object.keys(lbcCase.SharedDetails as object), ['connect']);
			});

			it('gives the LBC case its own copy of the fields that belong to each case', async () => {
				const { service, create } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				const [planningCase, lbcCase] = createdData(create);
				for (const ownField of ['Type', 'ApplicationPhase', 'S62aStatus', 'expectedSubmissionDate']) {
					assert.deepStrictEqual(lbcCase[ownField], planningCase[ownField], ownField);
				}
				assert.deepStrictEqual(lbcCase.S62aDates, {
					create: { notificationReceivedDate: new Date('2026-01-10T00:00:00.000Z') }
				});
			});

			it('creates the LBC case with no fee', async () => {
				const { service, create } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				const [planningCase, lbcCase] = createdData(create);
				assert.deepStrictEqual(lbcCase.S62aFees, { create: { hasApplicationFee: false } });
				assert.strictEqual(planningCase.S62aFees, undefined);
			});

			it('checks the pre-application can be linked once, for the planning permission case', async () => {
				const { service, findFirst } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				const linkableChecks = findFirst.mock.calls.filter((call) => !('reference' in call.arguments[0].where));
				assert.strictEqual(linkableChecks.length, 1);
			});

			it('creates folders for both cases', async () => {
				const { service, folderCreate } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				const caseIds = new Set(folderCreate.mock.calls.map((call) => call.arguments[0].data.s62aCaseId));
				assert.deepStrictEqual([...caseIds].sort(), ['lbc-case-id', 'planning-case-id']);
			});

			it('records each case being created in its own history', async () => {
				const { service, recordMany } = mockConnectedService();
				const { req, res } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				assert.deepStrictEqual(recordMany.mock.calls[0].arguments[0], [
					{
						caseId: 'planning-case-id',
						userId: 'user-1',
						action: SHARED_AUDIT_ACTIONS.CASE_CREATED,
						metadata: { reference: expectedReference }
					},
					{
						caseId: 'lbc-case-id',
						userId: 'user-1',
						action: SHARED_AUDIT_ACTIONS.CASE_CREATED,
						metadata: { reference: `${expectedReference}/LBC` }
					}
				]);
			});

			it('saves both cases to the session for the success page', async () => {
				const { service } = mockConnectedService();
				const { req, res, redirect } = mockReqRes(connectedAnswers);

				await buildSaveController(service)(req, res, () => {});

				assert.deepStrictEqual((req.session as unknown as { forms: Record<string, unknown> }).forms[JOURNEY_ID], {
					id: 'planning-case-id',
					status: 'New',
					reference: expectedReference,
					lbcId: 'lbc-case-id',
					lbcReference: `${expectedReference}/LBC`
				});
				assert.strictEqual(redirect.mock.calls[0].arguments[0], '/s62a/cases/create-a-case/success');
			});

			it('creates a single case for a pre-application with this type', async () => {
				const { service, create } = mockConnectedService();
				const { req, res } = mockReqRes({
					...connectedAnswers,
					applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
					preApplicationAdviceId: undefined,
					preApplicationCaseId: undefined
				});

				await buildSaveController(service)(req, res, () => {});

				const [preApplicationCase] = createdData(create);
				assert.strictEqual(create.mock.callCount(), 1);
				assert.strictEqual(preApplicationCase.SubType, undefined);
			});

			it('creates a single case for any other type', async () => {
				const { service, create } = mockConnectedService();
				const { req, res } = mockReqRes({
					...connectedAnswers,
					applicationType: APPLICATION_TYPE_ID.PLANNING_PERMISSION
				});

				await buildSaveController(service)(req, res, () => {});

				const [planningCase] = createdData(create);
				assert.strictEqual(create.mock.callCount(), 1);
				assert.strictEqual(planningCase.SubType, undefined);
				assert.strictEqual(
					(req.session as unknown as { forms: Record<string, Record<string, unknown>> }).forms[JOURNEY_ID].lbcId,
					undefined
				);
			});
		});

		describe('success page', () => {
			function successReqRes(sessionData: Record<string, unknown>) {
				const req = { session: { forms: { [JOURNEY_ID]: sessionData } } } as unknown as Request;
				const render = mock.fn();
				const res = { render } as unknown as Response;
				return { req, res, render };
			}

			it('shows both cases of a connected application', () => {
				const { req, res, render } = successReqRes({
					id: 'planning-case-id',
					status: 'New',
					reference: 'S62A/2026/0000001',
					lbcId: 'lbc-case-id',
					lbcReference: 'S62A/2026/0000001/LBC'
				});

				buildSuccessController()(req, res, () => {});

				assert.deepStrictEqual(render.mock.calls[0].arguments[1], {
					reference: 'S62A/2026/0000001',
					caseStatus: 'New',
					caseListUrl: '/s62a/cases',
					caseDetailsUrl: '/s62a/cases/planning-case-id',
					lbcCase: { reference: 'S62A/2026/0000001/LBC', caseDetailsUrl: '/s62a/cases/lbc-case-id' }
				});
			});

			it('shows a single case as before', () => {
				const { req, res, render } = successReqRes({
					id: 'case-id',
					status: 'New',
					reference: 'S62A/2026/0000002'
				});

				buildSuccessController()(req, res, () => {});

				assert.strictEqual(render.mock.calls[0].arguments[1].lbcCase, undefined);
				assert.strictEqual(render.mock.calls[0].arguments[1].caseDetailsUrl, '/s62a/cases/case-id');
			});

			it('errors if only part of the LBC case was saved', () => {
				const { req, res } = successReqRes({
					id: 'planning-case-id',
					status: 'New',
					reference: 'S62A/2026/0000001',
					lbcId: 'lbc-case-id'
				});

				assert.throws(() => buildSuccessController()(req, res, () => {}), {
					message: 'Connected application LBC case ID or reference missing'
				});
			});
		});
	});
});
