import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert';
import {
	buildS62aUpdateCase,
	acknowledgePreNotificationEmail,
	acknowledgePreApplicationEmail,
	applicantDecisionEmail,
	lpaDecisionEmail,
	representationPublishedEmail,
	acknowledgeApplicationReceivedEmail,
	interestedPartyDecisionEmail,
	hearingNotificationEmail,
	siteVisitNotificationEmail,
	resolveHearingInspectorName,
	HEARING_INSPECTOR_NAME_FALLBACK
} from './update-case.ts';
import type { Request, Response } from 'express';
import { BOOLEAN_OPTIONS, type SaveParams } from '@planning-inspectorate/dynamic-forms';
import type { ManageService } from '../../../../service.js';
import {
	MAJOR_OR_NON_MAJOR_ID,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { FOLDER_SYNC_RESULT } from '../util/folders.ts';
import { S62aManageNotificationService } from '../util/notification-service.ts';
import { nestSharedDetails } from '@pins/crowndev-lib/testing/s62a-shared-details.ts';
import { s62aCaseToViewModel, type S62aCaseDbModel } from './view-model.ts';

type FolderUpdateArgs = { where: { id: string }; data: { deletedAt: Date | null } };

describe('buildS62aUpdateCase', () => {
	let mockDbSelectCalls: any[];
	let mockDbUpdateCalls: any[];
	let mockLoggerInfoCalls: any[];
	let mockLoggerWarnCalls: Array<{ msg: string; [key: string]: unknown }> = [];
	let mockFolderFindFirstCalls: unknown[];
	let mockFolderCreateCalls: Array<{ data: Record<string, unknown> }>;
	let mockFolderUpdateCalls: FolderUpdateArgs[];
	let liveAdviceFolder: { id: string } | null;
	let deletedAdviceFolder: { id: string } | null;
	let caseRecord: Record<string, unknown>;
	// The other case of a connected application's own dates, as stored
	let connectedCaseDates: { applicationValidDate: Date | null; targetDecisionDate: Date | null } | null;
	let mockDatesFindUniqueCalls: unknown[];
	let mockDatesUpsertCalls: Array<{ where: { s62aCaseId: string }; update: Record<string, unknown> }>;
	let mockService: ManageService;
	let mockReq: Partial<Request>;
	let mockRes: Partial<Response>;

	beforeEach(() => {
		mockDbUpdateCalls = [];
		mockDbSelectCalls = [];
		mockLoggerInfoCalls = [];
		mockLoggerWarnCalls = [];
		mockFolderFindFirstCalls = [];
		mockFolderCreateCalls = [];
		mockFolderUpdateCalls = [];
		liveAdviceFolder = null;
		deletedAdviceFolder = null;
		caseRecord = { id: 'case-123' };
		connectedCaseDates = null;
		mockDatesFindUniqueCalls = [];
		mockDatesUpsertCalls = [];

		const s62aDates = {
			findUnique: async (args: unknown) => {
				mockDatesFindUniqueCalls.push(args);
				return connectedCaseDates;
			},
			upsert: async (args: (typeof mockDatesUpsertCalls)[number]) => {
				mockDatesUpsertCalls.push(args);
				return {};
			}
		};

		const folder = {
			// The helper looks up the live folder first, then any soft-deleted one
			findFirst: async (args: { where: { deletedAt: unknown } }) => {
				mockFolderFindFirstCalls.push(args);
				return args.where.deletedAt === null ? liveAdviceFolder : deletedAdviceFolder;
			},
			create: async (args: { data: Record<string, unknown> }) => {
				mockFolderCreateCalls.push(args);
				return { id: 'folder-new' };
			},
			update: async (args: FolderUpdateArgs) => {
				mockFolderUpdateCalls.push(args);
				return { id: args.where.id };
			}
		};

		mockService = {
			db: {
				s62aCase: {
					findUnique: async (args: unknown) => {
						mockDbSelectCalls.push(args);
						// Fixtures are flat; the shared fields are nested under SharedDetails
						return nestSharedDetails(caseRecord);
					},
					update: async (args: unknown) => {
						mockDbUpdateCalls.push(args);
						return { id: 'case-123' };
					}
				},
				// Runs the callback against the same s62aCase mock, so tests that
				// override update still take effect inside the transaction
				$transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
					cb({ s62aCase: mockService.db.s62aCase, folder, s62aDates })
			},
			logger: {
				info: (obj: unknown, msg?: string) => {
					mockLoggerInfoCalls.push(typeof obj === 'string' ? { msg: obj } : { ...(obj as object), msg });
				},
				error: () => {},
				warn: (obj: unknown, msg?: string) => {
					mockLoggerWarnCalls.push(typeof obj === 'string' ? { msg: obj } : { ...(obj as object), msg });
				}
			},
			audit: {
				recordMany: async () => {}
			}
		} as unknown as ManageService;

		mockReq = {
			params: { id: 'case-123' },
			session: {}
		} as unknown as Request;

		mockRes = { locals: { fieldDisplayNames: {} } } as unknown as Partial<Response>;
	});

	it('bails early and does not call DB if answers payload is empty', async () => {
		const handler = buildS62aUpdateCase(mockService);

		await handler({
			req: mockReq,
			res: mockRes,
			data: { answers: {} }
		} as unknown as SaveParams);

		assert.strictEqual(mockDbUpdateCalls.length, 0, 'Database update should not be called');
		assert.strictEqual(mockLoggerInfoCalls[1]?.msg, 'No case updates to apply', 'Should log the early exit reason');
	});

	it('bails early and does not call DB if answers do not map to any valid update fields', async () => {
		const handler = buildS62aUpdateCase(mockService);

		await handler({
			req: mockReq,
			res: mockRes,
			data: { answers: { developmentDescription: undefined } }
		} as unknown as SaveParams);

		assert.strictEqual(mockDbUpdateCalls.length, 0, 'Database update should not be called');
		assert.strictEqual(
			mockLoggerInfoCalls[1]?.msg,
			'No valid database fields mapped for update',
			'Should log the mapper early exit reason'
		);
	});

	it('successfully calls Prisma update with mapped input and current date', async () => {
		const handler = buildS62aUpdateCase(mockService);

		await handler({
			req: mockReq,
			res: mockRes,
			data: { answers: { developmentDescription: 'An updated description' } }
		} as unknown as SaveParams);

		assert.strictEqual(mockDbUpdateCalls.length, 1, 'Database update should be called exactly once');

		const updateArgs = mockDbUpdateCalls[0];

		assert.deepStrictEqual(updateArgs.where, { id: 'case-123' }, 'Should query by the correct case ID');
		assert.strictEqual(
			updateArgs.data.SharedDetails.update.description,
			'An updated description',
			'Should map the description onto the shared details'
		);
		assert.ok(updateArgs.data.updatedDate instanceof Date, 'Should append a new updatedDate timestamp');

		assert.strictEqual(mockLoggerInfoCalls[1]?.msg, 'S62A case updated successfully', 'Should log success');
	});

	it('catches and delegates Prisma errors to wrapPrismaError', async () => {
		(mockService.db.s62aCase as any).update = async () => {
			throw new Error('Database connection failed');
		};

		const handler = buildS62aUpdateCase(mockService);

		await assert.rejects(async () => {
			await handler({
				req: mockReq,
				res: mockRes,
				data: { answers: { developmentDescription: 'Valid update' } }
			} as unknown as SaveParams);
		});
	});

	describe('update emails', () => {
		it('does not send any update emails if the case was publishedToLegacyGovUk (migrated)', async () => {
			const preNotificationMock = mock.method(
				S62aManageNotificationService.prototype,
				'processAcknowledgementPreNotification',
				async () => true
			);
			const preApplicationMock = mock.method(
				S62aManageNotificationService.prototype,
				'processAcknowledgementPreApplication',
				async () => true
			);
			const applicationReceivedMock = mock.method(
				S62aManageNotificationService.prototype,
				'processAcknowledgementApplicationReceived',
				async () => ({ wasSent: true })
			);
			const siteVisitMock = mock.method(
				S62aManageNotificationService.prototype,
				'processSiteVisitNotification',
				async () => ({ wasSent: true })
			);

			caseRecord = {
				id: 'case-123',
				publishedToLegacyGovUk: true,
				reference: 'REF-MIGRATED',
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
			};
			const handler = buildS62aUpdateCase(mockService);

			await handler({
				req: mockReq,
				res: mockRes,
				data: {
					answers: {
						notificationReceivedDate: '2026-10-30',
						applicationReceivedDate: new Date('2026-10-30'),
						siteVisitDate: new Date('2027-03-17')
					}
				}
			} as unknown as SaveParams);

			assert.strictEqual(siteVisitMock.mock.calls.length, 0);
			siteVisitMock.mock.restore();
			assert.strictEqual(preNotificationMock.mock.calls.length, 0);
			assert.strictEqual(preApplicationMock.mock.calls.length, 0);
			assert.strictEqual(applicationReceivedMock.mock.calls.length, 0);
			preNotificationMock.mock.restore();
			preApplicationMock.mock.restore();
			applicationReceivedMock.mock.restore();
		});

		it('does not send any update emails if the case is part of a connected application, as they are sent manually', async () => {
			const methods = [
				'processAcknowledgementPreNotification',
				'processAcknowledgementPreApplication',
				'processApplicantDecision',
				'processLpaDecision',
				'processRepresentationPublished',
				'processAcknowledgementApplicationReceived',
				'processInterestedPartyDecision',
				'processHearingNotification',
				'processSiteVisitNotification'
			] as const;
			const mocks = methods.map((method) =>
				mock.method(S62aManageNotificationService.prototype, method, async () => ({ wasSent: true }))
			);

			caseRecord = {
				id: 'case-123',
				publishedToLegacyGovUk: false,
				reference: 'S62A/2026/0000001',
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
				Cases: [
					{ id: 'case-123', reference: 'S62A/2026/0000001' },
					{ id: 'case-456', reference: 'S62A/2026/0000001/LBC' }
				]
			};
			const handler = buildS62aUpdateCase(mockService);

			await handler({
				req: mockReq,
				res: mockRes,
				data: {
					answers: {
						notificationReceivedDate: '2026-10-30',
						applicationReceivedDate: new Date('2026-10-30'),
						representationsPublishDate: new Date('2026-10-30'),
						siteVisitDate: new Date('2027-03-17')
					}
				}
			} as unknown as SaveParams);

			for (const [index, method] of methods.entries()) {
				assert.strictEqual(mocks[index].mock.calls.length, 0, method);
				mocks[index].mock.restore();
			}
			// Only the save itself, no email sent flags
			assert.strictEqual(mockDbUpdateCalls.length, 1);
		});

		it('delegates to acknowledgePreNotificationEmail when the case is not migrated', async () => {
			const processMock = mock.method(
				S62aManageNotificationService.prototype,
				'processAcknowledgementPreNotification',
				async () => true
			);

			caseRecord = { id: 'case-123', publishedToLegacyGovUk: false, reference: 'REF-NEW' };
			const handler = buildS62aUpdateCase(mockService);

			await handler({
				req: mockReq,
				res: mockRes,
				data: { answers: { notificationReceivedDate: '2026-10-30' } }
			} as unknown as SaveParams);

			assert.strictEqual(processMock.mock.calls.length, 1);
			processMock.mock.restore();
		});

		it('delegates to acknowledgePreApplicationEmail when the case is not migrated and is a pre-application', async () => {
			const processMock = mock.method(
				S62aManageNotificationService.prototype,
				'processAcknowledgementPreApplication',
				async () => true
			);

			caseRecord = {
				id: 'case-123',
				publishedToLegacyGovUk: false,
				reference: 'REF-PRE-APP',
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
			};
			const handler = buildS62aUpdateCase(mockService);

			await handler({
				req: mockReq,
				res: mockRes,
				data: { answers: { applicationReceivedDate: new Date('2026-10-30') } }
			} as unknown as SaveParams);

			assert.strictEqual(processMock.mock.calls.length, 1);
			processMock.mock.restore();
		});

		it('delegates to acknowledgeApplicationReceivedEmail when the case is not migrated and is an application', async () => {
			const processMock = mock.method(
				S62aManageNotificationService.prototype,
				'processAcknowledgementApplicationReceived',
				async () => ({ wasSent: true })
			);

			caseRecord = {
				id: 'case-123',
				publishedToLegacyGovUk: false,
				reference: 'REF-APP',
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
			};
			const handler = buildS62aUpdateCase(mockService);

			await handler({
				req: mockReq,
				res: mockRes,
				data: { answers: { applicationReceivedDate: new Date('2026-10-30') } }
			} as unknown as SaveParams);

			assert.strictEqual(processMock.mock.calls.length, 1);
			processMock.mock.restore();
		});

		it('does not trigger processRepresentationPublished if the case was publishedToLegacyGovUk (migrated)', async () => {
			const repPublishedMock = mock.method(
				S62aManageNotificationService.prototype,
				'processRepresentationPublished',
				async () => ({ wasSent: false })
			);

			caseRecord = {
				id: 'case-123',
				publishedToLegacyGovUk: true,
				reference: 'REF-MIGRATED'
			};
			const handler = buildS62aUpdateCase(mockService);

			await handler({
				req: mockReq,
				res: mockRes,
				data: {
					answers: {
						representationsPublishDate: new Date('2026-10-30')
					}
				}
			} as unknown as SaveParams);

			assert.strictEqual(repPublishedMock.mock.calls.length, 0);
			repPublishedMock.mock.restore();
		});

		it('delegates to representationPublishedEmail when representationsPublishDate is saved on a non-migrated case', async () => {
			const repPublishedMock = mock.method(
				S62aManageNotificationService.prototype,
				'processRepresentationPublished',
				async () => ({ wasSent: false })
			);

			caseRecord = {
				id: 'case-123',
				publishedToLegacyGovUk: false,
				reference: 'REF-NEW'
			};
			const handler = buildS62aUpdateCase(mockService);

			await handler({
				req: mockReq,
				res: mockRes,
				data: {
					answers: {
						representationsPublishDate: new Date('2026-10-30')
					}
				}
			} as unknown as SaveParams);

			assert.strictEqual(repPublishedMock.mock.calls.length, 1);
			repPublishedMock.mock.restore();
		});
	});

	describe('pre-application advice folder', () => {
		const save = (answers: Record<string, unknown>) =>
			buildS62aUpdateCase(mockService)({
				req: mockReq,
				res: mockRes,
				data: { answers }
			} as unknown as SaveParams);

		const onApplication = () => {
			caseRecord = { id: 'case-123', applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION };
		};

		const loggedChange = () =>
			mockLoggerInfoCalls.find((call) => call.msg === 'synced pre-application advice folder')?.change;

		describe('Yes - PINS or Yes - Council', () => {
			it('creates the folder when the case has never had one', async () => {
				onApplication();

				await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS });

				assert.strictEqual(mockFolderCreateCalls.length, 1);
				assert.strictEqual(mockFolderCreateCalls[0].data.displayName, 'Pre-application advice');
				assert.strictEqual(mockFolderCreateCalls[0].data.s62aCaseId, 'case-123');
				assert.strictEqual(loggedChange(), FOLDER_SYNC_RESULT.CREATED);
			});

			it('does the same for council advice', async () => {
				onApplication();

				await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL });

				assert.strictEqual(mockFolderCreateCalls.length, 1);
			});

			it('leaves an existing folder alone', async () => {
				onApplication();
				liveAdviceFolder = { id: 'folder-live' };

				await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL });

				assert.strictEqual(mockFolderCreateCalls.length, 0);
				assert.strictEqual(mockFolderUpdateCalls.length, 0);
				assert.strictEqual(loggedChange(), undefined, 'nothing changed, so nothing is logged');
			});

			it('restores a folder removed by an earlier No, rather than creating a new one', async () => {
				onApplication();
				deletedAdviceFolder = { id: 'folder-deleted' };

				await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS });

				assert.deepStrictEqual(mockFolderUpdateCalls, [{ where: { id: 'folder-deleted' }, data: { deletedAt: null } }]);
				assert.strictEqual(mockFolderCreateCalls.length, 0);
				assert.strictEqual(loggedChange(), FOLDER_SYNC_RESULT.RESTORED);
			});
		});

		describe('No', () => {
			it('soft-deletes the folder', async () => {
				onApplication();
				liveAdviceFolder = { id: 'folder-live' };

				await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO });

				assert.strictEqual(mockFolderUpdateCalls.length, 1);
				assert.deepStrictEqual(mockFolderUpdateCalls[0].where, { id: 'folder-live' });
				assert.ok(mockFolderUpdateCalls[0].data.deletedAt instanceof Date);
				assert.strictEqual(mockFolderCreateCalls.length, 0);
				assert.strictEqual(loggedChange(), FOLDER_SYNC_RESULT.DELETED);
			});

			it('does nothing when there is no folder to delete', async () => {
				onApplication();

				await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO });

				assert.strictEqual(mockFolderUpdateCalls.length, 0);
				assert.strictEqual(mockFolderCreateCalls.length, 0);
			});
		});

		describe('when the folder is left alone', () => {
			it('ignores a pre-application case', async () => {
				caseRecord = { id: 'case-123', applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION };
				liveAdviceFolder = { id: 'folder-live' };

				await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO });

				assert.strictEqual(mockFolderFindFirstCalls.length, 0);
				assert.strictEqual(mockFolderUpdateCalls.length, 0);
			});

			it('ignores a save of an unrelated field', async () => {
				onApplication();
				liveAdviceFolder = { id: 'folder-live' };

				await save({ developmentDescription: 'An updated description' });

				assert.strictEqual(mockFolderFindFirstCalls.length, 0);
				assert.strictEqual(mockFolderUpdateCalls.length, 0);
			});
		});

		it('saves the case and the folder change in the same transaction', async () => {
			onApplication();

			await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS });

			assert.strictEqual(mockDbUpdateCalls.length, 1);
			assert.strictEqual(mockFolderCreateCalls.length, 1);
		});
	});

	describe('derived dates audit', () => {
		let auditEntries: Array<{ action: string; metadata?: Record<string, unknown> }>;

		const save = (answers: Record<string, unknown>) =>
			buildS62aUpdateCase(mockService)({
				req: mockReq,
				res: mockRes,
				data: { answers }
			} as unknown as SaveParams);

		const savedTargetPublishDate = () => mockDbUpdateCalls.at(-1).data.S62aDates.upsert.update.targetPublishDate;

		const targetPublishDateEntries = () =>
			auditEntries.filter((entry) => entry.metadata?.fieldName === 'Target publish date');

		let auditErrors: unknown[];

		beforeEach(() => {
			auditEntries = [];
			auditErrors = [];
			mockRes = { locals: { fieldDisplayNames: {} } } as unknown as Partial<Response>;
			mockReq = {
				params: { id: 'case-123' },
				// Match however update-case.ts reads the user ID from the session
				session: { account: { localAccountId: 'user-1' } }
			} as unknown as Request;
			Object.assign(mockService, {
				audit: {
					recordMany: async (entries: typeof auditEntries) => {
						auditEntries.push(...entries);
					}
				}
			});
			// Surfaces swallowed audit errors instead of hiding them
			Object.assign(mockService.logger, {
				error: (obj: unknown) => {
					auditErrors.push(obj);
				}
			});
		});

		it('records the target publish date straight after the valid date that changed it', async () => {
			caseRecord = { id: 'case-123', S62aDates: { applicationValidDate: new Date('2026-01-05T00:00:00.000Z') } };

			await save({ applicationValidDate: new Date('2026-02-02T00:00:00.000Z') });

			assert.ok(savedTargetPublishDate() instanceof Date, 'the mapper should calculate a target publish date');
			assert.strictEqual(auditEntries.length, 2, `audit errors: ${JSON.stringify(auditErrors)}`);
			assert.notStrictEqual(auditEntries[0].metadata?.fieldName, 'Target publish date');
			assert.strictEqual(auditEntries[1].metadata?.fieldName, 'Target publish date');
			assert.strictEqual(auditEntries[1].metadata?.oldValue, '-');
		});

		it('does not record the target publish date when the recalculation gives the same date', async () => {
			const validDate = new Date('2026-02-02T00:00:00.000Z');

			// First save works out what the mapper calculates
			await save({ applicationValidDate: validDate });
			const calculated = savedTargetPublishDate();

			auditEntries = [];
			caseRecord = { id: 'case-123', S62aDates: { applicationValidDate: validDate, targetPublishDate: calculated } };

			await save({ applicationValidDate: validDate });

			assert.deepStrictEqual(targetPublishDateEntries(), []);
		});

		it('does not record any derived dates when an unrelated field is saved', async () => {
			await save({ developmentDescription: 'An updated description' });

			assert.deepStrictEqual(targetPublishDateEntries(), []);
		});
	});

	describe('site visit type change', () => {
		let auditEntries: Array<{ action: string; metadata?: Record<string, unknown> }>;

		const save = (answers: Record<string, unknown>) =>
			buildS62aUpdateCase(mockService)({
				req: mockReq,
				res: mockRes,
				data: { answers }
			} as unknown as SaveParams);

		const savedEvent = () => mockDbUpdateCalls.at(-1).data.SharedDetails.update.S62aEvent.upsert.update;

		const savedArsv = {
			id: 'case-123',
			S62aEvent: {
				siteVisitTypeId: 'access-required',
				siteVisitDate: new Date('2027-03-27T00:00:00Z'),
				siteVisitStartTime: new Date('2027-03-27T10:00:00Z'),
				siteVisitEndTime: new Date('2027-03-27T12:30:00Z')
			}
		};

		beforeEach(() => {
			auditEntries = [];
			// As the case details controller sets them, from the question titles
			mockRes = { locals: { fieldDisplayNames: { siteVisitDate: 'Site visit' } } } as unknown as Partial<Response>;
			mockReq = {
				params: { id: 'case-123' },
				session: { account: { localAccountId: 'user-1' } }
			} as unknown as Request;
			Object.assign(mockService, {
				audit: {
					recordMany: async (entries: typeof auditEntries) => {
						auditEntries.push(...entries);
					}
				}
			});
		});

		it('clears the saved site visit date and times when the type is changed', async () => {
			caseRecord = savedArsv;

			await save({ siteVisitTypeId: 'unaccompanied' });

			const event = savedEvent();
			assert.deepStrictEqual(event.SiteVisitType, { connect: { id: 'unaccompanied' } });
			assert.strictEqual(event.siteVisitDate, null);
			assert.strictEqual(event.siteVisitStartTime, null);
			assert.strictEqual(event.siteVisitEndTime, null);
		});

		it('records the cleared site visit as one entry in the case history', async () => {
			caseRecord = savedArsv;

			await save({ siteVisitTypeId: 'unaccompanied' });

			const siteVisitEntries = auditEntries.filter((entry) => entry.metadata?.fieldName === 'Site visit');
			assert.strictEqual(siteVisitEntries.length, 1, JSON.stringify(auditEntries));
			assert.strictEqual(siteVisitEntries[0].metadata?.oldValue, '27 March 2027, 10:00am to 12:30pm');
			assert.strictEqual(siteVisitEntries[0].metadata?.newValue, '-');
		});

		it('keeps the saved site visit details when the same type is saved again', async () => {
			caseRecord = savedArsv;

			await save({ siteVisitTypeId: 'access-required' });

			const event = savedEvent();
			assert.strictEqual(event.siteVisitDate, undefined);
			assert.strictEqual(event.siteVisitStartTime, undefined);
			assert.strictEqual(event.siteVisitEndTime, undefined);
		});

		it('records the site visit date and times as one entry when they are saved', async () => {
			caseRecord = { id: 'case-123', S62aEvent: { siteVisitTypeId: 'access-required' } };

			await save({
				siteVisitDate: new Date('2027-03-27T00:00:00Z'),
				siteVisitStartTime: new Date('2027-03-27T10:00:00Z'),
				siteVisitEndTime: new Date('2027-03-27T12:30:00Z')
			});

			const event = savedEvent();
			assert.deepStrictEqual(event.siteVisitStartTime, new Date('2027-03-27T10:00:00Z'));
			assert.deepStrictEqual(event.siteVisitEndTime, new Date('2027-03-27T12:30:00Z'));
			assert.deepStrictEqual(
				auditEntries.map((entry) => entry.metadata),
				[{ fieldName: 'Site visit', oldValue: '-', newValue: '27 March 2027, 10:00am to 12:30pm' }]
			);
		});
	});

	describe('connected applications', () => {
		type RecordedEntry = { caseId: string; action: string; metadata?: Record<string, unknown> };
		let auditEntries: RecordedEntry[];

		const planningCase = { id: 'case-123', reference: 'S62A/2026/0000001' };
		const lbcCase = { id: 'case-456', reference: 'S62A/2026/0000001/LBC' };

		const save = (answers: Record<string, unknown>) =>
			buildS62aUpdateCase(mockService)({
				req: mockReq,
				res: mockRes,
				data: { answers }
			} as unknown as SaveParams);

		const entriesFor = (caseId: string) => auditEntries.filter((entry) => entry.caseId === caseId);

		beforeEach(() => {
			auditEntries = [];
			caseRecord = {
				...planningCase,
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
				classificationId: MAJOR_OR_NON_MAJOR_ID.NON_MAJOR,
				eiaScreening: false,
				lpaReference: 'LPA/1',
				pressNoticeReference: 'PN/1',
				S62aDates: { applicationValidDate: new Date('2026-01-14T00:00:00Z') },
				Cases: [planningCase, lbcCase]
			};
			// As the case details controller sets them, from the question titles
			mockRes = {
				locals: { fieldDisplayNames: { classificationId: 'Major or non-major' } }
			} as unknown as Partial<Response>;
			mockReq = {
				params: { id: 'case-123' },
				session: { account: { localAccountId: 'user-1' } }
			} as unknown as Request;
			Object.assign(mockService, {
				audit: {
					recordMany: async (entries: RecordedEntry[]) => {
						auditEntries.push(...entries);
					}
				}
			});
		});

		it('saves a shared answer on the shared details, so the other case shows the change', async () => {
			// Both cases read the same shared details record
			const lbcRecord = nestSharedDetails({ ...lbcCase, pressNoticeReference: 'PN/1', Cases: [planningCase, lbcCase] });
			mockService.db.s62aCase.update = (async (args: { data: { SharedDetails?: { update: object } } }) => {
				mockDbUpdateCalls.push(args);
				Object.assign(lbcRecord.SharedDetails as object, args.data.SharedDetails?.update);
				return { id: 'case-123' };
			}) as unknown as typeof mockService.db.s62aCase.update;

			await save({ pressNoticeReference: 'PN/2' });

			assert.strictEqual(mockDbUpdateCalls[0].data.pressNoticeReference, undefined, 'not saved on the case itself');
			assert.strictEqual(mockDbUpdateCalls[0].data.SharedDetails.update.pressNoticeReference, 'PN/2');
			assert.strictEqual(s62aCaseToViewModel(lbcRecord as unknown as S62aCaseDbModel).pressNoticeReference, 'PN/2');
		});

		it('records a shared change on both cases, ending the connected case entry with the case it was made from', async () => {
			await save({ pressNoticeReference: 'PN/2' });

			assert.deepStrictEqual(
				entriesFor('case-123').map((entry) => entry.metadata),
				[{ fieldName: 'Press notice reference', oldValue: 'PN/1', newValue: 'PN/2' }]
			);
			assert.deepStrictEqual(
				entriesFor('case-456').map((entry) => entry.metadata),
				[
					{
						fieldName: 'Press notice reference',
						oldValue: 'PN/1',
						newValue: 'PN/2',
						connectedCaseReference: 'S62A/2026/0000001'
					}
				]
			);
		});

		it("records a change to the case's own answers on that case only", async () => {
			await save({ lpaReference: 'LPA/2' });

			assert.strictEqual(entriesFor('case-123').length, 1);
			assert.deepStrictEqual(entriesFor('case-456'), []);
		});

		it('records only the shared changes on the other case when a save has both', async () => {
			await save({ lpaReference: 'LPA/2', pressNoticeReference: 'PN/2' });

			assert.strictEqual(entriesFor('case-123').length, 2);
			assert.deepStrictEqual(
				entriesFor('case-456').map((entry) => entry.metadata?.fieldName),
				['Press notice reference']
			);
		});

		it("does not update the other case's target dates when this case's valid date changes", async () => {
			await save({ applicationValidDate: new Date('2026-02-04T00:00:00Z') });

			assert.strictEqual(mockDatesFindUniqueCalls.length, 0);
			assert.strictEqual(mockDatesUpsertCalls.length, 0);
			assert.ok(mockDbUpdateCalls[0].data.S62aDates.upsert.update.targetDecisionDate instanceof Date);
			assert.deepStrictEqual(entriesFor('case-456'), []);
		});

		it("recalculates the other case's target decision date from its own valid date when the classification changes", async () => {
			connectedCaseDates = {
				applicationValidDate: new Date('2026-01-07T00:00:00Z'),
				// 8 weeks, non-major
				targetDecisionDate: new Date('2026-03-04T00:00:00Z')
			};

			await save({ classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR });

			// 13 weeks, major. Wed 8 April 2026 UK midnight, in BST
			const expected = new Date('2026-04-07T23:00:00Z');
			assert.deepStrictEqual(mockDatesUpsertCalls, [
				{
					where: { s62aCaseId: 'case-456' },
					create: { s62aCaseId: 'case-456', targetDecisionDate: expected },
					update: { targetDecisionDate: expected }
				}
			]);
			// This case's own target decision date comes from its own valid date
			assert.deepStrictEqual(
				mockDbUpdateCalls[0].data.S62aDates.upsert.update.targetDecisionDate,
				new Date('2026-04-14T23:00:00Z')
			);

			const connectedEntries = entriesFor('case-456');
			assert.deepStrictEqual(
				connectedEntries.map((entry) => [entry.metadata?.fieldName, entry.metadata?.connectedCaseReference]),
				[
					['Major or non-major', 'S62A/2026/0000001'],
					['Target decision date', 'S62A/2026/0000001']
				]
			);
			assert.strictEqual(connectedEntries[1].metadata?.oldValue, '4 March 2026');
			assert.strictEqual(connectedEntries[1].metadata?.newValue, '8 April 2026');
		});

		it("leaves the other case's target decision date alone when the recalculation gives the same date", async () => {
			connectedCaseDates = {
				applicationValidDate: new Date('2026-01-07T00:00:00Z'),
				targetDecisionDate: new Date('2026-03-04T00:00:00Z')
			};

			// Still non-major, so still 8 weeks
			await save({ eiaScreening: false });

			assert.strictEqual(mockDatesFindUniqueCalls.length, 1);
			assert.strictEqual(mockDatesUpsertCalls.length, 0);
			assert.deepStrictEqual(
				entriesFor('case-456').filter((entry) => entry.metadata?.fieldName === 'Target decision date'),
				[]
			);
		});

		it("clears the other case's target decision date when it has no valid date", async () => {
			connectedCaseDates = { applicationValidDate: null, targetDecisionDate: new Date('2026-03-04T00:00:00Z') };

			await save({ classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR });

			assert.strictEqual(mockDatesUpsertCalls[0].update.targetDecisionDate, null);
		});

		it('adds the pre-application advice folder to both cases, and records it on both', async () => {
			await save({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS });

			assert.deepStrictEqual(
				mockFolderCreateCalls.map((call) => call.data.s62aCaseId),
				['case-123', 'case-456']
			);
			const folderEntries = auditEntries.filter((entry) => entry.action === 'FOLDER_CREATED');
			assert.deepStrictEqual(
				folderEntries.map((entry) => [entry.caseId, entry.metadata?.connectedCaseReference]),
				[
					['case-123', undefined],
					['case-456', 'S62A/2026/0000001']
				]
			);
		});

		it('does not touch another case when the case is not connected', async () => {
			caseRecord = { ...caseRecord, Cases: [planningCase] };

			await save({ classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR, pressNoticeReference: 'PN/2' });

			assert.strictEqual(mockDatesFindUniqueCalls.length, 0);
			assert.deepStrictEqual(entriesFor('case-456'), []);
		});

		it('still saves when recording on the other case fails', async () => {
			const errors: unknown[] = [];
			Object.assign(mockService.logger, { error: (obj: unknown) => errors.push(obj) });
			Object.assign(mockService, {
				audit: {
					recordMany: async (entries: RecordedEntry[]) => {
						if (entries[0].caseId === 'case-456') throw new Error('Audit unavailable');
						auditEntries.push(...entries);
					}
				}
			});

			await save({ pressNoticeReference: 'PN/2' });

			assert.strictEqual(mockDbUpdateCalls.length, 1);
			assert.strictEqual(entriesFor('case-123').length, 1);
			assert.strictEqual(errors.length, 1);
		});
	});
});

