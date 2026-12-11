import assert from 'assert';
import { describe, it } from 'node:test';
import { buildApplicationInformationPage } from './controller.ts';
import type { S62APortalService } from '#service';
import { nestSharedDetails } from '@pins/crowndev-lib/testing/s62a-shared-details.ts';

describe('buildApplicationInformationPage', () => {
	const validUuid = '123e4567-e89b-12d3-a456-426614174000';

	it('should exit early and not query DB if applicationId is an invalid UUID', async (context) => {
		const dbMock = {
			s62aCase: {
				findUnique: context.mock.fn()
			}
		};
		const service = { db: dbMock } as unknown as S62APortalService;

		const req = {
			params: { applicationId: 'invalid-format-id' },
			originalUrl: '/applications/invalid-format-id/info'
		} as any;

		const res = {
			status: context.mock.fn(() => res),
			render: context.mock.fn(),
			send: context.mock.fn()
		} as any;

		const handler = buildApplicationInformationPage(service);
		await handler(req, res, context.mock.fn() as any);

		assert.strictEqual(dbMock.s62aCase.findUnique.mock.callCount(), 0);
	});

	it('should exit early if the application is not found in the database', async (context) => {
		const dbMock = {
			s62aCase: {
				findUnique: context.mock.fn(async () => null)
			}
		};
		const service = { db: dbMock } as unknown as S62APortalService;

		const req = {
			params: { applicationId: validUuid },
			originalUrl: `/applications/${validUuid}/info`
		} as any;

		const res = {
			status: context.mock.fn(() => res),
			render: context.mock.fn(),
			send: context.mock.fn()
		} as any;

		const handler = buildApplicationInformationPage(service);
		await handler(req, res, context.mock.fn() as any);

		assert.strictEqual(dbMock.s62aCase.findUnique.mock.callCount(), 1);

		const renderCalls = res.render.mock.calls;
		const targetViewCall = renderCalls.find(
			(c: any) => c.arguments[0] === 'views/applications/view/application-info/view.njk'
		);
		assert.strictEqual(targetViewCall, undefined);
	});

	it('should render the application info template with the correct payload', async (context) => {
		const mockDbCase = {
			id: validUuid,
			reference: 'S62A/2026/0001',
			stageId: 'consultation',
			S62aDates: { withdrawnDate: null },
			Type: { name: 'Standard' },
			Lpa: { name: 'Local Authority' },
			SecondaryLpa: null,
			S62aToApplicants: [],
			ApplicantType: { name: 'Agent' },
			SiteAddress: { line1: '123 Fake Street' },
			Procedure: { name: 'Written representations' },
			representationsPeriodEndDate: new Date('2026-08-31')
		};

		const dbMock = {
			s62aCase: {
				findUnique: context.mock.fn(async () => nestSharedDetails(mockDbCase))
			}
		};
		const service = { db: dbMock } as unknown as S62APortalService;

		const req = {
			params: { applicationId: validUuid },
			originalUrl: `/applications/${validUuid}/info`
		} as any;

		const res = {
			status: context.mock.fn(() => res),
			render: context.mock.fn(),
			send: context.mock.fn()
		} as any;

		const handler = buildApplicationInformationPage(service);
		await handler(req, res, context.mock.fn() as any);

		assert.strictEqual(dbMock.s62aCase.findUnique.mock.callCount(), 1);

		assert.strictEqual(res.render.mock.callCount(), 1);

		const [template, payload] = res.render.mock.calls[0].arguments;

		assert.strictEqual(template, 'views/applications/view/application-info/view.njk');

		assert.strictEqual(payload.pageCaption, 'S62A/2026/0001');
		assert.strictEqual(payload.pageTitle, 'Application information');
		assert.strictEqual(payload.tabTitle, 'Application information – S62A/2026/0001');
		assert.strictEqual(payload.applicationReference, 'S62A/2026/0001');
		assert.strictEqual(payload.currentUrl, `/applications/${validUuid}/info`);

		assert.ok(payload.s62aFields);
		assert.strictEqual(payload.s62aFields.id, validUuid);
		assert.strictEqual(payload.s62aFields.reference, 'S62A/2026/0001');

		assert.ok(payload.aboutThisApplicationSectionItems !== undefined);
		assert.ok(payload.links);
		assert.ok(Array.isArray(payload.links));
		assert.strictEqual(payload.currentStage.stageId, 'consultation');
		assert.strictEqual(payload.haveYourSayDeadline, 'Monday 31 August 2026');
	});

	it('should construct the stages correctly based on the application details', async (context) => {
		const mockDbCase = {
			id: validUuid,
			reference: 'S62A/2026/0001',
			stageId: 'consultation',
			S62aDates: { withdrawnDate: null },
			Type: { name: 'Standard' },
			Lpa: { name: 'Local Authority' },
			SecondaryLpa: null,
			S62aToApplicants: [],
			ApplicantType: { name: 'Agent' },
			SiteAddress: { line1: '123 Fake Street' },
			Procedure: { name: 'Written representations' }
		};

		const dbMock = {
			s62aCase: {
				findUnique: context.mock.fn(async () => nestSharedDetails(mockDbCase))
			}
		};
		const service = { db: dbMock } as unknown as S62APortalService;

		const req = {
			params: { applicationId: validUuid },
			originalUrl: `/applications/${validUuid}/info`
		} as any;

		const res = {
			status: context.mock.fn(() => res),
			render: context.mock.fn(),
			send: context.mock.fn()
		} as any;

		const handler = buildApplicationInformationPage(service);
		await handler(req, res, context.mock.fn() as any);
		const payload = res.render.mock.calls[0].arguments[1];

		const actualStages = payload.applicationStages.map((s: any) => ({
			stageId: s.stageId,
			stageDisplayName: s.stageDisplayName,
			detailsTemplate: s.detailsTemplate,
			status: s.status,
			isCurrentStage: s.isCurrentStage
		}));

		assert.deepStrictEqual(actualStages, [
			{
				stageId: 'pre-application',
				stageDisplayName: 'Pre-application',
				detailsTemplate: 'views/applications/view/application-info/application-stage/details/pre-application.njk',
				status: 'Completed',
				isCurrentStage: false
			},
			{
				stageId: 'validation',
				stageDisplayName: 'Validation',
				detailsTemplate: 'views/applications/view/application-info/application-stage/details/validation.njk',
				status: 'Completed',
				isCurrentStage: false
			},
			{
				stageId: 'consultation',
				stageDisplayName: 'Consultation',
				detailsTemplate: 'views/applications/view/application-info/application-stage/details/consultation.njk',
				status: 'In progress',
				isCurrentStage: true
			},
			{
				stageId: 'procedure-decision',
				stageDisplayName: 'Procedure decision',
				detailsTemplate: 'views/applications/view/application-info/application-stage/details/procedure-decision.njk',
				status: 'Not started',
				isCurrentStage: false
			},
			{
				stageId: 'decision',
				stageDisplayName: 'Reporting and decision',
				detailsTemplate:
					'views/applications/view/application-info/application-stage/details/reporting-and-decision.njk',
				status: 'Not started',
				isCurrentStage: false
			},
			{
				stageId: 'post-decision',
				stageDisplayName: 'Post-decision',
				detailsTemplate: 'views/applications/view/application-info/application-stage/details/post-decision.njk',
				status: undefined,
				isCurrentStage: false
			}
		]);
	});
});
