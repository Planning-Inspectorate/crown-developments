import { before, describe, it, mock } from 'node:test';
import { buildUpdateCase } from './update-case.ts';
import assert from 'node:assert';
import { mockLogger } from '@planning-inspectorate/core/testing';
import { asReq, asRes } from '@pins/crowndev-lib/testing/mock-express.ts';
import { APPLICATION_PROCEDURE_ID, ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { BOOLEAN_OPTIONS } from '@planning-inspectorate/dynamic-forms';
import { AUDIT_ACTIONS } from '@pins/crowndev-lib/audit/index.ts';
import type { EntraGroupMembers } from '@pins/crowndev-lib/util/entra-groups.ts';
import { casePayload } from '../../../../service/messaging/testing/crown-development.ts';

type UpdateCaseSaveParams = Parameters<ReturnType<typeof buildUpdateCase>>[0];

const makeSaveParams = (req: object, res: object, data: UpdateCaseSaveParams['data']): UpdateCaseSaveParams => {
	const response = asRes(res);
	response.locals = {
		originalAnswers: {},
		groupMembers: { caseOfficers: [], inspectors: [] },
		...response.locals
	};

	return {
		req: asReq(req),
		res: response as UpdateCaseSaveParams['res'],
		data,
		journeyId: 'case-update',
		referenceId: 'case-1',
		isManageListItem: false,
		isDynamicSection: false
	};
};

/**
 * buildUpdateCase now uses an interactive transaction: db.$transaction(async (tx) => { ... }).
 * Most tests use a plain mocked db object as the tx client, so we make $transaction invoke
 * the callback with that same object.
 */
function makeTransactionInteractive(mockDb: any) {
	mockDb.$transaction.mock.mockImplementation(async (arg: any) => {
		if (typeof arg === 'function') {
			return arg(mockDb);
		}
		if (Array.isArray(arg)) {
			return Promise.all(arg);
		}
		return undefined;
	});
}

/**
 * Flush microtask queue to allow fire-and-forget operations to complete.
 * Use this after awaiting updateCase when testing notification side effects.
 */
async function flushMicrotasks() {
	await new Promise((resolve) => setImmediate(resolve));
}

/**
 * Builds a mock request with the common params/session shape used across update-case tests.
 * Pass overrides to customise params, session, or add extra properties.
 */
function buildMockReq(overrides: Record<string, any> = {}) {
	return { params: { id: 'case-1' }, session: {}, ...overrides };
}

/**
 * Builds a mock response with the locals used by case update handlers.
 */
function buildMockRes(
	answers: Record<string, any> = {},
	originalAnswers: Record<string, any> = {},
	groupMembers: EntraGroupMembers = { caseOfficers: [], inspectors: [] }
) {
	return {
		locals: {
			journeyResponse: { answers },
			originalAnswers,
			groupMembers
		}
	};
}

describe('case details', () => {
	describe('buildUpdateCase', () => {
		it('should throw if no id', async () => {
			const updateCase = buildUpdateCase({});
			const mockReq = { params: {} };
			const mockRes = buildMockRes();
			const data = {};
			await assert.rejects(() => updateCase(makeSaveParams(mockReq, mockRes, data)));
		});
		it('should do nothing if no updates', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = { params: { id: 'case-1' } };
			const mockRes = buildMockRes();
			const data = {};
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 0);
			assert.strictEqual(logger.info.mock.callCount(), 2);
			const args = logger.info.mock.calls[1].arguments[1];
			assert.strictEqual(args, 'no case updates to apply');
		});
		it('should call db update and add to session', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			const data = {
				answers: {
					description: 'My new application description'
				}
			};
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(updateArg.where?.id, 'case-1');
			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].updated, true);
		});

		it('should set agent status updated when agent is removed', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							hasAgent: 'yes'
						}
					}
				}
			};
			const data = {
				answers: {
					hasAgent: false
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].agentStatusUpdated, true);
		});

		it('should set agent status updated when agent is added', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							hasAgent: 'no'
						}
					}
				}
			};
			const data = {
				answers: {
					hasAgent: true
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].agentStatusUpdated, true);
		});

		it('should not set agent status updated when agent status does not change', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							hasAgent: 'yes'
						}
					}
				}
			};
			const data = {
				answers: {
					hasAgent: true
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].agentStatusUpdated, undefined);
		});

		it('should set applicant organisation added when applicant organisation count increases', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							manageApplicantDetails: [{ id: 'org-1' }]
						}
					}
				}
			};
			const data = {
				answers: {
					manageApplicantDetails: [
						{ id: 'org-1', organisationRelationId: '', organisationName: '' },
						{ id: 'org-2', organisationRelationId: '', organisationName: '' }
					]
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].applicantOrgAdded, true);
		});

		it('should not set applicant organisation added when applicant organisation count does not increase', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							manageApplicantDetails: [{ id: 'org-1' }, { id: 'org-2' }]
						}
					}
				}
			};
			const data = {
				answers: {
					manageApplicantDetails: [
						{ id: 'org-1', organisationRelationId: '', organisationName: '' },
						{ id: 'org-2', organisationRelationId: '', organisationName: '' }
					]
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].applicantOrgAdded, undefined);
		});
		it('should update both parent case and linked child case if child linked case id is present and field not in deLinked field list', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({
						ChildrenCrownDevelopment: [
							{
								id: 'linked-case-id-1'
							}
						]
					}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			const data = {
				answers: {
					description: 'My new application description'
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);

			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(updateArg.where?.id, 'case-1');

			const updateLinkedCaseArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(updateLinkedCaseArg.where?.id, 'linked-case-id-1');
		});
		it('should publish the updated payload for every linked case after commit', async () => {
			let committed = false;
			const published: string[] = [];
			const db = {
				crownDevelopment: {
					findUnique: mock.fn(({ where, include }: any) =>
						include?.Lpa?.select ? casePayload(where.id) : { ChildrenCrownDevelopment: [{ id: 'linked-case-id-1' }] }
					),
					findMany: mock.fn(async () => []),
					update: mock.fn(async () => ({}))
				},
				$transaction: mock.fn(async (callback: any) => {
					const result = await callback(db);
					committed = true;
					return result;
				})
			};
			const odwPublisher = {
				publish: mock.fn(async (key: string, value: { id: string }, event: string) => {
					assert.strictEqual(committed, true);
					assert.strictEqual(key, 'crown-development');
					assert.strictEqual(event, 'update');
					published.push(value.id);
				})
			};
			const update = buildUpdateCase({ db, logger: mockLogger(), odwPublisher, isAuditLive: false });
			await update(makeSaveParams(buildMockReq(), buildMockRes(), { answers: { description: 'Updated' } }));
			assert.deepStrictEqual(published, ['case-1', 'linked-case-id-1']);
		});
		it('should not publish when the case transaction fails', async () => {
			const db = {
				$transaction: mock.fn(async () => {
					throw new Error('transaction failed');
				})
			};
			const odwPublisher = { publish: mock.fn() };
			const update = buildUpdateCase({ db, logger: mockLogger(), odwPublisher, isAuditLive: false });
			await assert.rejects(() =>
				update(makeSaveParams(buildMockReq(), buildMockRes(), { answers: { description: 'Updated' } }))
			);
			assert.strictEqual(odwPublisher.publish.mock.callCount(), 0);
		});
		it('should start notification email after publishing the case update to ODW', async () => {
			const events: string[] = [];
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteAddressId: 'address-1',
						SiteAddress: { line1: '4 the street', line2: 'town', postcode: 'wc1w 1bw' },
						Lpa: { email: 'test@email.com' }
					})),
					update: mock.fn((args: any) => {
						if (args.data?.lpaQuestionnaireReceivedDate) {
							events.push('case-updated');
						}
					})
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendLpaAcknowledgeReceiptOfQuestionnaire: mock.fn(() => {
					events.push('email-started');
				})
			};
			const odwPublisher = {
				publish: mock.fn(async () => {
					events.push('odw-published');
				})
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				odwPublisher,
				notifyClient: mockNotifyClient,
				portalBaseUrl: 'https://test.com'
			});
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							lpaQuestionnaireReceivedEmailSent: false
						}
					}
				}
			};

			await updateCase(
				makeSaveParams(buildMockReq(), mockRes, {
					answers: { lpaQuestionnaireReceivedDate: new Date('2025-01-02') }
				})
			);
			await flushMicrotasks();

			assert.deepStrictEqual(events.slice(0, 3), ['case-updated', 'odw-published', 'email-started']);
		});
		it('should update both child case and linked parent case if child linked case id is present and field not in deLinked field list', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({
						linkedParentId: 'case-1'
					}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq({ params: { id: 'linked-case-id-1' } });
			const mockRes = buildMockRes();
			const data = {
				answers: {
					description: 'My new application description'
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);

			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(updateArg.where?.id, 'linked-case-id-1');

			const updateLinkedCaseArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(updateLinkedCaseArg.where?.id, 'case-1');
		});
		it('should call update case but not the linked case if linkedCaseId present and field is in deLinked field list', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({
						ChildrenCrownDevelopment: [
							{
								id: 'linked-case-id-1'
							}
						]
					}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			const data = {
				answers: {
					statusId: 'acceptance'
				}
			};
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
		});

		it('should create new applicant organisation once and link it to both cases when updating linked cases', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				organisation: {
					create: mock.fn(() => ({ id: 'org-shared-1' }))
				},
				contact: {
					update: mock.fn()
				},
				crownDevelopmentToOrganisation: {
					create: mock.fn((args) => args)
				},
				crownDevelopment: {
					update: mock.fn(({ where, data }) => ({ where, data })),
					findMany: mock.fn(() => [
						{ id: 'case-1', Organisations: [] },
						{ id: 'linked-case-id-1', Organisations: [] }
					]),
					findUnique: mock.fn(() => ({
						linkedParentId: 'linked-case-id-1',
						ChildrenCrownDevelopment: [],
						Organisations: []
					}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			const data = {
				answers: {
					manageApplicantDetails: [
						{
							id: 'new-org-1',
							// New organisations do not have a relation id yet.
							organisationRelationId: '',
							organisationName: 'New Applicant Org',
							organisationAddress: {}
						}
					]
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			// Linked-case flow: organisation is created once, then both cases are linked via the join table
			assert.strictEqual(mockDb.organisation.create.mock.callCount(), 1);
			const orgCreateArg = (mockDb.organisation.create.mock.calls[0] as any).arguments[0];
			assert.strictEqual(orgCreateArg.data?.name, 'New Applicant Org');

			// All writes are submitted via a single transaction
			assert.strictEqual(mockDb.$transaction.mock.callCount(), 1);
			assert.strictEqual(typeof (mockDb.$transaction.mock.calls[0] as any).arguments[0], 'function');

			assert.strictEqual(mockDb.crownDevelopmentToOrganisation.create.mock.callCount(), 2);
			const linkCalls = mockDb.crownDevelopmentToOrganisation.create.mock.calls.map((c) => c.arguments[0]);
			assert.deepStrictEqual(
				linkCalls.map((c) => c.data?.crownDevelopmentId).sort(),
				['case-1', 'linked-case-id-1'].sort()
			);
		});

		it('should create a new applicant organisation and link it to the case when updating a single case', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				organisation: {
					create: mock.fn(() => ({ id: 'org-created-1' }))
				},
				contact: {
					update: mock.fn()
				},
				crownDevelopmentToOrganisation: {
					create: mock.fn((args) => args)
				},
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({
						linkedParentId: null,
						ChildrenCrownDevelopment: [],
						Organisations: []
					}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			const data = {
				answers: {
					manageApplicantDetails: [
						{
							id: 'new-org-1',
							// New organisations do not have a relation id yet.
							organisationRelationId: '',
							organisationName: 'Single Case Applicant Org',
							organisationAddress: {}
						}
					]
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			assert.strictEqual(mockDb.organisation.create.mock.callCount(), 1);
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
			assert.strictEqual(mockDb.crownDevelopmentToOrganisation.create.mock.callCount(), 1);
			const linkArg = (mockDb.crownDevelopmentToOrganisation.create.mock.calls[0] as any).arguments[0];
			assert.strictEqual(linkArg.data?.crownDevelopmentId, 'case-1');
			assert.strictEqual(linkArg.data?.role, ORGANISATION_ROLES_ID.APPLICANT);
		});

		it('should update existing site address and link both parent and child cases when updating from parent case', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				address: {
					update: mock.fn(() => ({ id: 'existing-address-1' }))
				},
				crownDevelopment: {
					update: mock.fn(),
					findMany: mock.fn(() => []),
					findUnique: mock.fn(() => ({
						id: 'parent-case-id',
						siteAddressId: 'existing-address-1',
						ChildrenCrownDevelopment: [
							{
								id: 'child-lbc-case-id',
								siteAddressId: 'existing-address-1'
							}
						],
						Organisations: []
					}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq({ params: { id: 'parent-case-id' } });
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							siteAddressId: 'existing-address-1'
						}
					}
				}
			};
			const data = {
				answers: {
					siteAddress: {
						addressLine1: '123 Main Street',
						addressLine2: 'Building A',
						townCity: 'London',
						county: 'Greater London',
						postcode: 'SW1A 1AA'
					}
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			// Should update the existing address once
			assert.strictEqual(mockDb.address.update.mock.callCount(), 1);
			const addressUpdateArg = (mockDb.address.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(addressUpdateArg.where?.id, 'existing-address-1');
			assert.strictEqual(addressUpdateArg.data?.line1, '123 Main Street');
			assert.strictEqual(addressUpdateArg.data?.postcode, 'SW1A 1AA');

			// Should update both cases
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);

			// Both cases should be connected to the same address
			const parentUpdate = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			const childUpdate = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(parentUpdate.where?.id, 'parent-case-id');
			assert.strictEqual(childUpdate.where?.id, 'child-lbc-case-id');
			assert.strictEqual(parentUpdate.data?.SiteAddress?.connect?.id, 'existing-address-1');
			assert.strictEqual(childUpdate.data?.SiteAddress?.connect?.id, 'existing-address-1');
		});

		it('should update existing site address and link both child and parent cases when updating from child LBC case', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				address: {
					update: mock.fn(() => ({ id: 'existing-address-1' }))
				},
				crownDevelopment: {
					update: mock.fn(),
					findMany: mock.fn(() => []),
					findUnique: mock.fn(() => ({
						id: 'child-lbc-case-id',
						linkedParentId: 'parent-case-id',
						siteAddressId: 'existing-address-1',
						ParentCrownDevelopment: {
							id: 'parent-case-id',
							siteAddressId: 'existing-address-1'
						},
						Organisations: []
					}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq({ params: { id: 'child-lbc-case-id' } });
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							siteAddressId: 'existing-address-1'
						}
					}
				}
			};
			const data = {
				answers: {
					siteAddress: {
						addressLine1: '456 Updated Street',
						addressLine2: '',
						townCity: 'Manchester',
						county: '',
						postcode: 'M1 1AA'
					}
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			// Should update the parent's existing address
			assert.strictEqual(mockDb.address.update.mock.callCount(), 1);
			const addressUpdateArg = (mockDb.address.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(addressUpdateArg.where?.id, 'existing-address-1');
			assert.strictEqual(addressUpdateArg.data?.line1, '456 Updated Street');

			// Should update both cases
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);

			// Both cases should be connected to the same address
			const childUpdate = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			const parentUpdate = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(childUpdate.where?.id, 'child-lbc-case-id');
			assert.strictEqual(parentUpdate.where?.id, 'parent-case-id');
			assert.strictEqual(childUpdate.data?.SiteAddress?.connect?.id, 'existing-address-1');
			assert.strictEqual(parentUpdate.data?.SiteAddress?.connect?.id, 'existing-address-1');
		});

		it('should use child site address when updating from child where parent has no address but child does', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				address: {
					update: mock.fn(() => ({ id: 'child-address-1' }))
				},
				crownDevelopment: {
					update: mock.fn(),
					findMany: mock.fn(() => []),
					findUnique: mock.fn(() => ({
						id: 'child-lbc-case-id',
						linkedParentId: 'parent-case-id',
						siteAddressId: 'child-address-1',
						ParentCrownDevelopment: {
							id: 'parent-case-id',
							siteAddressId: null // Parent has no address
						},
						Organisations: []
					}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq({ params: { id: 'child-lbc-case-id' } });
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							siteAddressId: 'child-address-1'
						}
					}
				}
			};
			const data = {
				answers: {
					siteAddress: {
						addressLine1: '123 Child Street',
						addressLine2: '',
						townCity: 'Bristol',
						county: '',
						postcode: 'BS10 1AA'
					}
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			// Should update the child's existing address instead of creating a new one
			assert.strictEqual(mockDb.address.update.mock.callCount(), 1);
			const addressUpdateArg = (mockDb.address.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(addressUpdateArg.where?.id, 'child-address-1');
			assert.strictEqual(addressUpdateArg.data?.line1, '123 Child Street');

			// Should update both cases
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);

			// Both cases should be connected to the child's address
			const childUpdate = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			const parentUpdate = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(childUpdate.where?.id, 'child-lbc-case-id');
			assert.strictEqual(parentUpdate.where?.id, 'parent-case-id');
			assert.strictEqual(childUpdate.data?.SiteAddress?.connect?.id, 'child-address-1');
			assert.strictEqual(parentUpdate.data?.SiteAddress?.connect?.id, 'child-address-1');
		});

		it('should create new site address and link both cases when neither case has a site address', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				address: {
					create: mock.fn(() => ({ id: 'new-address-1' }))
				},
				crownDevelopment: {
					update: mock.fn(),
					findMany: mock.fn(() => []),
					findUnique: mock.fn(() => ({
						id: 'parent-case-id',
						siteAddressId: null,
						ChildrenCrownDevelopment: [
							{
								id: 'child-lbc-case-id',
								siteAddressId: null
							}
						],
						Organisations: []
					}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq({ params: { id: 'parent-case-id' } });
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							siteAddressId: null
						}
					}
				}
			};
			const data = {
				answers: {
					siteAddress: {
						addressLine1: '789 New Street',
						addressLine2: 'Floor 2',
						townCity: 'Birmingham',
						county: 'West Midlands',
						postcode: 'B1 1AA'
					}
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			// Should create a new address
			assert.strictEqual(mockDb.address.create.mock.callCount(), 1);
			const addressCreateArg = (mockDb.address.create.mock.calls[0] as any).arguments[0];
			assert.strictEqual(addressCreateArg.data?.line1, '789 New Street');
			assert.strictEqual(addressCreateArg.data?.townCity, 'Birmingham');

			// Should update both cases
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);

			// Both cases should be connected to the new address
			const parentUpdate = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			const childUpdate = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(parentUpdate.data?.SiteAddress?.connect?.id, 'new-address-1');
			assert.strictEqual(childUpdate.data?.SiteAddress?.connect?.id, 'new-address-1');
		});

		type TestAddress = {
			id: string;
			line1: string;
			line2: string | null;
			townCity: string;
			county: string | null;
			postcode: string;
		};

		const makeAddress = (id: string, overrides: Partial<TestAddress> = {}): TestAddress => ({
			id,
			line1: '123 Shared Street',
			line2: null,
			townCity: 'London',
			county: null,
			postcode: 'SW1A 1AA',
			...overrides
		});

		const siteAddressAnswers = (address: TestAddress) => ({
			siteAddress: {
				addressLine1: address.line1,
				addressLine2: address.line2,
				townCity: address.townCity,
				county: address.county,
				postcode: address.postcode
			}
		});

		/**
		 * Builds updateCase with an ODW publisher mock. findUnique returns `before` for the initial
		 * read and `after` for the post-update read used to collect newly created addresses.
		 */
		const buildOdwUpdateCase = <Db extends { crownDevelopment: Record<string, unknown> }>({
			before,
			after,
			db
		}: {
			before: object;
			after: object;
			db: Db;
		}) => {
			const logger = mockLogger();
			const publish = mock.fn(async () => {});
			let findUniqueCalls = 0;
			const mockDb = {
				...db,
				$transaction: mock.fn(),
				crownDevelopment: {
					update: mock.fn((_args: Prisma.CrownDevelopmentUpdateArgs) => ({})),
					...db.crownDevelopment,
					findUnique: mock.fn(() => (findUniqueCalls++ === 0 ? before : after))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				odwPublisher: { publish, isLive: true },
				isAuditLive: false
			});
			return { updateCase, publish, logger, mockDb };
		};

		const assertNoAddressPublished = ({ publish }: Pick<ReturnType<typeof buildOdwUpdateCase>, 'publish'>) => {
			assert.strictEqual(publish.mock.calls.filter((call: any) => call.arguments[0] === 'address').length, 0);
		};

		it('should not publish an address create to ODW when a child reuses its parent address', async () => {
			const address = makeAddress('shared-address');
			const child = {
				id: 'child-case-id',
				reference: 'CROWN/2026/0000001',
				siteAddressId: null,
				SiteAddress: null,
				linkedParentId: 'parent-case-id',
				ParentCrownDevelopment: {
					id: 'parent-case-id',
					reference: 'CROWN/2026/0000002',
					siteAddressId: address.id,
					SiteAddress: address
				},
				ChildrenCrownDevelopment: []
			};
			const odw = buildOdwUpdateCase({
				before: child,
				after: { ...child, siteAddressId: address.id, SiteAddress: address },
				db: {
					address: { update: mock.fn(() => address) },
					crownDevelopment: {
						findMany: mock.fn(() => [child, child.ParentCrownDevelopment])
					}
				}
			});

			await odw.updateCase(
				makeSaveParams(buildMockReq({ params: { id: child.id } }), buildMockRes(), {
					answers: siteAddressAnswers(address)
				})
			);

			assertNoAddressPublished(odw);
		});

		it('should not publish existing organisation or contact addresses to ODW when linking a parent agent', async () => {
			const address = makeAddress('existing-agent-address', { line1: '123 Agent Street' });
			const agentLink = {
				role: ORGANISATION_ROLES_ID.AGENT,
				organisationId: 'agent-org',
				Organisation: {
					id: 'agent-org',
					name: 'Existing agent',
					addressId: address.id,
					Address: address,
					OrganisationToContact: [{ Contact: { id: 'contact-1', Address: { ...address, id: 'contact-address' } } }]
				}
			};
			const before = {
				id: 'child-case-id',
				reference: 'CROWN/2026/0000001',
				linkedParentId: 'parent-case-id',
				Organisations: []
			};
			const parent = {
				id: 'parent-case-id',
				reference: 'CROWN/2026/0000002',
				Organisations: [agentLink]
			};
			const after = { ...before, Organisations: [agentLink] };
			const odw = buildOdwUpdateCase({
				before,
				after,
				db: {
					organisation: { create: mock.fn(), update: mock.fn() },
					crownDevelopmentToOrganisation: { create: mock.fn() },
					crownDevelopment: {
						findMany: mock.fn((_args: Prisma.CrownDevelopmentFindManyArgs) => [before, parent])
					}
				}
			});
			await odw.updateCase(
				makeSaveParams(buildMockReq({ params: { id: before.id } }), buildMockRes(), {
					answers: { agentOrganisationName: 'Renamed agent' }
				})
			);

			assertNoAddressPublished(odw);
		});

		const makeNewSharedSiteAddressSave = () => {
			const address = makeAddress('new-address-1', {
				line1: '789 New Street',
				line2: 'Floor 2',
				townCity: 'Birmingham',
				county: 'West Midlands',
				postcode: 'B1 1AA'
			});
			const before = {
				id: 'parent-case-id',
				reference: 'CROWN/2026/0000001',
				siteAddressId: null,
				SiteAddress: null,
				ChildrenCrownDevelopment: [{ id: 'child-case-id', siteAddressId: null }],
				Organisations: []
			};
			const after = { ...before, SiteAddress: address };
			const odw = buildOdwUpdateCase({
				before,
				after,
				db: {
					address: { create: mock.fn(() => address) },
					crownDevelopment: {
						findMany: mock.fn(() => [before, { id: 'child-case-id', SiteAddress: null }])
					}
				}
			});
			const save = () =>
				odw.updateCase(
					makeSaveParams(buildMockReq({ params: { id: before.id } }), buildMockRes({ siteAddressId: null }), {
						answers: siteAddressAnswers(address)
					})
				);

			return { ...odw, save };
		};

		it('should publish the new shared site address to ODW after the transaction commits', async () => {
			const timeline: string[] = [];
			const { save, publish, mockDb } = makeNewSharedSiteAddressSave();
			const originalFindUnique = mockDb.crownDevelopment.findUnique;
			mockDb.crownDevelopment.findUnique = mock.fn((args: any) => {
				if (args.include?.Lpa?.select) {
					return { ...casePayload(args.where.id), SiteAddress: makeAddress('new-address-1') };
				}
				return originalFindUnique(args);
			});
			mockDb.crownDevelopment.findMany = mock.fn(() => []);
			publish.mock.mockImplementation(async (key: string) => {
				timeline.push(key);
			});
			mockDb.$transaction.mock.mockImplementation(async (callback: any) => {
				const result = await callback(mockDb);
				timeline.push('committed');
				return result;
			});

			await save();

			assert.deepStrictEqual(timeline, ['committed', 'address', 'crown-development', 'crown-development']);
			assert.strictEqual(publish.mock.calls[0].arguments[0], 'address');
			assert.strictEqual(publish.mock.calls[0].arguments[1].address.id, 'new-address-1');
			assert.strictEqual(publish.mock.calls[0].arguments[2], 'create');
		});

		it('should publish all cases sharing an updated site address to ODW without creating an address event', async () => {
			const address = makeAddress('address-1', { line1: 'Old' });
			const before = ['case-1', 'case-2'].map((id) => ({
				...casePayload(id),
				siteAddressId: address.id,
				SiteAddress: address
			}));
			const after = before.map((item) => ({ ...item, SiteAddress: { ...address, line1: 'New' } }));
			const db = {
				crownDevelopment: {
					findUnique: mock.fn(({ where, include }: any) => {
						if (include?.Lpa?.select) return after.find((item) => item.id === where.id);
						if (include?.SiteAddress) return after[0];
						return { ...before[0], ChildrenCrownDevelopment: [] };
					}),
					findMany: mock.fn(async () => before),
					update: mock.fn(async () => ({}))
				},
				$transaction: mock.fn(async (callback: any) => callback(db))
			};
			const odwPublisher = { publish: mock.fn(async () => {}) };
			const update = buildUpdateCase({ db, logger: mockLogger(), odwPublisher, isAuditLive: false });
			await update(
				makeSaveParams(buildMockReq(), buildMockRes(), {
					answers: siteAddressAnswers({ ...address, line1: 'New' })
				})
			);
			assert.deepStrictEqual(
				odwPublisher.publish.mock.calls.map((call: any) => [call.arguments[0], call.arguments[1].id]),
				[
					['crown-development', 'case-1'],
					['crown-development', 'case-2']
				]
			);
		});

		it('should not publish the new shared site address to ODW when the transaction rolls back', async () => {
			const { save, publish, mockDb } = makeNewSharedSiteAddressSave();
			mockDb.$transaction.mock.mockImplementation(async (callback: any) => {
				await callback(mockDb);
				throw new Error('Commit failed');
			});

			await assert.rejects(save, /Commit failed/);

			assert.strictEqual(publish.mock.callCount(), 0);
		});

		it('should publish a new address to ODW for an existing agent after the transaction commits', async () => {
			const address = makeAddress('new-agent-address', { line2: '', county: '' });
			const agentLink = {
				role: ORGANISATION_ROLES_ID.AGENT,
				organisationId: 'agent-org',
				Organisation: {
					id: 'agent-org',
					name: 'Existing agent',
					addressId: null,
					Address: null,
					OrganisationToContact: []
				}
			};
			const before = {
				id: 'case-id',
				reference: 'CROWN/2026/0000001',
				ChildrenCrownDevelopment: [],
				Organisations: [agentLink]
			};
			const timeline: string[] = [];
			let addressCreated = false;
			const logger = mockLogger();
			const publish = mock.fn(async () => {
				timeline.push('published');
			});
			const mockDb = {
				$transaction: mock.fn(),
				organisation: {
					update: mock.fn((args: Prisma.OrganisationUpdateArgs) => {
						assert.deepStrictEqual(args.where, { id: 'agent-org' });
						const addressUpdate = args.data.Address;
						assert.ok(addressUpdate?.upsert);
						assert.deepStrictEqual(addressUpdate.upsert.create, {
							line1: address.line1,
							line2: address.line2,
							townCity: address.townCity,
							county: address.county,
							postcode: address.postcode
						});
						addressCreated = true;
						timeline.push('updated');
					})
				},
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn((args: Prisma.CrownDevelopmentFindUniqueArgs) => {
						const organisations = args.include?.Organisations;
						const organisation = typeof organisations === 'object' && organisations.include?.Organisation;
						const includesAddress = typeof organisation === 'object' && organisation.include?.Address === true;
						if (!addressCreated || !includesAddress) return before;
						return {
							...before,
							Organisations: [
								{ ...agentLink, Organisation: { ...agentLink.Organisation, addressId: address.id, Address: address } }
							]
						};
					})
				}
			};
			mockDb.$transaction.mock.mockImplementation(async (callback: any) => {
				const result = await callback(mockDb);
				timeline.push('committed');
				return result;
			});
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				odwPublisher: { isLive: true, publish },
				isAuditLive: false
			});

			await updateCase(
				makeSaveParams(buildMockReq({ params: { id: before.id } }), buildMockRes(), {
					answers: { agentOrganisationAddress: siteAddressAnswers(address).siteAddress }
				})
			);

			assert.strictEqual(mockDb.organisation.update.mock.callCount(), 1);
			assert.strictEqual(mockDb.crownDevelopment.findUnique.mock.callCount(), 3);
			assert.deepStrictEqual(timeline.slice(0, 3), ['updated', 'committed', 'published']);
			assert.deepStrictEqual(publish.mock.calls[0].arguments, [
				'address',
				{
					address,
					caseId: before.id,
					caseReference: before.reference,
					caseType: 'Crown Development Application',
					addressType: 'organisation'
				},
				'create'
			]);
		});

		it('should not refetch the case for ODW address events on a scalar-only edit', async () => {
			const before = {
				id: 'case-id',
				reference: 'CROWN/2026/0000001',
				siteAddressId: null,
				SiteAddress: null,
				ChildrenCrownDevelopment: []
			};
			const odw = buildOdwUpdateCase({ before, after: before, db: { crownDevelopment: {} } });

			await odw.updateCase(
				makeSaveParams(buildMockReq({ params: { id: before.id } }), buildMockRes(), {
					answers: { lpaReference: 'LPA-123' }
				})
			);

			assert.strictEqual(odw.mockDb.crownDevelopment.findUnique.mock.callCount(), 2);
			assertNoAddressPublished(odw);
		});

		it('should retain linked organisation planning reads when updating a linked case', async () => {
			const logger = mockLogger();
			const publish = mock.fn(async () => {});
			const before = {
				id: 'case-1',
				linkedParentId: 'parent-case-1',
				ChildrenCrownDevelopment: [],
				Organisations: []
			};
			const mockDb = {
				$transaction: mock.fn(),
				organisation: { create: mock.fn(() => ({ id: 'agent-org' })) },
				crownDevelopmentToOrganisation: { create: mock.fn() },
				crownDevelopment: {
					findUnique: mock.fn(() => before),
					findMany: mock.fn(() => [before, { id: 'parent-case-1', Organisations: [] }]),
					update: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				odwPublisher: { publish },
				isAuditLive: false
			});

			await updateCase(
				makeSaveParams(buildMockReq(), buildMockRes(), {
					answers: { agentOrganisationName: 'New agent' }
				})
			);

			assert.strictEqual(mockDb.crownDevelopment.findUnique.mock.callCount(), 4);
			assert.strictEqual(mockDb.crownDevelopment.findMany.mock.callCount(), 2);
			assert.strictEqual(mockDb.organisation.create.mock.callCount(), 1);
			assert.strictEqual(mockDb.crownDevelopmentToOrganisation.create.mock.callCount(), 2);
			assert.strictEqual(publish.mock.calls.filter((call: any) => call.arguments[0] === 'address').length, 0);
		});

		it('should update site address normally for a single case without linked cases', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({
						id: 'single-case-id',
						siteAddressId: 'existing-address-1',
						linkedParentId: null,
						ChildrenCrownDevelopment: [],
						Organisations: []
					}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq({ params: { id: 'single-case-id' } });
			const mockRes = buildMockRes();
			const data = {
				answers: {
					siteAddress: {
						addressLine1: 'Single Case Address',
						addressLine2: '',
						townCity: 'Bristol',
						county: '',
						postcode: 'BS1 1AA'
					}
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));

			// Should update only the single case (normal behavior)
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(updateArg.where?.id, 'single-case-id');
			// For single cases, the address upsert is handled in the normal way (nested in the case update)
			assert.ok(updateArg.data?.SiteAddress?.upsert);
		});

		it('should fetch case data from the journey for relation IDs', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {}
					},
					originalAnswers: {
						eventId: 'event-1',
						procedureId: APPLICATION_PROCEDURE_ID.INQUIRY
					}
				}
			};
			const data = {
				answers: {
					inquiryVenue: 'some place'
				}
			};
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].updated, true);
			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(updateArg.where?.id, 'case-1');
			assert.strictEqual(updateArg.data?.Event?.upsert?.where?.id, 'event-1');
			assert.strictEqual(updateArg.data?.Event?.upsert?.create.venue, 'some place');
		});
		it('should dispatch Lpa Acknowledge Receipt Of Questionnaire Notification with site address', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteAddressId: 'address-1',
						SiteAddress: { line1: '4 the street', line2: 'town', postcode: 'wc1w 1bw' },
						Lpa: { email: 'test@email.com' }
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendLpaAcknowledgeReceiptOfQuestionnaire: mock.fn()
			};
			const publishedAfterUpdates: number[] = [];
			const odwPublisher = {
				publish: mock.fn(async () => publishedAfterUpdates.push(mockDb.crownDevelopment.update.mock.callCount()))
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				odwPublisher,
				notifyClient: mockNotifyClient,
				portalBaseUrl: 'https://test.com'
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							lpaQuestionnaireReceivedEmailSent: false
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					lpaQuestionnaireReceivedDate: date
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks(); // Allow fire-and-forget notification to complete

			// 2 updates: main case update + background flag update after notification succeeds
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);
			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].updated, true);

			// Main update should have the date but NOT the flag (flag is set after notification succeeds)
			const mainUpdateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(mainUpdateArg.where?.id, 'case-1');
			assert.strictEqual(mainUpdateArg.data?.lpaQuestionnaireReceivedDate, date);
			assert.strictEqual(mainUpdateArg.data?.lpaQuestionnaireReceivedEmailSent, undefined);

			// Background flag update
			const flagUpdateArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(flagUpdateArg.where?.id, 'case-1');
			assert.strictEqual(flagUpdateArg.data?.lpaQuestionnaireReceivedEmailSent, true);
			assert.deepStrictEqual(publishedAfterUpdates, [1, 2]);

			assert.strictEqual(mockNotifyClient.sendLpaAcknowledgeReceiptOfQuestionnaire.mock.callCount(), 1);
			assert.deepStrictEqual(mockNotifyClient.sendLpaAcknowledgeReceiptOfQuestionnaire.mock.calls[0].arguments, [
				'test@email.com',
				{
					reference: 'CROWN/2025/0000001',
					applicationDescription: 'a big project',
					siteAddress: '4 the street, town, wc1w 1bw',
					lpaQuestionnaireReceivedDate: '2 Jan 2025',
					frontOfficeLink: 'https://test.com/applications'
				}
			]);
		});
		it('should dispatch Lpa Acknowledge Receipt Of Questionnaire Notification with northing/easting', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteNorthing: '123456',
						siteEasting: '654321',
						Lpa: { email: 'test@email.com' }
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendLpaAcknowledgeReceiptOfQuestionnaire: mock.fn()
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient,
				portalBaseUrl: 'https://test.com'
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							lpaQuestionnaireReceivedEmailSent: false
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					lpaQuestionnaireReceivedDate: date
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks(); // Allow fire-and-forget notification to complete

			// 2 updates: main case update + background flag update after notification succeeds
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);
			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].updated, true);

			// Main update should have the date but NOT the flag
			const mainUpdateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(mainUpdateArg.where?.id, 'case-1');
			assert.strictEqual(mainUpdateArg.data?.lpaQuestionnaireReceivedDate, date);
			assert.strictEqual(mainUpdateArg.data?.lpaQuestionnaireReceivedEmailSent, undefined);

			// Background flag update
			const flagUpdateArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(flagUpdateArg.where?.id, 'case-1');
			assert.strictEqual(flagUpdateArg.data?.lpaQuestionnaireReceivedEmailSent, true);

			assert.strictEqual(mockNotifyClient.sendLpaAcknowledgeReceiptOfQuestionnaire.mock.callCount(), 1);
			assert.deepStrictEqual(mockNotifyClient.sendLpaAcknowledgeReceiptOfQuestionnaire.mock.calls[0].arguments, [
				'test@email.com',
				{
					reference: 'CROWN/2025/0000001',
					applicationDescription: 'a big project',
					siteAddress: 'Easting: 654321 , Northing: 123456',
					lpaQuestionnaireReceivedDate: '2 Jan 2025',
					frontOfficeLink: 'https://test.com/applications'
				}
			]);
		});
		it('should log error if lpa notification dispatch fails', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteNorthing: '123456',
						siteEasting: '654321',
						Lpa: { email: 'test@email.com' }
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendLpaAcknowledgeReceiptOfQuestionnaire: mock.fn(() => {
					throw new Error('Exception error');
				})
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient,
				portalBaseUrl: 'https://test.com'
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							lpaQuestionnaireReceivedEmailSent: false
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					lpaQuestionnaireReceivedDate: date
				}
			};

			// Should not throw - errors are logged in background
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks();

			// Verify the database update still happened
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);

			// Verify error was logged (multiple logs expected: from notification.js and fireAndForget)
			assert.ok(logger.error.mock.callCount() >= 1, 'Expected at least one error log');
		});
		it('should dispatch Application Received Date Notification with fee', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteAddressId: 'address-1',
						hasApplicationFee: true,
						applicationFee: new Prisma.Decimal('1100'),
						SiteAddress: { line1: '4 the street', line2: 'town', postcode: 'wc1w 1bw' },
						Lpa: { email: 'test@email.com' },
						Organisations: [
							{
								organisationId: 'org-1',
								role: 'applicant',
								Organisation: {
									id: 'org-1',
									OrganisationToContact: [
										{
											Contact: { id: 'c1', email: 'test@email.com', firstName: 'Test', lastName: 'User' }
										}
									]
								}
							}
						]
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendApplicationReceivedNotificationToMany: mock.fn()
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient
			});

			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							applicationReceivedDateEmailSent: false,
							siteAddressId: 'address-1',
							hasApplicationFee: BOOLEAN_OPTIONS.YES
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					applicationReceivedDate: date
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks(); // Allow fire-and-forget notification to complete

			// 2 updates: main case update + background flag update after notification succeeds
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);
			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].updated, true);

			// Main update should have the date but NOT the flag
			const mainUpdateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(mainUpdateArg.where?.id, 'case-1');
			assert.strictEqual(mainUpdateArg.data?.applicationReceivedDate, date);
			assert.strictEqual(mainUpdateArg.data?.applicationReceivedDateEmailSent, undefined);

			// Background flag update
			const flagUpdateArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(flagUpdateArg.where?.id, 'case-1');
			assert.strictEqual(flagUpdateArg.data?.applicationReceivedDateEmailSent, true);

			assert.strictEqual(mockNotifyClient.sendApplicationReceivedNotificationToMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockNotifyClient.sendApplicationReceivedNotificationToMany.mock.calls[0].arguments, [
				['test@email.com'],
				{
					reference: 'CROWN/2025/0000001',
					applicationDescription: 'a big project',
					siteAddress: '4 the street, town, wc1w 1bw',
					applicationReceivedDate: '2 Jan 2025',
					fee: '1100.00'
				},
				true
			]);
		});
		it('should dispatch Application Received Date Notification without fee', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteNorthing: '123456',
						siteEasting: '654321',
						hasApplicationFee: false,
						Lpa: { email: 'test@email.com' },
						Organisations: [
							{
								organisationId: 'org-1',
								role: 'applicant',
								Organisation: {
									id: 'org-1',
									OrganisationToContact: [
										{
											Contact: { id: 'c1', email: 'test@email.com', firstName: 'Test', lastName: 'User' }
										}
									]
								}
							}
						]
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendApplicationReceivedNotificationToMany: mock.fn()
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							applicationReceivedDateEmailSent: false,
							siteNorthing: '123456',
							siteEasting: '654321',
							hasApplicationFee: BOOLEAN_OPTIONS.YES
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					applicationReceivedDate: date
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks(); // Allow fire-and-forget notification to complete

			// 2 updates: main case update + background flag update after notification succeeds
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);
			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].updated, true);

			// Main update should have the date but NOT the flag
			const mainUpdateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(mainUpdateArg.where?.id, 'case-1');
			assert.strictEqual(mainUpdateArg.data?.applicationReceivedDate, date);
			assert.strictEqual(mainUpdateArg.data?.applicationReceivedDateEmailSent, undefined);

			// Background flag update
			const flagUpdateArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(flagUpdateArg.where?.id, 'case-1');
			assert.strictEqual(flagUpdateArg.data?.applicationReceivedDateEmailSent, true);

			assert.strictEqual(mockNotifyClient.sendApplicationReceivedNotificationToMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockNotifyClient.sendApplicationReceivedNotificationToMany.mock.calls[0].arguments, [
				['test@email.com'],
				{
					reference: 'CROWN/2025/0000001',
					applicationDescription: 'a big project',
					siteAddress: 'Easting: 654321 , Northing: 123456',
					applicationReceivedDate: '2 Jan 2025',
					fee: ''
				},
				false
			]);
		});
		it('should throw error if site address, coordinates and fee are not set on the case', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(),
					update: mock.fn()
				}
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					applicationReceivedDate: date
				}
			};

			await assert.rejects(
				() => updateCase(makeSaveParams(mockReq, mockRes, data)),
				(err) => {
					assert.strictEqual((err as any).name, 'Error');
					assert.strictEqual((err as any).errorSummary.length, 3);
					assert.strictEqual((err as any).errorSummary[0].text, 'Enter the site address');
					assert.strictEqual((err as any).errorSummary[0].href, '/cases/case-1/overview/site-address');
					assert.strictEqual((err as any).errorSummary[1].text, 'Enter the site coordinates');
					assert.strictEqual((err as any).errorSummary[1].href, '/cases/case-1/overview/site-coordinates');
					assert.strictEqual(
						(err as any).errorSummary[2].text,
						'Confirm whether there is an application fee, and enter the amount if applicable'
					);
					assert.strictEqual((err as any).errorSummary[2].href, '/cases/case-1/fee/fee-amount');
					return true;
				}
			);
		});
		it('should throw error if site address and coordinates are not set on the case', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(),
					update: mock.fn()
				}
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							applicationReceivedDateEmailSent: false,
							hasApplicationFee: BOOLEAN_OPTIONS.NO
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					applicationReceivedDate: date
				}
			};

			await assert.rejects(
				() => updateCase(makeSaveParams(mockReq, mockRes, data)),
				(err) => {
					assert.strictEqual((err as any).name, 'Error');
					assert.strictEqual((err as any).errorSummary.length, 2);
					assert.strictEqual((err as any).errorSummary[0].text, 'Enter the site address');
					assert.strictEqual((err as any).errorSummary[1].text, 'Enter the site coordinates');
					return true;
				}
			);
		});
		it('should throw error if site address and coordinates are not set on the case', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(),
					update: mock.fn()
				}
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							applicationReceivedDateEmailSent: false,
							siteAddressId: 'address-id-1'
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					applicationReceivedDate: date
				}
			};

			await assert.rejects(
				() => updateCase(makeSaveParams(mockReq, mockRes, data)),
				(err) => {
					assert.strictEqual((err as any).name, 'Error');
					assert.strictEqual((err as any).errorSummary.length, 1);
					assert.strictEqual(
						(err as any).errorSummary[0].text,
						'Confirm whether there is an application fee, and enter the amount if applicable'
					);
					return true;
				}
			);
		});
		it('should log error if Application Received Date Notification fails', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteNorthing: '123456',
						siteEasting: '654321',
						hasApplicationFee: false,
						Lpa: { email: 'test@email.com' }
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendApplicationReceivedNotificationToMany: mock.fn(() => {
					throw new Error('Exception error');
				})
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							applicationReceivedDateEmailSent: false,
							siteNorthing: '123456',
							siteEasting: '654321',
							hasApplicationFee: BOOLEAN_OPTIONS.YES
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					applicationReceivedDate: date
				}
			};

			// Should not throw - errors are logged in background
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks();

			// Verify the database update still happened
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);

			// Verify error was logged (multiple logs expected)
			assert.ok(logger.error.mock.callCount() >= 1, 'Expected at least one error log');
		});
		it('should dispatch Application not of national importance Notification', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteNorthing: '123456',
						siteEasting: '654321',
						hasAgent: 'yes', // Important: indicates there's an agent
						Organisations: [
							{
								organisationId: 'org-1',
								role: 'agent',
								Organisation: {
									id: 'org-1',
									OrganisationToContact: [
										{
											Contact: { id: 'c1', email: 'agent@email.com', firstName: 'Agent', lastName: 'User' }
										}
									]
								}
							}
						]
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendApplicationNotOfNationalImportanceNotificationToMany: mock.fn()
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							notNationallyImportantEmailSent: false
						}
					}
				}
			};
			const date = new Date('2025-01-02');
			const data = {
				answers: {
					turnedAwayDate: date
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks(); // Allow fire-and-forget notification to complete

			// 2 updates: main case update + background flag update after notification succeeds
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);
			assert.strictEqual((mockReq.session as any)?.cases?.['case-1'].updated, true);

			// Main update should have the date but NOT the flag
			const mainUpdateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(mainUpdateArg.where?.id, 'case-1');
			assert.strictEqual(mainUpdateArg.data?.turnedAwayDate, date);
			assert.strictEqual(mainUpdateArg.data?.notNationallyImportantEmailSent, undefined);

			// Background flag update
			const flagUpdateArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(flagUpdateArg.where?.id, 'case-1');
			assert.strictEqual(flagUpdateArg.data?.notNationallyImportantEmailSent, true);

			assert.strictEqual(mockNotifyClient.sendApplicationNotOfNationalImportanceNotificationToMany.mock.callCount(), 1);
			assert.deepStrictEqual(
				mockNotifyClient.sendApplicationNotOfNationalImportanceNotificationToMany.mock.calls[0].arguments,
				[
					['agent@email.com'],
					{
						reference: 'CROWN/2025/0000001',
						applicationDescription: 'a big project',
						siteAddress: 'Easting: 654321 , Northing: 123456'
					}
				]
			);
		});
		it('should log error if Application not of national importance Notification fails', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						siteNorthing: '123456',
						siteEasting: '654321'
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendApplicationNotOfNationalImportanceNotificationToMany: mock.fn(() => {
					throw new Error('Exception error');
				})
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							notNationallyImportantEmailSent: false
						}
					}
				}
			};
			const date = new Date('2025-01-02');

			const data = {
				answers: {
					turnedAwayDate: date
				}
			};

			// Should not throw - errors are logged in background
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks();

			// Verify the database update still happened
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);

			// Verify error was logged (multiple logs expected)
			assert.ok(logger.error.mock.callCount() >= 1, 'Expected at least one error log');
		});
		it('should not throw Prisma errors', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => {
						throw new Prisma.PrismaClientKnownRequestError('Error', { code: 'E101', clientVersion: '' });
					})
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			const data = {
				answers: {
					description: 'My new application description'
				}
			};
			await assert.rejects(
				() => updateCase(makeSaveParams(mockReq, mockRes, data)),
				(err) => {
					assert.strictEqual((err as any).name, 'Error');
					assert.strictEqual((err as any).message, 'Error updating case (E101)');
					return true;
				}
			);
		});
		it('should clear answer if clearAnswer is true', async (context) => {
			context.mock.timers.enable({ apis: ['Date'], now: new Date('2025-01-01T03:24:00.000Z') });
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger }, true);
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();

			const data = {
				answers: {
					siteNorthing: '000123'
				}
			};
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(updateArg.where?.id, 'case-1');
			assert.strictEqual(updateArg.data.siteNorthing, null);
		});
		it('should delete save key if key is not clearable and clearAnswer is true', async (context) => {
			context.mock.timers.enable({ apis: ['Date'], now: new Date('2025-01-01T03:24:00.000Z') });
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger }, true);
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();

			const data = {
				answers: {
					description: 'the description'
				}
			};
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 0);
		});

		it('should clear event date field and pass null to Event upsert when clearAnswer is true', async (context) => {
			context.mock.timers.enable({ apis: ['Date'], now: new Date('2025-01-01T03:24:00.000Z') });
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					update: mock.fn(),
					findUnique: mock.fn(() => ({
						procedureId: APPLICATION_PROCEDURE_ID.HEARING,
						eventId: 'event-1',
						Event: { date: new Date('2025-02-15'), venue: 'test venue' }
					}))
				}
			};
			makeTransactionInteractive(mockDb);
			const updateCase = buildUpdateCase({ db: mockDb, logger }, true);
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {}
					},
					originalAnswers: {
						eventId: 'event-1',
						procedureId: APPLICATION_PROCEDURE_ID.HEARING
					}
				}
			};

			const data = {
				answers: {
					hearingDate: new Date('2025-02-15')
				}
			};
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(updateArg.where?.id, 'case-1');
			assert.strictEqual(updateArg.data?.Event?.upsert?.update?.date, null);
		});

		it('should log error if LPA Questionnaire Sent Notification fails', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						Lpa: { email: 'test@email.com' }
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendLpaQuestionnaireNotification: mock.fn(() => {
					throw new Error('Notification error');
				})
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient,
				portalBaseUrl: 'https://test.com'
			});
			const mockReq = buildMockReq();
			const mockRes = {
				locals: {
					journeyResponse: {
						answers: {
							lpaQuestionnaireSpecialEmailSent: false
						}
					}
				}
			};
			const data = {
				answers: {
					lpaQuestionnaireSentDate: new Date('2025-01-02')
				}
			};

			// Should not throw - errors are logged in background
			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks();

			// Verify the database update still happened (only main update - flag NOT set since notification failed)
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);
			const updateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			// Flag should NOT be in main update - it's only set after successful notification
			assert.strictEqual(updateArg.data?.lpaQuestionnaireSpecialEmailSent, undefined);

			// Verify error was logged (multiple logs expected)
			assert.ok(logger.error.mock.callCount() >= 1, 'Expected at least one error log');
		});
		it('should send LPA Questionnaire Sent Notification and update', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						reference: 'CROWN/2025/0000001',
						description: 'a big project',
						Lpa: { email: 'test@email.com' }
					})),
					update: mock.fn()
				}
			};
			makeTransactionInteractive(mockDb);
			const mockNotifyClient = {
				sendLpaQuestionnaireNotification: mock.fn()
			};
			const updateCase = buildUpdateCase({
				db: mockDb,
				logger,
				notifyClient: mockNotifyClient
			});
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			const data = {
				answers: {
					lpaQuestionnaireSentDate: new Date('2025-01-02')
				}
			};

			await updateCase(makeSaveParams(mockReq, mockRes, data));
			await flushMicrotasks(); // Allow fire-and-forget notification to complete

			// 2 updates: main case update + background flag update after notification succeeds
			assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 2);
			assert.strictEqual(mockNotifyClient.sendLpaQuestionnaireNotification.mock.callCount(), 1);

			// Main update should NOT have the flag
			const mainUpdateArg = (mockDb.crownDevelopment.update.mock.calls[0] as any).arguments[0];
			assert.strictEqual(mainUpdateArg.data?.lpaQuestionnaireSpecialEmailSent, undefined);

			// Background flag update should have the flag
			const flagUpdateArg = (mockDb.crownDevelopment.update.mock.calls[1] as any).arguments[0];
			assert.strictEqual(flagUpdateArg.where?.id, 'case-1');
			assert.strictEqual(flagUpdateArg.data?.lpaQuestionnaireSpecialEmailSent, true);
		});

		it('should update shared agent organisation once and link it to both cases when updating linked cases', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				organisation: {
					create: mock.fn(() => ({ id: 'org-created' })),
					update: mock.fn(() => ({ kind: 'organisation.update' }))
				},
				contact: {
					update: mock.fn(() => ({ kind: 'contact.update' })),
					create: mock.fn(() => ({ id: 'created-contact-id' })),
					deleteMany: mock.fn(() => ({ count: 1 }))
				},
				crownDevelopmentToOrganisation: {
					create: mock.fn((args) => args)
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						linkedParentId: 'linked-parent-1',
						ChildrenCrownDevelopment: [],
						Organisations: []
					})),
					findMany: mock.fn(() =>
						Promise.resolve([
							{
								id: 'case-1',
								Organisations: [
									{
										role: 'agent',
										organisationId: 'shared-agent-org-1',
										Organisation: { id: 'shared-agent-org-1', addressId: 'addr-1', Address: { id: 'addr-1' } }
									}
								]
							},
							{
								id: 'linked-parent-1',
								Organisations: []
							}
						])
					),
					update: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger, notifyClient: {} });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			await updateCase(
				makeSaveParams(mockReq, mockRes, {
					answers: { agentOrganisationName: 'Updated Agent Org' }
				})
			);

			assert.strictEqual(mockDb.organisation.update.mock.callCount(), 1);
			assert.deepStrictEqual((mockDb.organisation.update.mock.calls[0] as any).arguments[0].where, {
				id: 'shared-agent-org-1'
			});
			assert.deepStrictEqual((mockDb.organisation.update.mock.calls[0] as any).arguments[0].data, {
				name: 'Updated Agent Org'
			});

			assert.strictEqual(mockDb.crownDevelopmentToOrganisation.create.mock.callCount(), 1);
			assert.deepStrictEqual((mockDb.crownDevelopmentToOrganisation.create.mock.calls[0] as any).arguments[0].data, {
				crownDevelopmentId: 'linked-parent-1',
				organisationId: 'shared-agent-org-1',
				role: ORGANISATION_ROLES_ID.AGENT
			});
		});

		it('should create a shared agent organisation once then link it to both cases when updating linked cases', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				organisation: {
					create: mock.fn(() => ({ id: 'new-agent-org-1' })),
					update: mock.fn(() => ({ kind: 'organisation.update' }))
				},
				contact: {
					update: mock.fn(() => ({ kind: 'contact.update' })),
					create: mock.fn(() => ({ id: 'created-contact-id' })),
					deleteMany: mock.fn(() => ({ count: 1 }))
				},
				crownDevelopmentToOrganisation: {
					create: mock.fn((args) => args)
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						linkedParentId: 'linked-parent-1',
						ChildrenCrownDevelopment: [],
						Organisations: []
					})),
					findMany: mock.fn(() =>
						Promise.resolve([
							{ id: 'case-1', Organisations: [] },
							{ id: 'linked-parent-1', Organisations: [] }
						])
					),
					update: mock.fn(() => ({}))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger, notifyClient: {} });
			const mockReq = buildMockReq();
			const mockRes = buildMockRes();
			await updateCase(
				makeSaveParams(mockReq, mockRes, {
					answers: { agentOrganisationName: 'New Shared Agent Org' }
				})
			);

			assert.strictEqual(mockDb.organisation.create.mock.callCount(), 1);
			assert.strictEqual(
				(mockDb.organisation.create.mock.calls[0] as any).arguments[0].data?.name,
				'New Shared Agent Org'
			);

			assert.strictEqual(mockDb.crownDevelopmentToOrganisation.create.mock.callCount(), 2);
			const linkCalls = mockDb.crownDevelopmentToOrganisation.create.mock.calls.map((c) => c.arguments[0].data);
			assert.deepStrictEqual(linkCalls.map((d) => d.crownDevelopmentId).sort(), ['case-1', 'linked-parent-1'].sort());
			linkCalls.forEach((d) => {
				assert.strictEqual(d.organisationId, 'new-agent-org-1');
				assert.strictEqual(d.role, ORGANISATION_ROLES_ID.AGENT);
			});
		});

		it('should delete agent contacts and organisation when hasAgent is changed from yes to no', async () => {
			const logger = mockLogger();
			const mockDb = {
				$transaction: mock.fn(() => Promise.resolve()),
				address: {
					deleteMany: mock.fn(() => ({ count: 1 }))
				},
				organisation: {
					create: mock.fn(() => ({ id: 'org-created' })),
					update: mock.fn(() => ({ kind: 'organisation.update' })),
					deleteMany: mock.fn(() => ({ count: 1 }))
				},
				contact: {
					update: mock.fn(() => ({ kind: 'contact.update' })),
					create: mock.fn(() => ({ id: 'created-contact-id' })),
					deleteMany: mock.fn(() => ({ count: 1 }))
				},
				organisationToContact: {
					create: mock.fn(() => ({ id: 'created-join-id' })),
					delete: mock.fn(() => ({ id: 'deleted-join-id' }))
				},
				crownDevelopmentToOrganisation: {
					create: mock.fn((args) => args),
					deleteMany: mock.fn(() => ({ count: 2 }))
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						hasAgent: true,
						linkedParentId: 'parent-case-1',
						ChildrenCrownDevelopment: [],
						Organisations: [
							{
								id: 'rel-agent-1',
								role: ORGANISATION_ROLES_ID.AGENT,
								organisationId: 'agent-org-1',
								Organisation: {
									id: 'agent-org-1',
									addressId: 'agent-address-1',
									OrganisationToContact: [{ id: 'join-1', Contact: { id: 'contact-1' } }]
								}
							}
						]
					})),
					findMany: mock.fn(() => [
						{
							id: 'case-1',
							Organisations: [
								{
									id: 'rel-agent-1',
									role: ORGANISATION_ROLES_ID.AGENT,
									organisationId: 'agent-org-1',
									Organisation: {
										id: 'agent-org-1',
										addressId: 'agent-address-1',
										OrganisationToContact: [{ id: 'join-1', Contact: { id: 'contact-1' } }]
									}
								}
							]
						},
						{
							id: 'parent-case-1',
							Organisations: [
								{
									id: 'rel-agent-2',
									role: ORGANISATION_ROLES_ID.AGENT,
									organisationId: 'agent-org-1',
									Organisation: {
										id: 'agent-org-1',
										OrganisationToContact: [{ id: 'join-1', Contact: { id: 'contact-1' } }]
									}
								}
							]
						}
					]),
					update: mock.fn(() => ({ kind: 'crownDevelopment.update' }))
				}
			};
			makeTransactionInteractive(mockDb);

			const updateCase = buildUpdateCase({ db: mockDb, logger, notifyClient: {} });
			await updateCase(
				makeSaveParams(
					buildMockReq(),
					{ locals: { journeyResponse: { answers: {} }, originalAnswers: {} } },
					{
						answers: { hasAgent: false }
					}
				)
			);

			assert.strictEqual(mockDb.crownDevelopment.findMany.mock.callCount(), 2);
			assert.strictEqual(mockDb.crownDevelopmentToOrganisation.deleteMany.mock.callCount(), 1);
			assert.strictEqual(mockDb.contact.deleteMany.mock.callCount(), 1);
			assert.strictEqual(mockDb.organisation.deleteMany.mock.callCount(), 1);
			assert.strictEqual(mockDb.address.deleteMany.mock.callCount(), 1);
		});
	});

	describe('multi applicant contact updates', () => {
		// Mock CrownDevelopmentToOrganisationRole
		const mockRole = {
			id: 'applicant',
			displayName: 'Applicant'
		};

		// Patch buildDbWithOrgs to include role and Role
		const buildDbWithOrgs = (organisations: any) => {
			const db = {
				$transaction: mock.fn(() => Promise.resolve()),
				contact: {
					update: mock.fn(() => ({ kind: 'contact.update' })),
					create: mock.fn(() => ({ id: 'created-contact-id' }))
				},
				organisationToContact: {
					create: mock.fn(() => ({ id: 'created-join-id' })),
					delete: mock.fn(() => ({ id: 'deleted-join-id' }))
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						linkedParentId: null,
						ChildrenCrownDevelopment: [],
						ParentCrownDevelopment: null,
						Organisations: organisations.map((org: any) => ({
							...org,
							role: mockRole.id,
							Role: mockRole
						}))
					})),
					update: mock.fn(() => ({ kind: 'crownDevelopment.update' }))
				}
			};
			makeTransactionInteractive(db);
			return db;
		};

		const buildReq = () => buildMockReq();

		const buildRes = (originalAnswers: any = {}) => buildMockRes({}, originalAnswers);

		const runUpdateCase = async ({ db, logger, req, res, answers }: any) => {
			const updateCase = buildUpdateCase({ db, logger, notifyClient: {} });
			await updateCase(makeSaveParams(req, res, { answers }));
		};

		it('should update a single existing contact when details have changed', async () => {
			const logger = mockLogger();
			const db = buildDbWithOrgs([
				{
					id: 'rel-1',
					organisationId: 'org-1',
					crownDevelopmentId: 'case-1',
					Organisation: {
						id: 'org-1',
						name: 'Org 1',
						Address: null,
						OrganisationToContact: [
							{
								id: 'join-1',
								Contact: {
									id: 'contact-1',
									firstName: 'Old',
									lastName: 'Name',
									email: 'old@example.com',
									telephoneNumber: null
								}
							},
							{
								id: 'join-2',
								Contact: {
									id: 'contact-2',
									firstName: 'Old2',
									lastName: 'Name2',
									email: 'old2@example.com',
									telephoneNumber: '01234'
								}
							}
						]
					}
				}
			]);

			const req = buildReq();
			const res = buildRes();

			await runUpdateCase({
				db,
				logger,
				req,
				res,
				answers: {
					manageApplicantContactDetails: [
						{
							organisationToContactRelationId: 'join-1',
							id: 'contact-1',
							applicantContactOrganisation: 'org-1',
							organisationToContactRelationIdSelector: 'join-1',
							applicantFirstName: 'New',
							applicantLastName: 'Name',
							applicantContactEmail: 'new@example.com',
							applicantContactTelephoneNumber: '111'
						}
					]
				}
			});

			assert.strictEqual(db.contact.update.mock.callCount(), 1);
			const arg = (db.contact.update.mock.calls[0] as any).arguments[0];
			assert.deepStrictEqual(arg.where, { id: 'contact-1' });
			assert.deepStrictEqual(arg.data, {
				firstName: 'New',
				lastName: 'Name',
				email: 'new@example.com',
				telephoneNumber: '111'
			});
		});

		it('should update multiple existing contacts when their details have changed', async () => {
			const logger = mockLogger();
			const db = buildDbWithOrgs([
				{
					id: 'rel-1',
					organisationId: 'org-1',
					crownDevelopmentId: 'case-1',
					Organisation: {
						id: 'org-1',
						name: 'Org 1',
						Address: null,
						OrganisationToContact: [
							{
								id: 'join-1',
								Contact: {
									id: 'contact-1',
									firstName: 'Old',
									lastName: 'One',
									email: 'old@example.com',
									telephoneNumber: '000'
								}
							}
						]
					}
				},
				{
					id: 'rel-2',
					organisationId: 'org-2',
					crownDevelopmentId: 'case-1',
					Organisation: {
						id: 'org-2',
						name: 'Org 2',
						Address: null,
						OrganisationToContact: [
							{
								id: 'join-2',
								Contact: {
									id: 'contact-2',
									firstName: 'Old',
									lastName: 'Two',
									email: 'two@example.com',
									telephoneNumber: '999'
								}
							}
						]
					}
				}
			]);

			const req = buildReq();
			const res = buildRes();

			await runUpdateCase({
				db,
				logger,
				req,
				res,
				answers: {
					manageApplicantDetails: [
						{
							id: 'org-1',
							organisationRelationId: 'rel-1',
							OrganisationToContactRelationId: 'org-1',
							OrganisationToContact: [{ id: 'join-1', Contact: { id: 'contact-1' } }]
						},
						{
							id: 'org-2',
							organisationRelationId: 'rel-2',
							OrganisationToContactRelationId: 'org-2',
							OrganisationToContact: [{ id: 'join-2', Contact: { id: 'contact-2' } }]
						}
					],
					manageApplicantContactDetails: [
						{
							organisationToContactRelationId: 'join-1',
							id: 'contact-1',
							applicantContactOrganisation: 'org-1',
							organisationToContactRelationIdSelector: 'join-1',
							applicantFirstName: 'New',
							applicantLastName: 'One',
							applicantContactEmail: 'one-new@example.com',
							applicantContactTelephoneNumber: '111'
						},
						{
							organisationToContactRelationId: 'join-2',
							id: 'contact-2',
							applicantContactOrganisation: 'org-2',
							organisationToContactRelationIdSelector: 'join-2',
							applicantFirstName: 'New',
							applicantLastName: 'Two',
							applicantContactEmail: 'two-new@example.com',
							applicantContactTelephoneNumber: '222'
						}
					]
				}
			});

			assert.strictEqual(db.contact.update.mock.callCount(), 2);
			assert.deepStrictEqual((db.contact.update.mock.calls[0] as any).arguments[0].where, { id: 'contact-1' });
			assert.deepStrictEqual((db.contact.update.mock.calls[1] as any).arguments[0].where, { id: 'contact-2' });
		});

		it('should not update an existing contact when no contact fields have changed', async () => {
			const logger = mockLogger();
			const db = {
				$transaction: mock.fn(() => Promise.resolve()),
				contact: {
					update: mock.fn(() => ({ kind: 'contact.update' }))
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({ id: 'case-1' })),
					update: mock.fn(() => ({ kind: 'crownDevelopment.update' }))
				}
			};
			const updateCase = buildUpdateCase({ db, logger, notifyClient: {} });

			const req = buildMockReq();
			const res = buildMockRes(
				{
					manageApplicantDetails: [{ id: 'org-1', organisationRelationId: 'rel-1', organisationName: 'Org 1' }],
					manageApplicantContactDetails: [
						{
							organisationToContactRelationId: 'join-1',
							id: 'contact-1',
							applicantContactOrganisation: 'org-1',
							applicantFirstName: 'Same',
							applicantLastName: 'Same',
							applicantContactEmail: 'same@example.com',
							applicantContactTelephoneNumber: '000'
						}
					]
				},
				{}
			);

			await updateCase(
				makeSaveParams(req, res, {
					answers: {
						manageApplicantDetails: [{ id: 'org-1', organisationRelationId: 'rel-1', organisationName: 'Org 1' }]
					}
				})
			);

			assert.strictEqual(db.contact.update.mock.callCount(), 0);
		});

		it('should not update a contact for new contact entries without organisationToContactRelationId', async () => {
			const logger = mockLogger();
			const db = {
				$transaction: mock.fn(() => Promise.resolve()),
				contact: {
					update: mock.fn(() => ({ kind: 'contact.update' }))
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({ id: 'case-1' })),
					update: mock.fn(() => ({ kind: 'crownDevelopment.update' }))
				}
			};
			const updateCase = buildUpdateCase({ db, logger, notifyClient: {} });

			const req = buildMockReq();
			const res = buildMockRes(
				{
					manageApplicantDetails: [{ id: 'org-1', organisationRelationId: 'rel-1', organisationName: 'Org 1' }],
					manageApplicantContactDetails: []
				},
				{}
			);

			await updateCase(
				makeSaveParams(req, res, {
					answers: {
						manageApplicantDetails: [{ id: 'org-1', organisationRelationId: 'rel-1', organisationName: 'Org 1' }]
					}
				})
			);

			assert.strictEqual(db.contact.update.mock.callCount(), 0);
		});
	});
	describe('multi agent contact updates', () => {
		// Mock CrownDevelopmentToOrganisationRole
		const mockRole = {
			id: 'agent',
			displayName: 'Agent'
		};

		// Patch buildDbWithOrgs to include role and Role
		const buildDbWithOrgs = (organisations: any) => {
			const db = {
				$transaction: mock.fn(() => Promise.resolve()),
				organisation: {
					create: mock.fn(() => ({ id: 'org-created' })),
					update: mock.fn(() => ({ kind: 'organisation.update' }))
				},
				contact: {
					update: mock.fn(() => ({ kind: 'contact.update' })),
					create: mock.fn(() => ({ id: 'created-contact-id' })),
					deleteMany: mock.fn(() => ({ count: 1 }))
				},
				organisationToContact: {
					create: mock.fn(() => ({ id: 'created-join-id' })),
					delete: mock.fn(() => ({ id: 'deleted-join-id' }))
				},
				crownDevelopmentToOrganisation: {
					create: mock.fn((args) => args)
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({
						id: 'case-1',
						linkedParentId: null,
						ChildrenCrownDevelopment: [],
						ParentCrownDevelopment: null,
						Organisations: organisations.map((org: any) => ({
							...org,
							role: mockRole.id,
							Role: mockRole
						}))
					})),
					findMany: mock.fn(() =>
						Promise.resolve([
							{
								id: 'case-1',
								Organisations: organisations.map((org: any) => ({
									...org,
									role: mockRole.id,
									Role: mockRole
								}))
							}
						])
					),
					update: mock.fn(() => ({ kind: 'crownDevelopment.update' }))
				}
			};
			makeTransactionInteractive(db);
			return db;
		};

		const buildReq = () => buildMockReq();

		const buildRes = (originalAnswers: any = {}) => buildMockRes({}, originalAnswers);

		const runUpdateCase = async ({ db, logger, req, res, answers }: any) => {
			const updateCase = buildUpdateCase({ db, logger, notifyClient: {} });
			await updateCase(makeSaveParams(req, res, { answers }));
		};

		it('should update a single existing contact when details have changed', async () => {
			const logger = mockLogger();
			const db = buildDbWithOrgs([
				{
					id: 'rel-1',
					organisationId: 'org-1',
					crownDevelopmentId: 'case-1',
					Organisation: {
						id: 'org-1',
						name: 'Org 1',
						Address: null,
						OrganisationToContact: [
							{
								id: 'join-1',
								Contact: {
									id: 'contact-1',
									firstName: 'Old',
									lastName: 'Name',
									email: 'old@example.com',
									telephoneNumber: null
								}
							},
							{
								id: 'join-2',
								Contact: {
									id: 'contact-2',
									firstName: 'Old2',
									lastName: 'Name2',
									email: 'old2@example.com',
									telephoneNumber: '01234'
								}
							}
						]
					}
				}
			]);

			const req = buildReq();
			const res = buildRes();

			await runUpdateCase({
				db,
				logger,
				req,
				res,
				answers: {
					manageAgentContactDetails: [
						{
							organisationToContactRelationId: 'join-1',
							id: 'contact-1',
							agentContactOrganisation: 'org-1',
							organisationToContactRelationIdSelector: 'join-1',
							agentFirstName: 'New',
							agentLastName: 'Name',
							agentContactEmail: 'new@example.com',
							agentContactTelephoneNumber: '111'
						}
					]
				}
			});

			assert.strictEqual(db.contact.update.mock.callCount(), 1);
			const arg = (db.contact.update.mock.calls[0] as any).arguments[0];
			assert.deepStrictEqual(arg.where, { id: 'contact-1' });
			assert.deepStrictEqual(arg.data, {
				firstName: 'New',
				lastName: 'Name',
				email: 'new@example.com',
				telephoneNumber: '111'
			});
		});

		it('should update multiple existing contacts when their details have changed', async () => {
			const logger = mockLogger();
			const db = buildDbWithOrgs([
				{
					id: 'rel-1',
					organisationId: 'org-1',
					crownDevelopmentId: 'case-1',
					Organisation: {
						id: 'org-1',
						name: 'Org 1',
						Address: null,
						OrganisationToContact: [
							{
								id: 'join-1',
								Contact: {
									id: 'contact-1',
									firstName: 'Old',
									lastName: 'One',
									email: 'old@example.com',
									telephoneNumber: '000'
								}
							},
							{
								id: 'join-2',
								Contact: {
									id: 'contact-2',
									firstName: 'Old',
									lastName: 'Two',
									email: 'two@example.com',
									telephoneNumber: '999'
								}
							}
						]
					}
				}
			]);

			const req = buildReq();
			const res = buildRes();

			await runUpdateCase({
				db,
				logger,
				req,
				res,
				answers: {
					agentOrganisationName: '',
					agentOrganisationAddress: {},
					manageAgentContactDetails: [
						{
							id: 'contact-1',
							agentContactOrganisation: 'org-1',
							agentFirstName: 'New',
							agentLastName: 'One',
							agentContactEmail: 'one-new@example.com',
							agentContactTelephoneNumber: '111'
						},
						{
							id: 'contact-2',
							agentContactOrganisation: 'org-1',
							agentFirstName: 'New',
							agentLastName: 'Two',
							agentContactEmail: 'two-new@example.com',
							agentContactTelephoneNumber: '222'
						}
					]
				}
			});

			assert.strictEqual(db.contact.update.mock.callCount(), 2);
			assert.deepStrictEqual((db.contact.update.mock.calls[0] as any).arguments[0].where, { id: 'contact-1' });
			assert.deepStrictEqual((db.contact.update.mock.calls[1] as any).arguments[0].where, { id: 'contact-2' });
		});

		it('should not update an existing contact when no contact fields have changed', async () => {
			const logger = mockLogger();
			const db = buildDbWithOrgs([
				{
					id: 'rel-1',
					organisationId: 'org-1',
					crownDevelopmentId: 'case-1',
					Organisation: {
						id: 'org-1',
						name: 'Org 1',
						Address: null,
						OrganisationToContact: [
							{
								id: 'join-1',
								Contact: {
									id: 'contact-1',
									firstName: 'Old',
									lastName: 'One',
									email: 'old@example.com',
									telephoneNumber: '000'
								}
							}
						]
					}
				}
			]);

			const req = buildReq();
			const res = buildRes();

			await runUpdateCase({
				db,
				logger,
				req,
				res,
				answers: {
					agentOrganisationName: '',
					agentOrganisationAddress: {},
					manageAgentContactDetails: [
						{
							id: 'contact-1',
							agentContactOrganisation: 'org-1',
							agentFirstName: 'Old',
							agentLastName: 'One',
							agentContactEmail: 'old@example.com',
							agentContactTelephoneNumber: '000'
						}
					]
				}
			});

			assert.strictEqual(db.contact.update.mock.callCount(), 0);
		});
		it('should not update a contact when a new contact has been added', async () => {
			const logger = mockLogger();
			const db = buildDbWithOrgs([
				{
					id: 'rel-1',
					organisationId: 'org-1',
					crownDevelopmentId: 'case-1',
					Organisation: {
						id: 'org-1',
						name: 'Org 1',
						Address: null
					}
				}
			]);

			const req = buildReq();
			const res = buildRes();

			await runUpdateCase({
				db,
				logger,
				req,
				res,
				answers: {
					agentOrganisationName: '',
					agentOrganisationAddress: {},
					manageAgentContactDetails: [
						{
							id: 'contact-1',
							agentContactOrganisation: 'org-1',
							agentFirstName: 'New',
							agentLastName: 'Agent',
							agentContactEmail: 'new@agent.com',
							agentContactTelephoneNumber: '123'
						}
					]
				}
			});

			assert.strictEqual(db.contact.update.mock.callCount(), 0);
		});
	});
});