describe('acknowledgePreNotificationEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processAcknowledgementPreNotification', async () => Promise.resolve(true));

		mockService = {
			db: {},
			logger: {}
		} as unknown as ManageService;

		mockSendFn = mock.fn();
	});

	it('returns early without doing anything if the notification received date is not in the answers payload', () => {
		const answers = { developmentDescription: 'New Description' };
		const previousCase = { reference: 'REF-123' };

		acknowledgePreNotificationEmail(
			answers,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementPreNotification as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early without doing anything if the acknowledge pre-notification email has already been sent', () => {
		const answers = { notificationReceivedDate: '2026-10-30T12:00:00.000Z' };
		const previousCase = { reference: 'REF-123', acknowledgePreNotificationEmailSent: BOOLEAN_OPTIONS.YES };

		acknowledgePreNotificationEmail(
			answers as any,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementPreNotification as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('processes the email and delegates to sendNotificationFn when conditions are met', async () => {
		const answers = { notificationReceivedDate: '2026-10-30T12:00:00.000Z' };
		const previousCase = {
			reference: 'REF-123',
			acknowledgePreNotificationEmailSent: undefined,
			applicationPhaseId: 'APP'
		};

		const mockReq = {
			session: {
				account: {
					localAccountId: 'user-123'
				}
			}
		} as any;

		acknowledgePreNotificationEmail(
			answers as any,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementPreNotification as any).mock.calls.length, 1);

		const mergedAnswers = (mockNotificationService.processAcknowledgementPreNotification as any).mock.calls[0]
			.arguments[0];
		assert.strictEqual(mergedAnswers.notificationReceivedDate, '2026-10-30T12:00:00.000Z');
		assert.strictEqual(mergedAnswers.reference, 'REF-123');

		assert.strictEqual(mockSendFn.mock.calls.length, 1);
		const sendArgs = mockSendFn.mock.calls[0].arguments;

		assert.ok(sendArgs[0] instanceof Promise);
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'acknowledgePreNotificationEmailSent');
		assert.strictEqual(sendArgs[4], 'Send Acknowledgement Pre-notification (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
	});
});

describe('acknowledgePreApplicationEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockReq: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processAcknowledgementPreApplication', async () => Promise.resolve(true));

		mockService = {
			db: {},
			logger: {}
		} as unknown as ManageService;

		mockSendFn = mock.fn();
		mockReq = {
			session: {
				account: {
					localAccountId: 'user-123'
				}
			}
		};
	});

	it('returns early without doing anything if applicationReceivedDate is not in the answers payload', () => {
		const answers = { developmentDescription: 'New Description' };
		const previousCase = {
			reference: 'REF-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
		};

		acknowledgePreApplicationEmail(
			answers as any,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementPreApplication as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early without doing anything if the case is not a pre-application phase', () => {
		const answers = { applicationReceivedDate: new Date('2026-10-30') };
		const previousCase = {
			reference: 'REF-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
		};

		acknowledgePreApplicationEmail(
			answers as any,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementPreApplication as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early without doing anything if the acknowledge pre-application email has already been sent', () => {
		const answers = { applicationReceivedDate: new Date('2026-10-30') };
		const previousCase = {
			reference: 'REF-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
			acknowledgePreApplicationEmailSent: BOOLEAN_OPTIONS.YES
		};

		acknowledgePreApplicationEmail(
			answers as any,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementPreApplication as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('processes the email and delegates to sendNotificationFn when conditions are met', () => {
		const receivedDate = new Date('2026-10-30T12:00:00.000Z');
		const answers = { applicationReceivedDate: receivedDate };
		const previousCase = {
			reference: 'REF-PRE-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
			acknowledgePreApplicationEmailSent: undefined
		};

		acknowledgePreApplicationEmail(
			answers as any,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementPreApplication as any).mock.calls.length, 1);

		const [mergedAnswers, referenceArg] = (mockNotificationService.processAcknowledgementPreApplication as any).mock
			.calls[0].arguments;

		assert.strictEqual(mergedAnswers.applicationReceivedDate, receivedDate);
		assert.strictEqual(mergedAnswers.reference, 'REF-PRE-123');
		assert.strictEqual(referenceArg, 'REF-PRE-123');

		assert.strictEqual(mockSendFn.mock.calls.length, 1);
		const sendArgs = mockSendFn.mock.calls[0].arguments;

		assert.ok(sendArgs[0] instanceof Promise);
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'acknowledgePreApplicationEmailSent');
		assert.strictEqual(sendArgs[4], 'Send Acknowledgement Pre-notification (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
	});
});

describe('applicantDecisionEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockReq: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processApplicantDecision', async () => Promise.resolve({ wasSent: true }));

		mockService = {
			s62aPortalBaseUrl: 'TEST',
			db: {},
			logger: {}
		} as unknown as ManageService;

		mockSendFn = mock.fn();
		mockReq = {
			session: {
				account: {
					localAccountId: 'user-123'
				}
			}
		};
	});

	it('returns early without doing anything if decisionDate is not in the answers payload', () => {
		const answers = { developmentDescription: 'New Description' };
		const previousCase = { id: 'case-123', reference: 'REF-123' };

		applicantDecisionEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processApplicantDecision as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early without doing anything if applicantDecisionEmailSent is already YES', () => {
		const answers = { decisionDate: new Date('2026-10-30') };
		const previousCase = {
			id: 'case-123',
			reference: 'REF-123',
			applicantDecisionEmailSent: BOOLEAN_OPTIONS.YES
		};

		applicantDecisionEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processApplicantDecision as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('processes the email and delegates to sendNotificationFn when conditions are met', () => {
		const decisionDate = new Date('2026-10-30T12:00:00.000Z');
		const answers = { decisionDate, developmentDescription: 'Approved Development' };
		const previousCase = {
			id: 'case-123',
			reference: 'REF-DEC-123',
			applicantDecisionEmailSent: undefined,
			siteAddress: { line1: '123 High Street' }
		};

		applicantDecisionEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processApplicantDecision as any).mock.calls.length, 1);

		const [mergedAnswers, referenceArg, appInfoLinkArg] = (mockNotificationService.processApplicantDecision as any).mock
			.calls[0].arguments;

		assert.strictEqual(mergedAnswers.decisionDate, decisionDate);
		assert.strictEqual(mergedAnswers.reference, 'REF-DEC-123');
		assert.strictEqual(mergedAnswers.developmentDescription, 'Approved Development');
		assert.strictEqual(referenceArg, 'REF-DEC-123');
		assert.strictEqual(appInfoLinkArg, 'TEST/applications/case-123/application-information');

		assert.strictEqual(mockSendFn.mock.calls.length, 1);
		const sendArgs = mockSendFn.mock.calls[0].arguments;

		assert.ok(sendArgs[0] instanceof Promise);
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'applicantDecisionEmailSent');
		assert.strictEqual(sendArgs[4], 'Send Applicant Decision Notification (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
	});
});

