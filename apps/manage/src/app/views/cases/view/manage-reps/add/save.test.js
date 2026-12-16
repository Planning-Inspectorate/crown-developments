import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import {
	buildSaveRepresentationController,
	getApplicationReference,
	viewAddRepresentationSuccessPage
} from './save.js';
import { assertRenders404Page } from '@pins/crowndev-lib/testing/custom-asserts.js';
import { mockLogger } from '@planning-inspectorate/core/testing';
import { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { REPRESENTATION_SUBMITTED_FOR_ID } from '@pins/crowndev-database/src/seed/data-static.ts';

describe('written representations', () => {
	describe('viewAddRepresentationSuccessPage', () => {
		it('should throw error if id is missing', async () => {
			const mockReq = { params: {}, session: {} };
			await assert.rejects(() => viewAddRepresentationSuccessPage(mockReq, {}), /must be a single string value/);
		});
		it('should return not found for invalid id', async () => {
			const mockReq = { params: { id: 'abc-123' } };
			await assertRenders404Page(viewAddRepresentationSuccessPage, mockReq, false);
		});
		it('should redirect to check your answers page if representation not submitted or no reference generated', async () => {
			const notSubmittedMockReq = {
				params: {
					id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8'
				},
				session: { cases: { 'cfe3dc29-1f63-45e6-81dd-da8183842bf8': { reference: 'ref-1' } } }
			};

			const noReferenceMockReq = {
				params: {
					id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8'
				},
				session: { cases: { 'cfe3dc29-1f63-45e6-81dd-da8183842bf8': { representationSubmitted: true } } }
			};

			const mockRes = {
				redirect: mock.fn()
			};

			await viewAddRepresentationSuccessPage(notSubmittedMockReq, mockRes);

			assert.deepStrictEqual(
				mockRes.redirect.mock.calls[0].arguments[0],
				`/cases/${notSubmittedMockReq.params.id}/manage-representations/add-representation/check-your-answers`
			);

			await viewAddRepresentationSuccessPage(noReferenceMockReq, mockRes);

			assert.deepStrictEqual(
				mockRes.redirect.mock.calls[1].arguments[0],
				`/cases/${noReferenceMockReq.params.id}/manage-representations/add-representation/check-your-answers`
			);
		});
		it('should render the view', async () => {
			const mockReq = {
				params: {
					id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8'
				},
				session: {
					representations: {
						'cfe3dc29-1f63-45e6-81dd-da8183842bf8': { representationReference: 'ref-1', representationSubmitted: true }
					}
				}
			};
			const mockRes = {
				render: mock.fn()
			};

			await viewAddRepresentationSuccessPage(mockReq, mockRes);

			assert.deepStrictEqual(mockRes.render.mock.calls[0].arguments[0], 'views/cases/view/manage-reps/add/success.njk');
			assert.deepStrictEqual(mockRes.render.mock.calls[0].arguments[1].title, 'Representation added');
			assert.deepStrictEqual(
				mockRes.render.mock.calls[0].arguments[1].successBackLinkUrl,
				`/cases/${mockReq.params.id}/manage-representations`
			);
		});
	});
	describe('ODW publishing', () => {
		it('should publish the saved representation and contact address after commit', async () => {
			const applicationId = 'cfe3dc29-1f63-45e6-81dd-da8183842bf8';
			const caseReference = 'CROWN/2025/0000001';
			const address = { id: 'address-1', line1: '1 Example Street', postcode: 'AB1 2CD' };
			const savedRepresentation = {
				id: 'representation-1',
				applicationId,
				Application: { reference: caseReference },
				SubmittedByContact: { Address: address }
			};
			const timeline = [];
			const db = {
				$transaction: async (callback) => {
					const result = await callback(db);
					timeline.push('commit');
					return result;
				},
				representation: {
					create: async ({ data, include }) => {
						const addressInput = data.SubmittedByContact?.create?.Address?.create;
						assert.strictEqual(addressInput?.line1, address.line1);
						assert.strictEqual(addressInput?.postcode, address.postcode);
						assert.strictEqual(include?.SubmittedByContact?.include?.Address, true);
						return savedRepresentation;
					}
				},
				crownDevelopment: { findUnique: async () => ({ reference: caseReference }) }
			};
			const publish = mock.fn(async () => {
				timeline.push('publish');
			});
			const controller = buildSaveRepresentationController(
				{ db, logger: mockLogger(), getSharePointDrive: () => null, odwPublisher: { publish } },
				() => 'AAAAA-BBBBB',
				undefined,
				mock.fn()
			);

			await controller(
				{ params: { id: applicationId }, session: {} },
				{
					redirect: mock.fn(),
					locals: {
						journey: { isComplete: () => true },
						journeyResponse: {
							answers: {
								submittedForId: REPRESENTATION_SUBMITTED_FOR_ID.MYSELF,
								myselfContactPreference: 'post',
								myselfAddress: { addressLine1: address.line1, postcode: address.postcode }
							}
						}
					}
				}
			);

			assert.deepStrictEqual(timeline, ['commit', 'publish', 'publish']);
			assert.deepStrictEqual(
				publish.mock.calls.map((call) => call.arguments),
				[
					['written-representation', savedRepresentation, 'create'],
					[
						'address',
						{
							address,
							caseId: applicationId,
							caseReference,
							caseType: 'Crown Development Application',
							addressType: 'contact'
						},
						'create'
					]
				]
			);
		});
	});
	describe('buildSaveRepresentationController', () => {
		it('should throw error if id is missing', async () => {
			const mockReq = { params: {} };
			const saveRepresentationController = buildSaveRepresentationController({});
			await assert.rejects(
				() => saveRepresentationController(mockReq, { locals: { journeyResponse: {} } }),
				/must be a single string value/
			);
		});
		it('should return 404 for invalid id', async () => {
			const mockReq = { params: { id: 'abc-123' } };
			const saveRepresentationController = buildSaveRepresentationController({});
			await assertRenders404Page(saveRepresentationController, mockReq, false);
		});
		it('should error if locals or journeyResponse is missing', async () => {
			const mockReq = { params: { id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8' } };
			const mockDb = {
				crownDevelopment: {
					findUnique: mock.fn(() => ({ reference: 'ref-1' }))
				}
			};
			const getSharePointDrive = mock.fn(() => () => null);
			const saveRepresentationController = buildSaveRepresentationController({ db: mockDb, getSharePointDrive });
			await assert.rejects(() => saveRepresentationController(mockReq, {}), { message: 'journey response required' });
		});
		it('should error if answers is not an object', async () => {
			const mockReq = {
				params: { id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8' }
			};
			const mockRes = {
				locals: { journeyResponse: { answers: 'not an object' } }
			};
			const mockDb = {
				crownDevelopment: {
					findUnique: mock.fn(() => ({ reference: 'ref-1' }))
				}
			};
			const getSharePointDrive = mock.fn(() => () => null);
			const saveRepresentationController = buildSaveRepresentationController({ db: mockDb, getSharePointDrive });
			await assert.rejects(() => saveRepresentationController(mockReq, mockRes), {
				message: 'answers should be an object'
			});
		});
		it('should add error to session and redirect to check your answers page if notComplete', async () => {
			const mockReq = {
				params: { id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8' },
				session: {}
			};
			const mockRes = {
				redirect: mock.fn(),
				locals: {
					journeyResponse: { answers: {} },
					journey: {
						isComplete: mock.fn(() => false)
					}
				}
			};
			const mockDb = {
				crownDevelopment: {
					findUnique: mock.fn(() => ({ reference: 'ref-1' }))
				}
			};
			const getSharePointDrive = mock.fn(() => () => null);
			const mockOdwPublisher = { publish: mock.fn() };
			const saveRepresentationController = buildSaveRepresentationController({
				db: mockDb,
				getSharePointDrive,
				odwPublisher: mockOdwPublisher
			});

			await saveRepresentationController(mockReq, mockRes);

			assert.strictEqual(mockOdwPublisher.publish.mock.callCount(), 0);
			assert.deepStrictEqual(
				mockReq.session.cases[mockReq.params.id].representationError.text[0].text,
				'Please complete all sections before submitting'
			);
			assert.deepStrictEqual(
				mockRes.redirect.mock.calls[0].arguments[0],
				`/cases/${mockReq.params.id}/manage-representations/add-representation/check-your-answers`
			);
		});
		it('should create a new representation, add the reference and representationSubmitted true and redirect to success page', async () => {
			const mockReq = {
				params: { id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8' },
				session: {}
			};
			const mockRes = {
				redirect: mock.fn(),
				locals: {
					journeyResponse: { answers: {} },
					journey: {
						isComplete: mock.fn(() => true)
					}
				}
			};
			const savedRepresentation = { id: 'representation-1', reference: 'AAAAA-BBBBB' };

			const mockDb = {
				$transaction: mock.fn((fn) => fn(mockDb)),
				representation: {
					create: mock.fn(() => savedRepresentation),
					count: mock.fn()
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({ reference: 'ref-1' }))
				}
			};
			const getSharePointDrive = mock.fn(() => () => null);
			const deleteRepresentationFolderFn = mock.fn();

			const mockUniqueReferenceFn = mock.fn(() => 'AAAAA-BBBBB');
			const mockMoveAttachmentsFn = mock.fn();
			const saveRepresentationController = buildSaveRepresentationController(
				{
					db: mockDb,
					logger: mockLogger(),
					getSharePointDrive,
					odwPublisher: { publish: mock.fn() }
				},
				mockUniqueReferenceFn,
				mockMoveAttachmentsFn,
				deleteRepresentationFolderFn
			);
			await saveRepresentationController(mockReq, mockRes);
			assert.deepStrictEqual(mockDb.representation.create.mock.calls[0].arguments[0].data.reference, 'AAAAA-BBBBB');
			assert.strictEqual(mockDb.representation.create.mock.callCount(), 1);
			assert.deepStrictEqual(mockReq.session.representations[mockReq.params.id].representationReference, 'AAAAA-BBBBB');
			assert.deepStrictEqual(mockReq.session.representations[mockReq.params.id].representationSubmitted, true);
			assert.deepStrictEqual(
				mockRes.redirect.mock.calls[0].arguments[0],
				`/cases/${mockReq.params.id}/manage-representations/add-representation/success`
			);
		});

		it('should wrap prisma errors if it fails to create a new representation', async () => {
			const mockReq = {
				params: { id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8' },
				session: {}
			};
			const mockRes = {
				redirect: mock.fn(),
				locals: {
					journeyResponse: { answers: {} },
					journey: {
						isComplete: mock.fn(() => true)
					}
				}
			};
			const mockOdwPublisher = { publish: mock.fn() };
			const mockDb = {
				$transaction: mock.fn(async (fn) => {
					await fn(mockDb);
					throw new Prisma.PrismaClientKnownRequestError('Error', { code: 'E1' });
				}),
				representation: {
					create: mock.fn(() => ({
						id: 'representation-1',
						reference: 'AAAAA-BBBBB'
					})),
					count: mock.fn()
				},
				crownDevelopment: {
					findUnique: mock.fn(() => ({ reference: 'ref-1' }))
				}
			};
			const getSharePointDrive = mock.fn(() => () => null);

			const mockUniqueReferenceFn = mock.fn(() => 'AAAAA-BBBBB');

			const saveRepresentationController = buildSaveRepresentationController(
				{
					db: mockDb,
					logger: mockLogger(),
					getSharePointDrive,
					odwPublisher: mockOdwPublisher
				},
				mockUniqueReferenceFn
			);
			await assert.rejects(
				() => saveRepresentationController(mockReq, mockRes),
				(err) => {
					assert.strictEqual(err.name, 'Error');
					assert.strictEqual(err.message, 'Error adding a new representation (E1)');
					return true;
				}
			);
			assert.strictEqual(mockDb.representation.create.mock.callCount(), 1);
			assert.strictEqual(mockOdwPublisher.publish.mock.callCount(), 0);
			assert.strictEqual(mockRes.redirect.mock.callCount(), 0);
		});
	});
	describe('getApplicationReference', () => {
		it('should throw error if id is missing', async () => {
			const mockReq = { params: {} };
			const mockRes = {};
			await assert.rejects(
				() => getApplicationReference({ id: null, db: {} }, mockReq, mockRes),
				/must be a single string value/
			);
		});
		it('should return not found for invalid id', async () => {
			const mockReq = { params: { id: 'abc-123' } };
			const mockRes = {
				status: mock.fn(),
				render: mock.fn()
			};
			const mockDb = {};
			getApplicationReference(mockDb, mockReq, mockRes);
			assert.strictEqual(mockRes.status.mock.callCount(), 1);
			assert.strictEqual(mockRes.status.mock.calls[0].arguments[0], 404);
			assert.strictEqual(mockRes.render.mock.callCount(), 1);
		});
		it('should return reference for valid id', async () => {
			const mockDb = {
				crownDevelopment: {
					findUnique: mock.fn(() => ({ reference: 'ref-1' }))
				}
			};
			const mockReq = { params: { id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8' } };
			const reference = await getApplicationReference(mockDb, mockReq, false);
			assert.strictEqual(reference, 'ref-1');
		});
		it('should return not found if no reference found for valid id', async () => {
			const mockDb = {
				crownDevelopment: {
					findUnique: mock.fn(() => null)
				}
			};
			const mockReq = { params: { id: 'cfe3dc29-1f63-45e6-81dd-da8183842bf8' } };
			const mockRes = {
				status: mock.fn(),
				render: mock.fn()
			};
			await getApplicationReference(mockDb, mockReq, mockRes);
			assert.strictEqual(mockRes.status.mock.calls[0].arguments[0], 404);
			assert.strictEqual(mockRes.render.mock.callCount(), 1);
		});
	});
});
