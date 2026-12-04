import type { ManageService } from '#service';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { getStringParam } from '@pins/crowndev-lib/util/params.ts';
import { createWhereClause, normaliseSearchQuery, splitStringQueries } from '@pins/crowndev-lib/util/search-queries.js';
import { getPageData, getPaginationParams } from '@pins/crowndev-lib/views/pagination/pagination-utils.ts';
import type { PaginationParams } from '@pins/crowndev-lib/views/pagination/pagination.js';
import { notFoundHandler } from '@planning-inspectorate/core/middleware';
import type { RequestHandler } from 'express';
import { createDocumentsViewModel } from '../folder/view-model.ts';
import { PREVIEW_MIME_TYPES } from '@pins/crowndev-lib/documents/preview.ts';
import { isValidRedirectUri } from '@pins/crowndev-lib/util/uri.ts';
import { sanitisePath } from '@pins/crowndev-lib/util/string.ts';

/**
 * Controller for viewing the file search page, handles the pagination and select of the files.
 */
export function buildFileSearchView(service: ManageService): RequestHandler {
	const { db } = service;

	return async (req, res) => {
		const id = getStringParam(req.params, 'id');
		const caseData = await db.s62aCase.findUnique({ where: { id }, select: { reference: true } });

		if (!caseData) {
			return notFoundHandler(req, res);
		}

		const rawSearchCriteria = req.query?.searchCriteria;
		const searchString = sanitisePath(normaliseSearchQuery(rawSearchCriteria) || '');

		let totalDocuments = 0;
		let documents: Prisma.DocumentGetPayload<{ include: { Folder: true; S62aCase: true; DocumentCategory: true } }>[] =
			[];

		if (searchString) {
			const searchCriteria = createWhereClause(splitStringQueries(searchString), [
				{ fields: ['fileName'], searchType: 'contains' }
			]);

			const { pageSize, skipSize } = getPaginationParams(req);

			[totalDocuments, documents] = await db.$transaction([
				db.document.count({
					where: {
						...searchCriteria,
						deletedAt: null,
						s62aCaseId: id
					}
				}),
				db.document.findMany({
					include: {
						Folder: true,
						S62aCase: true,
						DocumentCategory: true
					},
					where: {
						...searchCriteria,
						deletedAt: null,
						s62aCaseId: id
					},
					orderBy: { uploadedDate: 'desc' },
					skip: skipSize,
					take: pageSize
				})
			]);
		}

		const { selectedItemsPerPage, pageNumber, pageSize } = getPaginationParams(req);

		const { totalPages, resultsStartNumber, resultsEndNumber } = getPageData(
			totalDocuments,
			selectedItemsPerPage,
			pageSize,
			pageNumber
		);

		const paginationParams: PaginationParams = {
			selectedItemsPerPage,
			pageNumber,
			totalPages,
			resultsStartNumber,
			resultsEndNumber,
			totalItems: totalDocuments
		};

		const documentsViewModel =
			documents.length > 0 ? createDocumentsViewModel(service, documents, PREVIEW_MIME_TYPES, true) : [];

		const returnUrl = req.baseUrl.replace(/\/search-results\/?$/, '');
		const validReturnUrl = isValidRedirectUri(returnUrl) ? returnUrl : '/';

		const breadcrumbItems = [
			{
				text: 'Manage case files',
				href: validReturnUrl
			},
			{
				text: 'Search results'
			}
		];

		return res.render('views/s62a/cases/view/folders/search-files/view.njk', {
			pageHeading: 'Search results',
			documents: documentsViewModel,
			// We keep backlink url even though we have breadcrumbs, as it is used for the "clear" button too.
			backLinkUrl: validReturnUrl,
			currentUrl: req.baseUrl,
			searchValue: searchString,
			paginationParams,
			breadcrumbItems,
			reference: caseData.reference,
			queryParams: req.query && Object.keys(req.query).length > 0 ? req.query : undefined
		});
	};
}
