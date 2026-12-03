import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert';
import type { Request, Response, NextFunction } from 'express';
import type { ManageService } from '#service';
import type { PaginationParams } from '@pins/crowndev-lib/views/pagination/pagination.js';
import { createWhereClause, splitStringQueries } from '@pins/crowndev-lib/util/search-queries.js';
import { getPaginationParams } from '@pins/crowndev-lib/views/pagination/pagination-utils.ts';
import { buildFileSearchView } from './controller.ts';

type TemplatePayload = {
	pageHeading: string;
	documents: unknown[];
	backLinkUrl: string;
	currentUrl: string;
	searchValue: string;
	paginationParams: PaginationParams;
	breadcrumbItems: Array<{ text: string; href?: string }>;
	reference: string;
	queryParams: Record<string, unknown> | undefined;
};

const SEARCH_VIEW = 'views/s62a/cases/view/folders/search-files/view.njk';
const CASE_ID = 'case-123';
const BASE_URL = `/s62a/cases/${CASE_ID}/case-folders/search-results`;

const sampleDocument = {
	id: 'doc-1',
	fileName: 'site-plan.pdf',
	size: BigInt(2048),
	mimeType: 'application/pdf',
	uploadedDate: new Date('2024-02-01T12:00:00Z'),
	deletedAt: null,
	s62aCaseId: CASE_ID,
	folderId: 'folder-1',
	Folder: {
		id: 'folder-1',
		displayName: 'Application documents',
		s62aCaseId: CASE_ID
	},
	S62aCase: {
		id: CASE_ID,
		reference: 'S62A/2026/0001'
	}
};

function createMockReq(overrides: Partial<Request> = {}): Request {
	return {
		params: { id: CASE_ID },
		query: { searchCriteria: 'site-plan' },
		baseUrl: BASE_URL,
		originalUrl: `${BASE_URL}?searchCriteria=site-plan`,
		session: {
			account: {
				localAccountId: 'user-123'
			}
		},
		...overrides
	} as unknown as Request;
}

function createMockRes() {
	const render = mock.fn();
	const send = mock.fn();
	const res = {
		render,
		send
	} as unknown as Response;
	const status = mock.fn((_code: number) => res);
	res.status = status as unknown as Response['status'];

	return { res, render, status, send };
}

