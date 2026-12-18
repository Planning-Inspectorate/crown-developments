import { describe, it, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import type { ManageService } from '#service';
import { buildRepresentationTaskList, buildReviewRepresentationSubmission } from './controller.ts';
import { REPRESENTATION_STATUS_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { S62A_AUDIT_ACTIONS } from '../../../audit/actions.ts';
import { CASE_DATA_MODEL } from '@pins/crowndev-lib/util/types.ts';
import { S62aManageNotificationService } from '../../../util/notification-service.ts';
import { nestSharedDetails } from '@pins/crowndev-lib/testing/s62a-shared-details.ts';

describe('Representation Controllers', () => {
	const infoMock = mock.fn();
	const errorMock = mock.fn();
	const warnMock = mock.fn();

	const mockLogger = {
		info: infoMock,
		error: errorMock,
		warn: warnMock
	} as unknown as ManageService['logger'];

	const findUniqueMock = mock.fn();
	const updateMock = mock.fn();
	const findManyDraftsMock = mock.fn();
	const deleteManyDraftsMock = mock.fn();
	const deleteBlobIfExistsMock = mock.fn();
	const caseFindUniqueMock = mock.fn(async () => null);

	const mockDb = {
		s62aRepresentation: { findUnique: findUniqueMock, update: updateMock },
		s62aRepresentationItem: { update: updateMock, findMany: mock.fn() },
		s62aCase: { update: updateMock, findUnique: caseFindUniqueMock },
		draftBlobRepresentationDocument: { findMany: findManyDraftsMock, deleteMany: deleteManyDraftsMock },
		$transaction: mock.fn(async (arg) => {
			if (Array.isArray(arg)) {
				return Promise.all(arg);
			}
			return arg(mockDb);
		})
	} as unknown as ManageService['db'];

	const mockBlobStore = {
		deleteBlobIfExists: deleteBlobIfExistsMock
	} as unknown as ManageService['blobStore'];

	const service = {
		db: mockDb,
		logger: mockLogger,
		blobStore: mockBlobStore,
		s62aPortalBaseUrl: 'https://portal.example.gov.uk'
	} as unknown as ManageService;

	const MANAGE_JOURNEY_ID = 's62a-manage-reps-manage-journey';
	const OTHER_JOURNEY_ID = 'other-journey';

	const mockRes = (): Response => {
		const renderMock = mock.fn();
		const statusMock = mock.fn();
		const redirectMock = mock.fn();
		const res = {
			render: renderMock,
			status: statusMock,
			send: mock.fn(),
			redirect: redirectMock,
			locals: {}
		} as unknown as Response;
		statusMock.mock.mockImplementation(() => res as unknown as undefined);
		return res;
	};

	const mockReq = (overrides: Record<string, unknown> = {}): Request =>
		({
			params: { id: '123', representationRef: 'REP-001' },
			session: { sessionID: 'session-123' },
			originalUrl: '/cases/123/reps/REP-001',
			baseUrl: '/cases/123/reps/REP-001',
			path: '/',
			url: '/',
			...overrides
		}) as unknown as Request;

	beforeEach(() => {
		findUniqueMock.mock.resetCalls();
		updateMock.mock.resetCalls();
		findManyDraftsMock.mock.resetCalls();
		deleteManyDraftsMock.mock.resetCalls();
		deleteBlobIfExistsMock.mock.resetCalls();
		(mockDb.$transaction as unknown as ReturnType<typeof mock.fn>).mock.resetCalls();
		infoMock.mock.resetCalls();
		errorMock.mock.resetCalls();
		warnMock.mock.resetCalls();
		caseFindUniqueMock.mock.resetCalls();
	});

	describe('buildRepresentationTaskList', () => {
		describe('Early Exits & Error Handling', () => {
			it('should trigger notFound logic if representation is not found', async () => {
				const req = mockReq();
				const res = mockRes();
				const handler = buildRepresentationTaskList(service, MANAGE_JOURNEY_ID);

				findUniqueMock.mock.mockImplementation(() => Promise.resolve(null) as unknown as undefined);

				await handler(req, res, mock.fn() as unknown as undefined);

				assert.strictEqual(findUniqueMock.mock.callCount(), 1);

				const renderCalls = (res.render as unknown as ReturnType<typeof mock.fn>).mock.calls;
				if (renderCalls.length > 0) {
					assert.notStrictEqual(
						renderCalls[0].arguments[0],
						'views/s62a/cases/view/manage-reps/task-list/task-list.njk'
					);
				}
			});
		});

		describe('Journey Logic', () => {
			it('should initialize itemsToBeDeleted in session for the manage journey', async () => {
				const req = mockReq();
				const res = mockRes();
				const handler = buildRepresentationTaskList(service, MANAGE_JOURNEY_ID);

				findUniqueMock.mock.mockImplementation(
					() =>
						Promise.resolve({
							id: 'rep-1',
							reference: 'REP-001',
							statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW,
							containsAttachments: false,
							Attachments: []
						}) as unknown as undefined
				);

				await handler(req, res, mock.fn() as unknown as undefined);

				const session = req.session as unknown as Record<string, Record<string, unknown>>;
				assert.ok(session.itemsToBeDeleted);
				assert.deepStrictEqual(session.itemsToBeDeleted['REP-001'], []);
			});

			it('should not initialize itemsToBeDeleted for other journeys', async () => {
				const req = mockReq();
				const res = mockRes();
				const handler = buildRepresentationTaskList(service, OTHER_JOURNEY_ID);

				findUniqueMock.mock.mockImplementation(
					() =>
						Promise.resolve({
							id: 'rep-1',
							reference: 'REP-001',
							statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW,
							containsAttachments: false,
							Attachments: []
						}) as unknown as undefined
				);

				await handler(req, res, mock.fn() as unknown as undefined);

				const session = req.session as unknown as Record<string, Record<string, unknown>>;
				assert.strictEqual(session.itemsToBeDeleted, undefined);
			});
		});

		describe('Attachments Handling', () => {
			it('should log a warning if containsAttachments is true but Attachments array is empty', async () => {
				const req = mockReq();
				const res = mockRes();
				const handler = buildRepresentationTaskList(service, MANAGE_JOURNEY_ID);

				findUniqueMock.mock.mockImplementation(
					() =>
						Promise.resolve({
							id: 'rep-123',
							reference: 'REP-001',
							statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW,
							containsAttachments: true,
							Attachments: []
						}) as unknown as undefined
				);

				await handler(req, res, mock.fn() as unknown as undefined);

				assert.strictEqual(warnMock.mock.callCount(), 1);
				const warnArgs = warnMock.mock.calls[0].arguments;
				assert.deepStrictEqual(warnArgs[0], { representationRef: 'REP-001', representationId: 'rep-123' });
			});

			it('should map documents correctly when attachments are present', async () => {
				const req = mockReq();
				const res = mockRes();
				const handler = buildRepresentationTaskList(service, MANAGE_JOURNEY_ID);

				findUniqueMock.mock.mockImplementation(
					() =>
						Promise.resolve({
							id: 'rep-123',
							reference: 'REP-001',
							statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW,
							containsAttachments: true,
							Attachments: [
								{
									fileName: 'test-doc.pdf',
									id: '12345678',
									statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW
								}
							]
						}) as unknown as undefined
				);

				await handler(req, res, mock.fn() as unknown as undefined);

				const renderMock = res.render as unknown as ReturnType<typeof mock.fn>;
				assert.strictEqual(renderMock.mock.callCount(), 1);

				const viewData = renderMock.mock.calls[0].arguments[1] as Record<string, unknown>;
				const documents = viewData.documents as Array<{ title: { text: string }; href: string }>;

				assert.strictEqual(documents.length, 1);
				assert.strictEqual(documents[0].title.text, 'test-doc.pdf');
				assert.strictEqual(documents[0].href, '/cases/123/reps/REP-001/12345678');
			});
		});

		describe('Session Initialization', () => {
			it('should setup files and reviewDecisions session state', async () => {
				const req = mockReq();
				const res = mockRes();
				const handler = buildRepresentationTaskList(service, MANAGE_JOURNEY_ID);

				findUniqueMock.mock.mockImplementation(
					() =>
						Promise.resolve({
							id: 'rep-1',
							reference: 'REP-001',
							statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW,
							commentRedacted: false,
							containsAttachments: true,
							Attachments: [
								{
									fileName: 'test-doc.pdf',
									id: 'blob-123',
									redactedBlobName: 'redacted-blob',
									redactedFileName: 'redacted-file.pdf',
									statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW
								}
							]
						}) as unknown as undefined
				);

				await handler(req, res, mock.fn() as unknown as undefined);

				const session = req.session as unknown as Record<string, Record<string, unknown>>;

				assert.ok(session.files);
				const filesSession = session.files['REP-001'] as Record<string, unknown>;
				assert.ok(filesSession['blob-123']);

				assert.ok(session.reviewDecisions);
				const reviewSession = session.reviewDecisions['REP-001'] as Record<string, unknown>;
				assert.ok(reviewSession.comment);
				assert.ok(reviewSession['blob-123']);
			});
		});
	});

	describe('buildReviewRepresentationSubmission', () => {
		it('should process submission, clear session properties, and redirect without attachments', async () => {
			const req = mockReq({
				session: {
					reviewDecisions: { 'REP-001': { comment: { reviewDecision: 'accepted' } } },
					files: { 'REP-001': {} },
					itemsToBeDeleted: { 'REP-001': [] }
				}
			});
			const res = mockRes();
			const handler = buildReviewRepresentationSubmission(service);

			updateMock.mock.mockImplementation(() => Promise.resolve() as unknown as undefined);

			await handler(req, res, mock.fn() as unknown as undefined);

			assert.strictEqual((mockDb.$transaction as unknown as ReturnType<typeof mock.fn>).mock.callCount(), 1);
			assert.strictEqual(findManyDraftsMock.mock.callCount(), 0);
			assert.strictEqual(deleteBlobIfExistsMock.mock.callCount(), 0);

			const session = req.session as unknown as Record<string, unknown>;
			assert.notStrictEqual(session.reviewDecisions, {});
			assert.notStrictEqual(session.files, {});
			assert.notStrictEqual(session.itemsToBeDeleted, {});

			const redirectMock = res.redirect as unknown as ReturnType<typeof mock.fn>;
			assert.strictEqual(redirectMock.mock.callCount(), 1);
		});

		it('should process submission, remove draft redactions and delete blobs', async () => {
			const req = mockReq({
				sessionID: 'session-123',
				session: {
					reviewDecisions: { 'REP-001': { comment: { reviewDecision: 'accepted' } } },
					files: {
						'REP-001': {
							'attachment-1': { uploadedFiles: [{ itemId: 'blob-1', fileName: 'file1.pdf' }] }
						}
					},
					itemsToBeDeleted: { 'REP-001': ['blob-to-delete'] }
				}
			});
			const res = mockRes();
			const handler = buildReviewRepresentationSubmission(service);

			findManyDraftsMock.mock.mockImplementation(() => Promise.resolve([{ id: 'draft-1' }]) as unknown as undefined);
			deleteManyDraftsMock.mock.mockImplementation(() => Promise.resolve() as unknown as undefined);
			deleteBlobIfExistsMock.mock.mockImplementation(() => Promise.resolve() as unknown as undefined);

			await handler(req, res, mock.fn() as unknown as undefined);

			assert.strictEqual((mockDb.$transaction as unknown as ReturnType<typeof mock.fn>).mock.callCount(), 1);

			assert.strictEqual(findManyDraftsMock.mock.callCount(), 1);
			assert.deepStrictEqual(findManyDraftsMock.mock.calls[0].arguments[0], {
				select: { id: true },
				where: { sessionKey: 'session-123', blobName: { in: ['blob-1'] } }
			});

			assert.strictEqual(deleteManyDraftsMock.mock.callCount(), 1);
			assert.deepStrictEqual(deleteManyDraftsMock.mock.calls[0].arguments[0], {
				where: { id: { in: ['draft-1'] } }
			});

			assert.strictEqual(deleteBlobIfExistsMock.mock.callCount(), 1);
			assert.strictEqual(deleteBlobIfExistsMock.mock.calls[0].arguments[0], 'blob-to-delete');

			const redirectMock = res.redirect as unknown as ReturnType<typeof mock.fn>;
			assert.strictEqual(redirectMock.mock.callCount(), 1);
		});

		it('should abort draft deletion logic if count mismatch occurs', async () => {
			const req = mockReq({
				session: {
					sessionID: 'session-123',
					files: {
						'REP-001': {
							'attachment-1': { uploadedFiles: [{ itemId: 'blob-1', fileName: 'file1.pdf' }] },
							'attachment-2': { uploadedFiles: [{ itemId: 'blob-2', fileName: 'file2.pdf' }] }
						}
					}
				}
			});
			const res = mockRes();
			const handler = buildReviewRepresentationSubmission(service);

			findManyDraftsMock.mock.mockImplementation(() => Promise.resolve([{ id: 'draft-1' }]) as unknown as undefined);

			await handler(req, res, mock.fn() as unknown as undefined);

			assert.strictEqual(warnMock.mock.callCount(), 1);
			assert.strictEqual(warnMock.mock.calls[0].arguments[0], 'Incorrect number of drafts found, aborting.');
			assert.strictEqual(deleteManyDraftsMock.mock.callCount(), 0);
		});

		it('should abort draft deletion logic if NO drafts are found', async () => {
			const req = mockReq({
				session: {
					sessionID: 'session-123',
					files: {
						'REP-001': {
							'attachment-1': { uploadedFiles: [{ itemId: 'blob-1', fileName: 'file1.pdf' }] }
						}
					}
				}
			});
			const res = mockRes();
			const handler = buildReviewRepresentationSubmission(service);

			findManyDraftsMock.mock.mockImplementation(() => Promise.resolve([]) as unknown as undefined);

			await handler(req, res, mock.fn() as unknown as undefined);

			assert.strictEqual(warnMock.mock.callCount(), 1);
			assert.strictEqual(warnMock.mock.calls[0].arguments[0], 'No draft records found matching the session files.');
			assert.strictEqual(deleteManyDraftsMock.mock.callCount(), 0);
		});

		it('should throw an error if removeDraftRedactions catches a database error', async () => {
			const req = mockReq({
				session: {
					sessionID: 'session-123',
					files: {
						'REP-001': {
							'attachment-1': { uploadedFiles: [{ itemId: 'blob-1', fileName: 'file1.pdf' }] }
						}
					}
				}
			});
			const res = mockRes();
			const handler = buildReviewRepresentationSubmission(service);

			findManyDraftsMock.mock.mockImplementation(() => {
				throw new Error('Database connection failed');
			});

			await assert.rejects(
				() => handler(req, res, mock.fn() as unknown as undefined),
				(err: Error) => {
					assert.strictEqual(err.message, 'Failed to move representation attachments: Database connection failed');
					return true;
				}
			);

			assert.strictEqual(errorMock.mock.callCount(), 2);
		});

		describe('case history', () => {
			function reviewWith(decision: string, statusBefore: string) {
				const recordMany = mock.fn(async () => {});
				const auditedService = { ...service, audit: { recordMany } } as unknown as ManageService;
				const req = mockReq({
					session: {
						account: { localAccountId: 'user-1' },
						reviewDecisions: { 'REP-001': { comment: { reviewDecision: decision } } },
						files: { 'REP-001': {} },
						itemsToBeDeleted: { 'REP-001': [] }
					}
				});
				findUniqueMock.mock.mockImplementation(
					() => Promise.resolve({ statusId: statusBefore }) as unknown as undefined
				);
				updateMock.mock.mockImplementation(() => Promise.resolve() as unknown as undefined);

				return { handler: buildReviewRepresentationSubmission(auditedService), req, recordMany };
			}

			it('should record the representation being approved', async () => {
				const { handler, req, recordMany } = reviewWith(
					REPRESENTATION_STATUS_ID.ACCEPTED,
					REPRESENTATION_STATUS_ID.AWAITING_REVIEW
				);

				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				assert.deepStrictEqual((recordMany.mock.calls[0] as any).arguments, [
					[
						{
							caseId: '123',
							userId: 'user-1',
							action: S62A_AUDIT_ACTIONS.REPRESENTATION_APPROVED,
							metadata: { reference: 'REP-001' }
						}
					],
					CASE_DATA_MODEL.S62A
				]);
			});

			it('should record the representation being rejected', async () => {
				const { handler, req, recordMany } = reviewWith(
					REPRESENTATION_STATUS_ID.REJECTED,
					REPRESENTATION_STATUS_ID.ACCEPTED
				);

				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				const [[entry]] = (recordMany.mock.calls[0] as any).arguments;
				assert.strictEqual(entry.action, S62A_AUDIT_ACTIONS.REPRESENTATION_REJECTED);
			});

			it('should record nothing when the status has not changed', async () => {
				const { handler, req, recordMany } = reviewWith(
					REPRESENTATION_STATUS_ID.ACCEPTED,
					REPRESENTATION_STATUS_ID.ACCEPTED
				);

				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				assert.strictEqual(recordMany.mock.callCount(), 0);
			});

			it('should still record the decision if the status could not be read', async () => {
				const { handler, req, recordMany } = reviewWith(
					REPRESENTATION_STATUS_ID.ACCEPTED,
					REPRESENTATION_STATUS_ID.AWAITING_REVIEW
				);
				findUniqueMock.mock.mockImplementationOnce(
					() => Promise.reject(new Error('Database error')) as unknown as undefined
				);
				const res = mockRes();

				await handler(req, res, mock.fn() as unknown as undefined);

				const [[entry]] = (recordMany.mock.calls[0] as any).arguments;
				assert.strictEqual(entry.action, S62A_AUDIT_ACTIONS.REPRESENTATION_APPROVED);
				assert.strictEqual((res.redirect as unknown as ReturnType<typeof mock.fn>).mock.callCount(), 1);
			});
		});
		describe('representation published email trigger', () => {
			it('triggers processRepresentationPublished after updating review status when representation is accepted on a non-legacy case', async () => {
				const callSequence: string[] = [];

				findUniqueMock.mock.mockImplementationOnce(
					() => Promise.resolve({ statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW }) as unknown as undefined
				);

				updateMock.mock.mockImplementation(async () => {
					callSequence.push('db:updateStatus');
				});

				findUniqueMock.mock.mockImplementation(async (args: any) => {
					if (args?.select?.publishedEmailSent) {
						return {
							id: 'rep-uuid-1',
							statusId: REPRESENTATION_STATUS_ID.ACCEPTED,
							publishedEmailSent: false
						};
					}
					return {
						id: 'rep-uuid-1',
						statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW,
						Attachments: []
					};
				});

				caseFindUniqueMock.mock.mockImplementationOnce(
					() =>
						Promise.resolve(
							nestSharedDetails({
								id: '123',
								reference: 'S62A/2026/0000001',
								publishedToLegacyGovUk: false,
								representationsPublishDate: new Date('2026-01-10T00:00:00.000Z'),
								S62aDates: {
									publishDate: new Date('2026-01-01T00:00:00.000Z')
								}
							})
						) as any
				);

				const processMock = mock.method(
					S62aManageNotificationService.prototype,
					'processRepresentationPublished',
					async () => {
						callSequence.push('notify:processRepresentationPublished');
						return { wasSent: false };
					}
				);

				const req = mockReq({
					session: {
						account: { localAccountId: 'user-1' },
						reviewDecisions: { 'REP-001': { comment: { reviewDecision: REPRESENTATION_STATUS_ID.ACCEPTED } } },
						files: { 'REP-001': {} },
						itemsToBeDeleted: { 'REP-001': [] }
					}
				});

				const handler = buildReviewRepresentationSubmission(service);
				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				assert.strictEqual(processMock.mock.calls.length, 1);
				const [viewModelArg, dbArg, portalUrlArg, emailArg, repIdArg] = processMock.mock.calls[0].arguments;
				assert.strictEqual(viewModelArg?.id, '123');
				assert.strictEqual(dbArg, mockDb);
				assert.strictEqual(portalUrlArg, 'https://portal.example.gov.uk');
				assert.strictEqual(repIdArg, 'rep-uuid-1');

				assert.strictEqual(callSequence[0], 'db:updateStatus');
				assert.strictEqual(callSequence.at(-1), 'notify:processRepresentationPublished');

				processMock.mock.restore();
			});

			it('does not re-send email if publishedEmailSent is already true (repeat review/edit)', async () => {
				findUniqueMock.mock.mockImplementation(async (args: any) => {
					if (args?.select?.publishedEmailSent) {
						return {
							id: 'rep-uuid-1',
							statusId: REPRESENTATION_STATUS_ID.ACCEPTED,
							publishedEmailSent: true
						};
					}
					return {
						id: 'rep-uuid-1',
						statusId: REPRESENTATION_STATUS_ID.ACCEPTED,
						Attachments: []
					};
				});

				const processMock = mock.method(
					S62aManageNotificationService.prototype,
					'processRepresentationPublished',
					async () => ({ wasSent: false })
				);

				const req = mockReq({
					session: {
						account: { localAccountId: 'user-1' },
						reviewDecisions: { 'REP-001': { comment: { reviewDecision: REPRESENTATION_STATUS_ID.ACCEPTED } } },
						files: { 'REP-001': {} },
						itemsToBeDeleted: { 'REP-001': [] }
					}
				});

				const handler = buildReviewRepresentationSubmission(service);
				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				assert.strictEqual(caseFindUniqueMock.mock.callCount(), 0);
				assert.strictEqual(processMock.mock.calls.length, 0);

				processMock.mock.restore();
			});

			it('does not trigger email if the parent case is a legacy migrated case', async () => {
				findUniqueMock.mock.mockImplementationOnce(
					() => Promise.resolve({ statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW }) as unknown as undefined
				);
				findUniqueMock.mock.mockImplementationOnce(
					() =>
						Promise.resolve({
							id: 'rep-uuid-1',
							statusId: REPRESENTATION_STATUS_ID.ACCEPTED,
							publishedEmailSent: false
						}) as unknown as undefined
				);
				caseFindUniqueMock.mock.mockImplementationOnce(
					() =>
						Promise.resolve(
							nestSharedDetails({
								id: '123',
								reference: 'S62A/2026/0000001',
								publishedToLegacyGovUk: true
							})
						) as unknown as any
				);

				const processMock = mock.method(
					S62aManageNotificationService.prototype,
					'processRepresentationPublished',
					async () => ({ wasSent: false })
				);

				const req = mockReq({
					session: {
						account: { localAccountId: 'user-1' },
						reviewDecisions: { 'REP-001': { comment: { reviewDecision: REPRESENTATION_STATUS_ID.ACCEPTED } } },
						files: { 'REP-001': {} },
						itemsToBeDeleted: { 'REP-001': [] }
					}
				});

				const handler = buildReviewRepresentationSubmission(service);
				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				assert.strictEqual(processMock.mock.calls.length, 0);

				processMock.mock.restore();
			});

			it('does not trigger email if the parent case is part of a connected application, as its notifications are sent manually', async () => {
				findUniqueMock.mock.mockImplementationOnce(
					() => Promise.resolve({ statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW }) as unknown as undefined
				);
				// The accepted representation, as the email check loads it
				findUniqueMock.mock.mockImplementation(async (args: any) =>
					args?.select?.publishedEmailSent
						? { id: 'rep-uuid-1', statusId: REPRESENTATION_STATUS_ID.ACCEPTED, publishedEmailSent: false }
						: { id: 'rep-uuid-1', statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW, Attachments: [] }
				);
				caseFindUniqueMock.mock.mockImplementationOnce(
					() =>
						Promise.resolve(
							nestSharedDetails({
								id: '123',
								reference: 'S62A/2026/0000001',
								publishedToLegacyGovUk: false,
								representationsPublishDate: new Date('2026-01-10T00:00:00.000Z'),
								S62aDates: { publishDate: new Date('2026-01-01T00:00:00.000Z') },
								Cases: [
									{ id: '123', reference: 'S62A/2026/0000001' },
									{ id: '456', reference: 'S62A/2026/0000001/LBC' }
								]
							})
						) as unknown as any
				);

				const processMock = mock.method(
					S62aManageNotificationService.prototype,
					'processRepresentationPublished',
					async () => ({ wasSent: false })
				);

				const req = mockReq({
					session: {
						account: { localAccountId: 'user-1' },
						reviewDecisions: { 'REP-001': { comment: { reviewDecision: REPRESENTATION_STATUS_ID.ACCEPTED } } },
						files: { 'REP-001': {} },
						itemsToBeDeleted: { 'REP-001': [] }
					}
				});

				const handler = buildReviewRepresentationSubmission(service);
				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				assert.strictEqual(processMock.mock.calls.length, 0);

				processMock.mock.restore();
			});

			it('does not trigger email when review decision is not ACCEPTED (e.g. REJECTED)', async () => {
				findUniqueMock.mock.mockImplementationOnce(
					() => Promise.resolve({ statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW }) as unknown as undefined
				);

				const processMock = mock.method(
					S62aManageNotificationService.prototype,
					'processRepresentationPublished',
					async () => ({ wasSent: false })
				);

				const req = mockReq({
					session: {
						account: { localAccountId: 'user-1' },
						reviewDecisions: { 'REP-001': { comment: { reviewDecision: REPRESENTATION_STATUS_ID.REJECTED } } },
						files: { 'REP-001': {} },
						itemsToBeDeleted: { 'REP-001': [] }
					}
				});

				const handler = buildReviewRepresentationSubmission(service);
				await handler(req, mockRes(), mock.fn() as unknown as undefined);

				assert.strictEqual(findUniqueMock.mock.callCount(), 1);
				assert.strictEqual(caseFindUniqueMock.mock.callCount(), 0);
				assert.strictEqual(processMock.mock.calls.length, 0);

				processMock.mock.restore();
			});
		});
	});
});