describe('lpaDecisionEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockReq: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processLpaDecision', async () => Promise.resolve({ wasSent: true }));

		mockService = {
			s62aPortalBaseUrl: 'TEST',
			db: {},
			logger: {}
		} as unknown as ManageService;

		mockSendFn = mock.fn();
		mockReq = {
			session: {
				account: {
					localAccountId: 'user-123'
				}
			}
		};
	});

	it('returns early without doing anything if decisionDate is not in the answers payload', () => {
		const answers = { developmentDescription: 'New Description' };
		const previousCase = { id: 'case-123', reference: 'REF-123' };

		lpaDecisionEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processLpaDecision as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early without doing anything if lpaDecisionEmailSent is already YES', () => {
		const answers = { decisionDate: new Date('2026-10-30') };
		const previousCase = {
			id: 'case-123',
			reference: 'REF-123',
			lpaDecisionEmailSent: BOOLEAN_OPTIONS.YES
		};

		lpaDecisionEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processLpaDecision as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('processes the email and delegates to sendNotificationFn when conditions are met', () => {
		const decisionDate = new Date('2026-10-30T12:00:00.000Z');
		const answers = { decisionDate, developmentDescription: 'Approved Development' };
		const previousCase = {
			id: 'case-123',
			reference: 'REF-LPA-123',
			lpaDecisionEmailSent: undefined,
			siteAddress: { line1: '123 High Street' }
		};

		lpaDecisionEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processLpaDecision as any).mock.calls.length, 1);

		const [mergedAnswers, referenceArg, appInfoLinkArg] = (mockNotificationService.processLpaDecision as any).mock
			.calls[0].arguments;

		assert.strictEqual(mergedAnswers.decisionDate, decisionDate);
		assert.strictEqual(mergedAnswers.reference, 'REF-LPA-123');
		assert.strictEqual(mergedAnswers.developmentDescription, 'Approved Development');
		assert.strictEqual(referenceArg, 'REF-LPA-123');
		assert.strictEqual(appInfoLinkArg, 'TEST/applications/case-123/application-information');

		assert.strictEqual(mockSendFn.mock.calls.length, 1);
		const sendArgs = mockSendFn.mock.calls[0].arguments;

		assert.ok(sendArgs[0] instanceof Promise);
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'lpaDecisionEmailSent');
		assert.strictEqual(sendArgs[4], 'Send LPA Decision Notification (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
	});
});

