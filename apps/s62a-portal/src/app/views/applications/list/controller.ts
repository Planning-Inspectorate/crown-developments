import type { S62APortalService } from '#service';
import { buildTabTitle, SEARCH_RESULTS_TITLE } from '@pins/crowndev-lib/util/page-title.ts';
import type { AsyncRequestHandler } from '@planning-inspectorate/core/util';
import { wrapPrismaError } from '@planning-inspectorate/core/util';
import {
	buildUrlWithParams,
	getPageData,
	getPaginationParams
} from '@pins/crowndev-lib/views/pagination/pagination-utils.ts';
import { mapDevelopmentToViewModel } from '@pins/crowndev-lib/util/shared-view-model.ts';
import { s62aViewFormattingFunction } from './view-model.ts';
import { flattenSharedDetails } from '@pins/crowndev-lib/util/s62a-shared-details.ts';
import type { S62ADevelopmentExtendedView } from './view-model.ts';
import type { PaginationParams } from '@pins/crowndev-lib/views/pagination/pagination.js';
import { s62aDevelopmentSelect } from './view-model.ts';
import type { S62aCaseListPayload } from './view-model.ts';
import {
	type LpaOption,
	LPA_PARAM,
	buildActiveFilterTags,
	buildLpaFilterItems,
	buildLpaFilterSections,
	getLpaOptions,
	getSelectedLpaIds
} from './filters.ts';
import { SEARCH_PARAM, buildListWhere, getCarriedParams, getSearchValue } from './search.ts';

/**
 * Home page controller for the s62a cases
 */
export function buildCaseListPage(service: S62APortalService): AsyncRequestHandler {
	const { db, logger } = service;
	return async (req, res) => {
		const now = new Date();

		const { selectedItemsPerPage, pageNumber, pageSize, skipSize } = getPaginationParams(req);
		const searchValue = getSearchValue(req.query);

		let lpaOptions: LpaOption[] = [];
		let selectedLpaIds: string[] = [];
		let s62aDevelopments: S62aCaseListPayload[] = [];
		let totalS62aDevelopments: number = 0;

		try {
			lpaOptions = await getLpaOptions(db, now);
			selectedLpaIds = getSelectedLpaIds(req.query, lpaOptions);
			const where = buildListWhere(now, searchValue, selectedLpaIds);

			[s62aDevelopments, totalS62aDevelopments] = await Promise.all([
				db.s62aCase.findMany({
					where,
					select: { ...s62aDevelopmentSelect },
					orderBy: { reference: 'desc' },
					skip: skipSize,
					take: pageSize
				}),
				db.s62aCase.count({ where })
			]);
		} catch (error) {
			wrapPrismaError({ error, logger, message: 'fetching S62A cases' });
		}

		logger.info(`S62A development list page: ${s62aDevelopments.length} case(s) fetched`);

		const s62aDevelopmentsViewModels: S62ADevelopmentExtendedView[] = s62aDevelopments.map((s62aDevelopment) =>
			mapDevelopmentToViewModel(
				flattenSharedDetails(s62aDevelopment),
				service.majorContactEmail,
				s62aViewFormattingFunction
			)
		);

		const { totalPages, resultsStartNumber, resultsEndNumber } = getPageData(
			totalS62aDevelopments,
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
			totalItems: totalS62aDevelopments
		};

		const lpaFilterItems = buildLpaFilterItems(lpaOptions, selectedLpaIds);

		return res.render('views/applications/list/view.njk', {
			pageTitle: 'All applications',
			tabTitle: buildTabTitle(searchValue && SEARCH_RESULTS_TITLE, 'All applications'),
			s62aDevelopmentsViewModels,
			currentUrl: req.originalUrl,
			paginationParams,
			baseUrl: '/applications',
			searchValue,
			clearSearchUrl: buildUrlWithParams('/applications', req.query, {}, [SEARCH_PARAM, 'page']),
			clearFiltersUrl: buildUrlWithParams('/applications', req.query, {}, [LPA_PARAM, 'page']),
			carriedParams: getCarriedParams(req.query, [SEARCH_PARAM, 'page', LPA_PARAM]),
			lpaFilterSections: buildLpaFilterSections(lpaFilterItems, selectedLpaIds.length > 0),
			activeFilterTags: buildActiveFilterTags(lpaOptions, selectedLpaIds, '/applications', req.query),
			hasActiveQueries: Boolean(searchValue) || selectedLpaIds.length > 0,
			queryParams: req.query && Object.keys(req.query).length > 0 ? req.query : undefined
		});
	};
}