describe('buildFileSearchView controller', () => {
	let mockFindUniqueCase: ReturnType<typeof mock.fn>;
	let mockCountDocs: ReturnType<typeof mock.fn>;
	let mockFindManyDocs: ReturnType<typeof mock.fn>;
	let mockTransaction: ReturnType<typeof mock.fn>;
	let mockService: ManageService;
	let mockNext: NextFunction;

	beforeEach(() => {
		mockFindUniqueCase = mock.fn(async () => ({ reference: 'S62A/2026/0001' }));
		mockCountDocs = mock.fn(async () => 1);
		mockFindManyDocs = mock.fn(async () => [sampleDocument]);
		mockTransaction = mock.fn(async (queries: Promise<unknown>[]) => Promise.all(queries));

		mockService = {
			db: {
				s62aCase: {
					findUnique: mockFindUniqueCase
				},
				document: {
					count: mockCountDocs,
					findMany: mockFindManyDocs
				},
				$transaction: mockTransaction
			},
			logger: {
				info: mock.fn(),
				error: mock.fn(),
				warn: mock.fn()
			}
		} as unknown as ManageService;

		mockNext = mock.fn() as unknown as NextFunction;
	});

	it('renders search results with expected template variables and queries documents in a transaction', async () => {
		const req = createMockReq();
		const { res, render } = createMockRes();

		await buildFileSearchView(mockService)(req, res, mockNext);

		assert.strictEqual(mockFindUniqueCase.mock.callCount(), 1);
		assert.deepStrictEqual(mockFindUniqueCase.mock.calls[0].arguments[0], {
			where: { id: CASE_ID },
			select: { reference: true }
		});

		const expectedWhere = {
			...createWhereClause(splitStringQueries('site-plan'), [{ fields: ['fileName'], searchType: 'contains' }]),
			deletedAt: null,
			s62aCaseId: CASE_ID
		};
		const { pageSize, skipSize } = getPaginationParams(req);

		assert.strictEqual(mockTransaction.mock.callCount(), 1);
		assert.strictEqual(mockCountDocs.mock.callCount(), 1);
		assert.deepStrictEqual(mockCountDocs.mock.calls[0].arguments[0], {
			where: expectedWhere
		});

		assert.strictEqual(mockFindManyDocs.mock.callCount(), 1);
		assert.deepStrictEqual(mockFindManyDocs.mock.calls[0].arguments[0], {
			include: {
				Folder: true,
				S62aCase: true,
				DocumentCategory: true
			},
			where: expectedWhere,
			orderBy: { uploadedDate: 'desc' },
			skip: skipSize,
			take: pageSize
		});

		assert.strictEqual(render.mock.callCount(), 1);
		const [viewName, payload] = render.mock.calls[0].arguments as [string, TemplatePayload];

		assert.strictEqual(viewName, SEARCH_VIEW);
		assert.strictEqual(payload.pageHeading, 'Search results');
		assert.strictEqual(payload.reference, 'S62A/2026/0001');
		assert.strictEqual(payload.searchValue, 'site-plan');
		assert.strictEqual(payload.currentUrl, BASE_URL);
		assert.strictEqual(payload.backLinkUrl, `/s62a/cases/${CASE_ID}/case-folders`);
		assert.deepStrictEqual(payload.breadcrumbItems, [
			{ text: 'Manage case files', href: `/s62a/cases/${CASE_ID}/case-folders` },
			{ text: 'Search results' }
		]);
		assert.strictEqual(payload.documents.length, 1);
		assert.strictEqual(payload.paginationParams.totalItems, 1);
		assert.strictEqual(payload.paginationParams.pageNumber, 1);
		assert.deepStrictEqual(payload.queryParams, { searchCriteria: 'site-plan' });
	});

	it('normalises whitespace in search criteria before querying and rendering', async () => {
		const req = createMockReq({ query: { searchCriteria: '  site   plan  ' } });
		const { res, render } = createMockRes();

		await buildFileSearchView(mockService)(req, res, mockNext);

		assert.strictEqual(mockTransaction.mock.callCount(), 1);

		const [, payload] = render.mock.calls[0].arguments as [string, TemplatePayload];
		assert.strictEqual(payload.searchValue, 'site plan');
	});

	it('delegates to notFoundHandler when the case does not exist', async () => {
		mockFindUniqueCase = mock.fn(async () => null);
		mockService.db.s62aCase.findUnique = mockFindUniqueCase as unknown as ManageService['db']['s62aCase']['findUnique'];

		const req = createMockReq({ params: { id: 'missing-case' } });
		const { res, render, status } = createMockRes();

		await buildFileSearchView(mockService)(req, res, mockNext);

		assert.strictEqual(status.mock.callCount(), 1);
		assert.strictEqual(status.mock.calls[0].arguments[0], 404);
		assert.strictEqual(mockTransaction.mock.callCount(), 0);
		assert.strictEqual(mockCountDocs.mock.callCount(), 0);
		assert.strictEqual(mockFindManyDocs.mock.callCount(), 0);

		const renderedView = render.mock.calls[0]?.arguments[0];
		assert.notStrictEqual(renderedView, SEARCH_VIEW);
	});

	it('skips querying documents when searchCriteria is missing', async () => {
		const req = createMockReq({ query: {} });
		const { res, render } = createMockRes();

		await buildFileSearchView(mockService)(req, res, mockNext);

		assert.strictEqual(mockTransaction.mock.callCount(), 0);
		assert.strictEqual(mockCountDocs.mock.callCount(), 0);
		assert.strictEqual(mockFindManyDocs.mock.callCount(), 0);

		const [viewName, payload] = render.mock.calls[0].arguments as [string, TemplatePayload];
		assert.strictEqual(viewName, SEARCH_VIEW);
		assert.strictEqual(payload.searchValue, '');
		assert.deepStrictEqual(payload.documents, []);
		assert.strictEqual(payload.paginationParams.totalItems, 0);
		assert.strictEqual(payload.queryParams, undefined);
	});

	it('skips querying documents when searchCriteria is only whitespace', async () => {
		const req = createMockReq({ query: { searchCriteria: '   ' } });
		const { res, render } = createMockRes();

		await buildFileSearchView(mockService)(req, res, mockNext);

		assert.strictEqual(mockTransaction.mock.callCount(), 0);

		const [, payload] = render.mock.calls[0].arguments as [string, TemplatePayload];
		assert.strictEqual(payload.searchValue, '');
		assert.deepStrictEqual(payload.documents, []);
		assert.strictEqual(payload.paginationParams.totalItems, 0);
	});

	it('renders an empty documents list when a search returns no matches', async () => {
		mockCountDocs = mock.fn(async () => 0);
		mockFindManyDocs = mock.fn(async () => []);
		mockService.db.document.count = mockCountDocs as unknown as ManageService['db']['document']['count'];
		mockService.db.document.findMany = mockFindManyDocs as unknown as ManageService['db']['document']['findMany'];

		const req = createMockReq({ query: { searchCriteria: 'no-match' } });
		const { res, render } = createMockRes();

		await buildFileSearchView(mockService)(req, res, mockNext);

		assert.strictEqual(mockTransaction.mock.callCount(), 1);

		const [, payload] = render.mock.calls[0].arguments as [string, TemplatePayload];
		assert.deepStrictEqual(payload.documents, []);
		assert.strictEqual(payload.paginationParams.totalItems, 0);
	});

	it('forwards pagination parameters to the document query and template payload', async () => {
		mockCountDocs = mock.fn(async () => 120);
		mockService.db.document.count = mockCountDocs as unknown as ManageService['db']['document']['count'];

		const req = createMockReq({ query: { searchCriteria: 'site-plan', page: '2' } });
		const { res, render } = createMockRes();
		const expectedPagination = getPaginationParams(req);

		await buildFileSearchView(mockService)(req, res, mockNext);

		const findManyArgs = mockFindManyDocs.mock.calls[0].arguments[0] as { skip: number; take: number };
		assert.strictEqual(findManyArgs.skip, expectedPagination.skipSize);
		assert.strictEqual(findManyArgs.take, expectedPagination.pageSize);

		const [, payload] = render.mock.calls[0].arguments as [string, TemplatePayload];
		assert.strictEqual(payload.paginationParams.pageNumber, 2);
		assert.strictEqual(payload.paginationParams.totalItems, 120);
	});

	it('strips a trailing slash from /search-results/ when deriving backLinkUrl', async () => {
		const req = createMockReq({ baseUrl: `${BASE_URL}/` });
		const { res, render } = createMockRes();

		await buildFileSearchView(mockService)(req, res, mockNext);

		const [, payload] = render.mock.calls[0].arguments as [string, TemplatePayload];
		assert.strictEqual(payload.backLinkUrl, `/s62a/cases/${CASE_ID}/case-folders`);
		assert.strictEqual(payload.breadcrumbItems[0].href, `/s62a/cases/${CASE_ID}/case-folders`);
	});
});