describe('representationPublishedEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockReq: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processRepresentationPublished', async () =>
			Promise.resolve({ wasSent: true })
		);

		mockService = {
			s62aPortalBaseUrl: 'https://portal.example.gov.uk',
			db: { marker: 'db' },
			logger: {}
		} as unknown as ManageService;

		mockSendFn = mock.fn();
		mockReq = {
			session: {
				account: {
					localAccountId: 'user-123'
				}
			}
		};
	});

	it('returns early without doing anything if representationsPublishDate is not in the answers payload', () => {
		const answers = { developmentDescription: 'New Description' };
		const previousCase = { id: 'case-123', reference: 'REF-123' };

		representationPublishedEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processRepresentationPublished as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('merges previousCase with answers and delegates to sendNotificationFn with null flagField', () => {
		const repsPublishDate = new Date('2026-10-30T00:00:00.000Z');
		const publishDate = new Date('2026-10-01T00:00:00.000Z');
		const answers = { representationsPublishDate: repsPublishDate };
		const previousCase = {
			id: 'case-123',
			reference: 'REF-REP-123',
			publishDate,
			siteAddress: { line1: '123 High Street' }
		};

		representationPublishedEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processRepresentationPublished as any).mock.calls.length, 1);

		const [mergedCaseArg, dbArg, portalUrlArg] = (mockNotificationService.processRepresentationPublished as any).mock
			.calls[0].arguments;

		assert.strictEqual(mergedCaseArg.id, 'case-123');
		assert.strictEqual(mergedCaseArg.reference, 'REF-REP-123');
		assert.strictEqual(mergedCaseArg.publishDate, publishDate);
		assert.strictEqual(mergedCaseArg.representationsPublishDate, repsPublishDate);
		assert.strictEqual(dbArg, mockService.db);
		assert.strictEqual(portalUrlArg, 'https://portal.example.gov.uk');

		assert.strictEqual(mockSendFn.mock.calls.length, 1);
		const sendArgs = mockSendFn.mock.calls[0].arguments;

		assert.ok(sendArgs[0] instanceof Promise);
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], null);
		assert.strictEqual(sendArgs[4], 'Send Representation Published Notification (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
	});
});

describe('acknowledgeApplicationReceivedEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockReq: any;
	let mockRes: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processAcknowledgementApplicationReceived', async () =>
			Promise.resolve({ wasSent: true })
		);

		mockService = {
			s62aMajorContactEmail: 'major@test.com',
			s62aNonMajorContactEmail: 'non-major@test.com',
			db: {},
			logger: {}
		} as unknown as ManageService;

		mockSendFn = mock.fn();
		mockReq = {
			session: {
				account: {
					localAccountId: 'user-123'
				}
			}
		};
		mockRes = {} as unknown as Partial<Response>;
	});

	it('returns early without doing anything if applicationReceivedDate is not in the answers payload', () => {
		const answers = { developmentDescription: 'New Description' };
		const previousCase = {
			reference: 'REF-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
		};

		acknowledgeApplicationReceivedEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementApplicationReceived as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early without doing anything if the case is not an application phase', () => {
		const answers = { applicationReceivedDate: new Date('2026-10-30') };
		const previousCase = {
			reference: 'REF-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
		};

		acknowledgeApplicationReceivedEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementApplicationReceived as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early without doing anything if acknowledgeApplicationReceivedEmailSent is already YES', () => {
		const answers = { applicationReceivedDate: new Date('2026-10-30') };
		const previousCase = {
			reference: 'REF-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
			acknowledgeApplicationReceivedEmailSent: BOOLEAN_OPTIONS.YES
		};

		acknowledgeApplicationReceivedEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementApplicationReceived as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('processes the email and delegates to sendNotificationFn when conditions are met', () => {
		const receivedDate = new Date('2026-10-30T12:00:00.000Z');
		const answers = { applicationReceivedDate: receivedDate, developmentDescription: 'New Application' };
		const previousCase = {
			reference: 'REF-APP-123',
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
			acknowledgeApplicationReceivedEmailSent: undefined
		};

		acknowledgeApplicationReceivedEmail(
			answers as any,
			previousCase as any,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockRes,
			mockSendFn
		);

		assert.strictEqual((mockNotificationService.processAcknowledgementApplicationReceived as any).mock.calls.length, 1);

		const [mergedAnswers, referenceArg, emailsArg] = (
			mockNotificationService.processAcknowledgementApplicationReceived as any
		).mock.calls[0].arguments;

		assert.strictEqual(mergedAnswers.applicationReceivedDate, receivedDate);
		assert.strictEqual(mergedAnswers.reference, 'REF-APP-123');
		assert.strictEqual(mergedAnswers.developmentDescription, 'New Application');
		assert.strictEqual(referenceArg, 'REF-APP-123');
		assert.deepStrictEqual(emailsArg, { major: 'major@test.com', nonMajor: 'non-major@test.com' });

		assert.strictEqual(mockSendFn.mock.calls.length, 1);
		const sendArgs = mockSendFn.mock.calls[0].arguments;

		assert.ok(sendArgs[0] instanceof Promise);
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'acknowledgeApplicationReceivedEmailSent');
		assert.strictEqual(sendArgs[4], 'Send Acknowledgement of Application Received (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
	});
});