describe('audit recording', () => {
	before(() => {
		process.env.NODE_ENV = 'test';
		process.env.ENVIRONMENT_NAME = 'test';
	});

	const createMockAudit = () => ({
		recordMany: mock.fn(() => Promise.resolve())
	});

	const buildDbForAudit = (existingCaseData = {}) => {
		const mockDb = {
			$transaction: mock.fn(async (arg) => {
				if (typeof arg === 'function') {
					try {
						const result = await arg(mockDb);
						return result;
					} catch (e) {
						console.error('❌ Transaction callback error:', e);
						throw e;
					}
				}
				if (Array.isArray(arg)) {
					return Promise.all(arg);
				}
				return undefined;
			}),
			crownDevelopment: {
				update: mock.fn(async (args) => {
					return Promise.resolve({ id: 'case-1' });
				}),
				findUnique: mock.fn(async (args) => {
					return {
						id: 'case-1',
						reference: 'APP-2024-001',
						description: null,
						containsDistressingContent: false,
						typeId: 'type-1',
						lpaId: 'lpa-1',
						hasSecondaryLpa: false,
						expectedDateOfSubmission: new Date('2024-01-01'),
						createdDate: new Date('2024-01-01'),
						updatedDate: new Date('2024-01-01'),
						hasAgent: false,
						SiteAddress: null,
						Category: null,
						ParentCrownDevelopment: null,
						ChildrenCrownDevelopment: [],
						linkedParentId: null,
						Organisations: [],
						...existingCaseData
					};
				})
			}
		};
		makeTransactionInteractive(mockDb);
		return mockDb;
	};

	it('should record audit entry with FIELD_SET action when setting a field from null', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = buildDbForAudit({ siteArea: null });

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-123' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				siteArea: 10.5
			}
		};

		await updateCase(makeSaveParams(mockReq, mockRes, data));

		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
		const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
		assert.strictEqual(entries.length, 1);
		assert.strictEqual(entries[0].caseId, 'case-1');
		assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_SET);
		assert.strictEqual(entries[0].userId, 'user-123');
		assert.strictEqual(entries[0].metadata.fieldName, 'Site area (ha)');
		assert.strictEqual(entries[0].metadata.oldValue, '-');
		assert.strictEqual(entries[0].metadata.newValue, '10.5');
	});

	it('should record audit entry with FIELD_CLEARED action when clearing a field to null', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = buildDbForAudit({ lpaReference: 'ABC/123' });

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true }, true);
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-456' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				lpaReference: 'ABC/123' // Will be cleared to null because clearAnswer=true
			}
		};

		await updateCase(makeSaveParams(mockReq, mockRes, data));

		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
		const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
		assert.strictEqual(entries.length, 1);
		assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_CLEARED);
		assert.strictEqual(entries[0].metadata.fieldName, 'LPA reference');
		assert.strictEqual(entries[0].metadata.oldValue, 'ABC/123');
		assert.strictEqual(entries[0].metadata.newValue, '-');
	});

	it('should record audit entry with FIELD_UPDATED action when changing a field value', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = buildDbForAudit({ lpaReference: 'OLD/REF' });

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-789' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				lpaReference: 'NEW/REF'
			}
		};

		await updateCase(makeSaveParams(mockReq, mockRes, data));

		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
		const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
		assert.strictEqual(entries.length, 1);
		assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_UPDATED);
		assert.strictEqual(entries[0].metadata.fieldName, 'LPA reference');
		assert.strictEqual(entries[0].metadata.oldValue, 'OLD/REF');
		assert.strictEqual(entries[0].metadata.newValue, 'NEW/REF');
	});

	it('should not record audit entry when field value has not changed', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = buildDbForAudit({ lpaReference: 'ABC/123' });

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-123' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				lpaReference: 'ABC/123' // Same value as existing
			}
		};

		await updateCase(makeSaveParams(mockReq, mockRes, data));

		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
		const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
		assert.strictEqual(entries.length, 0);
	});

	it('should not block user operation when audit recording fails', async () => {
		const logger = mockLogger();
		const mockAudit = {
			recordMany: mock.fn(() => Promise.reject(new Error('Audit service unavailable')))
		};
		const mockDb = buildDbForAudit({ siteArea: null });

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-123' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				siteArea: 10.5
			}
		};

		// Should not throw
		await assert.doesNotReject(() => updateCase(makeSaveParams(mockReq, mockRes, data)));

		// Verify the case was still updated
		assert.strictEqual(mockDb.crownDevelopment.update.mock.callCount(), 1);

		// Verify error was logged
		const errorCall = logger.error.mock.calls.find((call) => call.arguments[1] === 'Failed to record audit events');
		assert.ok(errorCall);
		assert.strictEqual(errorCall.arguments[0].caseId, 'case-1');
		assert.strictEqual(errorCall.arguments[1], 'Failed to record audit events');
	});

	it('should not call audit when database transaction fails', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = {
			$transaction: mock.fn(() => Promise.reject(new Error('Database error'))),
			crownDevelopment: {
				update: mock.fn(),
				findUnique: mock.fn(() => ({ id: 'case-1', siteArea: null }))
			}
		};

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-123' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				siteArea: 10.5
			}
		};

		await assert.rejects(() => updateCase(makeSaveParams(mockReq, mockRes, data)));

		// Verify audit was NOT called because the update failed
		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 0);
	});

	it('should record audit entry when userId is not present', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = buildDbForAudit({ siteArea: null });

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: '' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				siteArea: 10.5
			}
		};

		await updateCase(makeSaveParams(mockReq, mockRes, data));

		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
		const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
		assert.strictEqual(entries.length, 1);
		assert.strictEqual(entries[0].caseId, 'case-1');
		assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_SET);
		assert.strictEqual(entries[0].userId, 'Unknown-user');
		assert.strictEqual(entries[0].metadata.fieldName, 'Site area (ha)');
		assert.strictEqual(entries[0].metadata.oldValue, '-');
		assert.strictEqual(entries[0].metadata.newValue, '10.5');
	});

	it('should record audit entry for hearingVenue field', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = buildDbForAudit({ hearingVenue: null });

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-123' } }
		});
		const mockRes = {
			locals: {
				journeyResponse: {
					answers: {}
				},
				originalAnswers: {
					eventId: 'event-1',
					procedureId: 'hearing'
				}
			}
		};
		const data = {
			answers: {
				hearingVenue: 'Bristol Hearing Centre'
			}
		};

		await updateCase(makeSaveParams(mockReq, mockRes, data));

		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
		const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
		assert.strictEqual(entries.length, 1);
		assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_SET);
		assert.strictEqual(entries[0].metadata.fieldName, 'Hearing venue');
		assert.strictEqual(entries[0].metadata.newValue, 'Bristol Hearing Centre');
	});

	it('should record audit entry for agentOrganisationName field', async () => {
		const logger = mockLogger();
		const mockAudit = createMockAudit();
		const mockDb = {
			$transaction: mock.fn(() => Promise.resolve()),
			organisation: {
				create: mock.fn(() => ({ id: 'new-agent-org-1' })),
				update: mock.fn(() => ({ kind: 'organisation.update' }))
			},
			crownDevelopmentToOrganisation: {
				create: mock.fn((args) => args)
			},
			crownDevelopment: {
				update: mock.fn(() => ({})),
				findUnique: mock.fn(() => ({
					id: 'case-1',
					linkedParentId: null,
					ChildrenCrownDevelopment: [],
					Organisations: []
				})),
				findMany: mock.fn(() => Promise.resolve([{ id: 'case-1', Organisations: [] }]))
			}
		};
		makeTransactionInteractive(mockDb);

		const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
		const mockReq = buildMockReq({
			params: { id: 'case-1' },
			session: { account: { localAccountId: 'user-123' } }
		});
		const mockRes = buildMockRes();
		const data = {
			answers: {
				agentOrganisationName: 'New Agent Org Ltd'
			}
		};

		await updateCase(makeSaveParams(mockReq, mockRes, data));

		assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
		const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
		assert.strictEqual(entries.length, 1);
		assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_SET);
		assert.strictEqual(entries[0].metadata.fieldName, 'Agent organisation name');
		assert.strictEqual(entries[0].metadata.newValue, 'New Agent Org Ltd');
	});

	describe('recordAuditEntries - long text fields', () => {
		describe('description', () => {
			it('should record LONG_FIELD_SET when description is set from null', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ description: null });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						description: 'A new development description'
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.LONG_FIELD_SET);
				assert.strictEqual(entries[0].metadata.fieldName, 'Development description');
				assert.strictEqual(entries[0].metadata.oldValue, '-');
				assert.strictEqual(entries[0].metadata.newValue, 'A new development description');
			});

			it('should record LONG_FIELD_UPDATED when description is changed', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ description: 'Old description text' });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						description: 'Updated description text'
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.LONG_FIELD_UPDATED);
				assert.strictEqual(entries[0].metadata.fieldName, 'Development description');
				assert.strictEqual(entries[0].metadata.oldValue, 'Old description text');
				assert.strictEqual(entries[0].metadata.newValue, 'Updated description text');
			});

			it('should record LONG_FIELD_CLEARED when description is removed', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ description: 'Old description text' });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						description: ''
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.LONG_FIELD_CLEARED);
				assert.strictEqual(entries[0].metadata.fieldName, 'Development description');
				assert.strictEqual(entries[0].metadata.oldValue, 'Old description text');
				assert.strictEqual(entries[0].metadata.newValue, '-');
			});
		});

		describe('costsApplicationsComment', () => {
			it('should record LONG_FIELD_SET when costsApplicationsComment is set from empty', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ costsApplicationsComment: null });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						costsApplicationsComment: 'Updated comment text'
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.LONG_FIELD_SET);
				assert.strictEqual(entries[0].metadata.fieldName, 'Costs applications comment');
				assert.strictEqual(entries[0].metadata.oldValue, '-');
				assert.strictEqual(entries[0].metadata.newValue, 'Updated comment text');
			});

			it('should record LONG_FIELD_UPDATED when costsApplicationsComment is changed', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ costsApplicationsComment: 'Original comment' });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						costsApplicationsComment: 'Updated comment text'
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.LONG_FIELD_UPDATED);
				assert.strictEqual(entries[0].metadata.fieldName, 'Costs applications comment');
				assert.strictEqual(entries[0].metadata.oldValue, 'Original comment');
				assert.strictEqual(entries[0].metadata.newValue, 'Updated comment text');
			});

			it('should record LONG_FIELD_CLEARED when costsApplicationsComment is cleared', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ costsApplicationsComment: 'Some costs comment', hasCostsApplications: true });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						hasCostsApplications: false,
						costsApplicationsComment: null
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];

				// Has costs applications also audits, so select only the comment entry.
				const commentEntry = entries.find((e: any) => e.metadata.fieldName === 'Costs applications comment');
				assert.ok(commentEntry, 'expected an audit entry for costsApplicationsComment');
				assert.strictEqual(commentEntry.action, AUDIT_ACTIONS.LONG_FIELD_CLEARED);
				assert.strictEqual(commentEntry.metadata.oldValue, 'Some costs comment');
				assert.strictEqual(commentEntry.metadata.newValue, '-');
			});
		});

		describe('non-long field guard', () => {
			it('should use FIELD_UPDATED (not LONG_FIELD_UPDATED) for lpaReference', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ lpaReference: 'OLD/REF' });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						lpaReference: 'NEW/REF'
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_UPDATED);
			});
		});
		describe('Entra group member audit resolution', () => {
			it('should audit assigned users by display name with populated groups', async () => {
				const logger = mockLogger();
				const audit = createMockAudit();
				const db = buildDbForAudit({ caseOfficerId: null, inspector1Id: null });
				const updateCase = buildUpdateCase({ db, logger, audit, isAuditLive: true });
				const req = buildMockReq({ session: { account: { localAccountId: 'user-123' } } });
				const res = buildMockRes();
				res.locals.groupMembers = {
					caseOfficers: [{ id: 'officer-1', displayName: 'Sam Smith' }],
					inspectors: [{ id: 'inspector-1', displayName: 'Ivy Jones' }]
				};

				await updateCase(
					makeSaveParams(req, res, {
						answers: { caseOfficerId: 'officer-1', inspector1Id: 'inspector-1' }
					})
				);

				assert.strictEqual(audit.recordMany.mock.callCount(), 1);
				const entries = audit.recordMany.mock.calls[0].arguments[0];
				assert.strictEqual(entries.length, 2);
				assert.deepStrictEqual(entries.map((entry: any) => entry.metadata.newValue).sort(), ['Ivy Jones', 'Sam Smith']);
			});

			it('should audit assigned users by ID with empty groups', async () => {
				const logger = mockLogger();
				const audit = createMockAudit();
				const db = buildDbForAudit({ caseOfficerId: null, inspector1Id: null });
				const updateCase = buildUpdateCase({ db, logger, audit, isAuditLive: true });
				const req = buildMockReq({ session: { account: { localAccountId: 'user-123' } } });
				const res = buildMockRes();

				await updateCase(
					makeSaveParams(req, res, {
						answers: { caseOfficerId: 'officer-1', inspector1Id: 'inspector-1' }
					})
				);

				assert.strictEqual(audit.recordMany.mock.callCount(), 1);
				const entries = audit.recordMany.mock.calls[0].arguments[0];
				assert.strictEqual(entries.length, 2);
				assert.deepStrictEqual(entries.map((entry: any) => entry.metadata.newValue).sort(), [
					'inspector-1',
					'officer-1'
				]);
			});
		});
		describe('date field and formatting', () => {
			it('should record FIELD_SET when applicationAcceptedDate is SET format new value', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ applicationAcceptedDate: null });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						applicationAcceptedDate: new Date('2026-08-01T00:00:00.000Z')
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_SET);
				assert.strictEqual(entries[0].metadata.fieldName, 'Application accepted date');
				assert.strictEqual(entries[0].metadata.oldValue, '-');
				assert.strictEqual(entries[0].metadata.newValue, '1 August 2026');
			});
			it('should record FIELD_UPDATED when applicationAcceptedDate is updated and format date values', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const mockDb = buildDbForAudit({ applicationAcceptedDate: new Date('2026-07-15T00:00:00.000Z') });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						applicationAcceptedDate: new Date('2026-08-01T00:00:00.000Z')
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_UPDATED);
				assert.strictEqual(entries[0].metadata.fieldName, 'Application accepted date');
				assert.strictEqual(entries[0].metadata.oldValue, '15 July 2026');
				assert.strictEqual(entries[0].metadata.newValue, '1 August 2026');
			});
		});
		describe('audit recording for prefixed date fields', () => {
			it('should record FIELD_SET when hearingDate is set from null', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const prefix = 'hearing' as const;
				const fieldName = `${prefix}Date` as const;

				const mockDb = buildDbForAudit({ [fieldName]: null });

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						[fieldName]: new Date('2026-08-01T00:00:00.000Z')
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_SET);
				assert.strictEqual(entries[0].metadata.fieldName, 'Hearing date');
				assert.strictEqual(entries[0].metadata.oldValue, '-');
				assert.strictEqual(entries[0].metadata.newValue, '1 August 2026');
			});
			it('should record FIELD_UPDATED when hearingDate is updated', async () => {
				const logger = mockLogger();
				const mockAudit = createMockAudit();
				const prefix = 'hearing' as const;
				const fieldName = `${prefix}Date` as const;

				const mockDb = buildDbForAudit({
					procedureId: APPLICATION_PROCEDURE_ID.HEARING,
					Event: {
						date: new Date('2026-07-15T00:00:00.000Z'),
						notificationDate: null,
						issuesReportPublishedDate: null,
						venue: null
					}
				});

				const updateCase = buildUpdateCase({ db: mockDb, logger, audit: mockAudit, isAuditLive: true });
				const mockReq = buildMockReq({
					params: { id: 'case-1' },
					session: { account: { localAccountId: 'user-123' } }
				});
				const mockRes = buildMockRes();
				const data = {
					answers: {
						[fieldName]: new Date('2026-08-01T00:00:00.000Z')
					}
				};

				await updateCase(makeSaveParams(mockReq, mockRes, data));

				assert.strictEqual(mockAudit.recordMany.mock.callCount(), 1);
				const entries = (mockAudit.recordMany.mock.calls[0] as any).arguments[0];
				assert.strictEqual(entries.length, 1);
				assert.strictEqual(entries[0].action, AUDIT_ACTIONS.FIELD_UPDATED);
				assert.strictEqual(entries[0].metadata.fieldName, 'Hearing date');
				assert.strictEqual(entries[0].metadata.oldValue, '15 July 2026');
				assert.strictEqual(entries[0].metadata.newValue, '1 August 2026');
			});
		});
	});
});