describe('interestedPartyDecisionEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockReq: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processInterestedPartyDecision', async () =>
			Promise.resolve({ wasSent: true })
		);

		mockService = {
			s62aPortalBaseUrl: 'TEST',
			db: { marker: 'db' },
			logger: {}
		} as unknown as ManageService;

		mockSendFn = mock.fn();
		mockReq = { session: { account: { localAccountId: 'user-123' } } };
	});

	const callTrigger = (answers: any, previousCase: any) =>
		interestedPartyDecisionEmail(
			answers,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

	it('returns early if decisionDate is not in the answers payload', () => {
		callTrigger({ developmentDescription: 'New Description' }, { id: 'case-123', reference: 'REF-123' });

		assert.strictEqual((mockNotificationService.processInterestedPartyDecision as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('returns early if interestedPartyDecisionEmailSent is already YES', () => {
		callTrigger(
			{ decisionDate: new Date('2026-10-30') },
			{ id: 'case-123', reference: 'REF-123', interestedPartyDecisionEmailSent: BOOLEAN_OPTIONS.YES }
		);

		assert.strictEqual((mockNotificationService.processInterestedPartyDecision as any).mock.calls.length, 0);
		assert.strictEqual(mockSendFn.mock.calls.length, 0);
	});

	it('processes the email with the case id, reference, app info link and db', () => {
		const decisionDate = new Date('2026-10-30T12:00:00.000Z');

		callTrigger(
			{ decisionDate, developmentDescription: 'Approved Development' },
			{ id: 'case-123', reference: 'REF-IP-123', siteAddress: { line1: '123 High Street' } }
		);

		const processMock = (mockNotificationService.processInterestedPartyDecision as any).mock;
		assert.strictEqual(processMock.calls.length, 1);

		const [mergedAnswers, caseIdArg, referenceArg, appInfoLinkArg, dbArg] = processMock.calls[0].arguments;
		assert.strictEqual(mergedAnswers.decisionDate, decisionDate);
		assert.strictEqual(mergedAnswers.developmentDescription, 'Approved Development');
		assert.strictEqual(caseIdArg, 'case-123');
		assert.strictEqual(referenceArg, 'REF-IP-123');
		assert.strictEqual(appInfoLinkArg, 'TEST/applications/case-123/application-information');
		assert.strictEqual(dbArg, mockService.db);

		const sendArgs = mockSendFn.mock.calls[0].arguments;
		assert.ok(sendArgs[0] instanceof Promise);
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'interestedPartyDecisionEmailSent');
		assert.strictEqual(sendArgs[4], 'Send Interested Party Decision Notification (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
		assert.strictEqual(sendArgs.length, 6);
	});
});

describe('hearingNotificationEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockResolveName: any;
	let mockReq: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processHearingNotification', async () => ({ wasSent: true }));
		mockService = {
			s62aPortalBaseUrl: 'https://portal.example',
			s62aMajorContactEmail: 'major@test.com',
			s62aNonMajorContactEmail: 'non-major@test.com',
			db: { marker: 'db' },
			logger: {}
		} as unknown as ManageService;
		mockSendFn = mock.fn();
		mockResolveName = mock.fn(async () => 'Ivy Inspector');
		mockReq = { session: { account: { localAccountId: 'user-123' } } };
	});

	const callTrigger = (answers: any, previousCase: any) =>
		hearingNotificationEmail(
			answers,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn,
			mockResolveName
		);

	it('does nothing if the hearing date is not in the answers payload', () => {
		callTrigger({ venue: 'New venue' }, { id: 'case-123', reference: 'REF-1' });

		assert.strictEqual((mockNotificationService.processHearingNotification as any).mock.callCount(), 0);
		assert.strictEqual(mockSendFn.mock.callCount(), 0);
	});

	it('does nothing if the hearing notification was already sent (Scenario 4)', () => {
		callTrigger(
			{ hearingDate: new Date('2027-03-15T10:00:00Z') },
			{ id: 'case-123', reference: 'REF-1', hearingNotificationEmailSent: BOOLEAN_OPTIONS.YES }
		);

		assert.strictEqual(mockResolveName.mock.callCount(), 0);
		assert.strictEqual((mockNotificationService.processHearingNotification as any).mock.callCount(), 0);
		assert.strictEqual(mockSendFn.mock.callCount(), 0);
	});

	it('sends with the case context and sets the hearing flag on first save (Scenario 2)', async () => {
		const hearingDate = new Date('2027-03-15T10:00:00Z');
		const previousCase = { id: 'case-123', reference: 'REF-1', venue: 'Bristol Council House' };

		callTrigger({ hearingDate }, previousCase);

		const sendArgs = mockSendFn.mock.calls[0].arguments;
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'hearingNotificationEmailSent');
		assert.strictEqual(sendArgs[4], 'Send Hearing Notification (Update)');
		assert.strictEqual(sendArgs[5], mockReq);
		assert.deepStrictEqual(await sendArgs[0], { wasSent: true });

		assert.deepStrictEqual(mockResolveName.mock.calls[0].arguments, [previousCase, mockService, mockReq]);

		const [mergedAnswers, context, db] = (mockNotificationService.processHearingNotification as any).mock.calls[0]
			.arguments;
		assert.strictEqual(mergedAnswers.hearingDate, hearingDate);
		assert.strictEqual(mergedAnswers.venue, 'Bristol Council House');
		assert.deepStrictEqual(context, {
			caseId: 'case-123',
			reference: 'REF-1',
			applicationWebLink: 'https://portal.example/applications/case-123/application-information',
			appointedPersonName: 'Ivy Inspector',
			emails: { major: 'major@test.com', nonMajor: 'non-major@test.com' }
		});
		assert.strictEqual(db, mockService.db);
	});
});

describe('resolveHearingInspectorName', () => {
	const logger = () => ({ warn: mock.fn(), info: mock.fn() });
	const previousCase = (inspectors?: any[]) => ({ id: 'case-123', manageCaseTeamInspectors: inspectors }) as any;
	const serviceWith = (members: { id: string; displayName: string }[] | Error, log = logger()) =>
		({
			logger: log,
			entraGroupIds: {
				caseOfficers: 'g1',
				inspectors: 'g2',
				s62aInspectors: 'g3',
				s62aReaders: 'g4',
				s62aPlanningOfficers: 'g5'
			},
			getEntraClient: () => ({
				listAllGroupMembers: async (groupId: string) => {
					if (members instanceof Error) throw members;
					return groupId === 'g3' ? members : [];
				}
			})
		}) as unknown as ManageService;
	const req = { session: {} } as unknown as Request;

	it('returns the display name of the inspector holding the hearing from Entra', async () => {
		const name = await resolveHearingInspectorName(
			previousCase([
				{ id: '1', inspectorId: 'entra-old', inspectorAppointedDate: new Date('2026-01-01') },
				{ id: '2', inspectorId: 'entra-new', inspectorAppointedDate: new Date('2026-06-01') }
			]),
			serviceWith([
				{ id: 'entra-old', displayName: 'Old Inspector' },
				{ id: 'entra-new', displayName: 'New Inspector' }
			]),
			req
		);

		assert.strictEqual(name, 'New Inspector');
	});

	it('falls back to a generic name, with a warning, when the inspector is not in Entra', async () => {
		const log = logger();
		const name = await resolveHearingInspectorName(
			previousCase([{ id: '1', inspectorId: 'entra-gone' }]),
			serviceWith([{ id: 'someone-else', displayName: 'Someone Else' }], log),
			req
		);

		assert.strictEqual(name, HEARING_INSPECTOR_NAME_FALLBACK);
		assert.strictEqual(log.warn.mock.callCount(), 1);
	});

	it('falls back to a generic name when the Entra lookup fails', async () => {
		const name = await resolveHearingInspectorName(
			previousCase([{ id: '1', inspectorId: 'entra-1' }]),
			serviceWith(new Error('Graph down')),
			req
		);

		assert.strictEqual(name, HEARING_INSPECTOR_NAME_FALLBACK);
	});

	it('falls back to a generic name when the case has no inspector', async () => {
		const name = await resolveHearingInspectorName(previousCase([]), serviceWith([]), req);

		assert.strictEqual(name, HEARING_INSPECTOR_NAME_FALLBACK);
	});
});

describe('siteVisitNotificationEmail', () => {
	let mockNotificationService: S62aManageNotificationService;
	let mockService: ManageService;
	let mockSendFn: any;
	let mockReq: any;

	beforeEach(() => {
		mockNotificationService = new S62aManageNotificationService(null, null as any);
		mock.method(mockNotificationService, 'processSiteVisitNotification', async () => ({ wasSent: true }));
		mockService = {
			s62aMajorContactEmail: 'major@test.com',
			s62aNonMajorContactEmail: 'non-major@test.com'
		} as unknown as ManageService;
		mockSendFn = mock.fn();
		mockReq = { session: { account: { localAccountId: 'user-123' } } };
	});

	const callTrigger = (answers: any, previousCase: any) =>
		siteVisitNotificationEmail(
			answers,
			previousCase,
			mockNotificationService,
			mockService,
			'case-123',
			mockReq,
			mockSendFn
		);

	it('does nothing if the site visit date is not in the answers payload (e.g. only the type was saved)', () => {
		callTrigger({ siteVisitTypeId: 'unaccompanied' }, { id: 'case-123', reference: 'REF-1' });

		assert.strictEqual((mockNotificationService.processSiteVisitNotification as any).mock.callCount(), 0);
		assert.strictEqual(mockSendFn.mock.callCount(), 0);
	});

	it('does nothing when the site visit date is cleared', () => {
		callTrigger({ siteVisitDate: null }, { id: 'case-123', reference: 'REF-1' });

		assert.strictEqual(mockSendFn.mock.callCount(), 0);
	});

	it('does nothing if the site visit email was already sent (Scenario 4)', () => {
		callTrigger(
			{ siteVisitDate: new Date('2027-03-17') },
			{ id: 'case-123', reference: 'REF-1', siteVisitNotificationEmailSent: BOOLEAN_OPTIONS.YES }
		);

		assert.strictEqual((mockNotificationService.processSiteVisitNotification as any).mock.callCount(), 0);
		assert.strictEqual(mockSendFn.mock.callCount(), 0);
	});

	it('sends with the saved case data and sets the site visit flag on first save (Scenarios 1, 2 and 7)', async () => {
		const siteVisitDate = new Date('2027-03-17');
		const previousCase = {
			id: 'case-123',
			reference: 'REF-1',
			siteVisitTypeId: 'unaccompanied',
			developmentDescription: 'Homes'
		};

		callTrigger({ siteVisitDate }, previousCase);

		const sendArgs = mockSendFn.mock.calls[0].arguments;
		assert.deepStrictEqual(await sendArgs[0], { wasSent: true });
		assert.strictEqual(sendArgs[1], mockService);
		assert.strictEqual(sendArgs[2], 'case-123');
		assert.strictEqual(sendArgs[3], 'siteVisitNotificationEmailSent');
		assert.strictEqual(sendArgs[4], 'Send Site Visit Notification (Update)');
		// the request carries the officer who saved the date, for the case history
		assert.strictEqual(sendArgs[5], mockReq);

		const [mergedAnswers, context] = (mockNotificationService.processSiteVisitNotification as any).mock.calls[0]
			.arguments;
		assert.strictEqual(mergedAnswers.siteVisitDate, siteVisitDate);
		assert.strictEqual(mergedAnswers.siteVisitTypeId, 'unaccompanied');
		assert.strictEqual(mergedAnswers.developmentDescription, 'Homes');
		assert.deepStrictEqual(context, {
			reference: 'REF-1',
			emails: { major: 'major@test.com', nonMajor: 'non-major@test.com' }
		});
	});
});
