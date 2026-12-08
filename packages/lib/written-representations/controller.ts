import { notFoundHandler } from '@planning-inspectorate/core/middleware';
import { buildTabTitle, SEARCH_RESULTS_TITLE } from '@pins/crowndev-lib/util/page-title.ts';
import type { AsyncRequestHandler } from '@planning-inspectorate/core/util';
import { getStringParam } from '@pins/crowndev-lib/util/params.ts';
import { isValidUuidFormat } from '@pins/crowndev-lib/util/uuid.ts';
import { applicationLinks } from '@pins/crowndev-lib/util/shared-view-model.ts';
import {
	getRepresentationMessages,
	representationToViewModel,
	type RepresentationWithContacts,
	type WrittenRepresentationsCaseFields
} from './view-model.ts';
import { buildUrlWithParams, createPaginationParams } from '@pins/crowndev-lib/views/pagination/pagination-utils.ts';
import type { FilterQueryItem, FilterSection } from '@pins/crowndev-lib/filters/filter-types.ts';
import type { ErrorSummaryItem } from '@pins/crowndev-lib/util/types.ts';

export function buildWrittenRepresentationsPage(
	caseFields: WrittenRepresentationsCaseFields,
	representations: RepresentationWithContacts[],
	totalAcceptedRepresentations: number,
	totalRepresentations: number,
	tabText: Record<string, string>,
	displayApplicationUpdates: boolean,
	repsTabAlwaysVisible: boolean,
	filters: FilterSection[],
	mobileFilters: FilterSection[],
	isMobileFilterOpen: boolean,
	hasQueries: boolean,
	hasSearch: boolean,
	filterQueries: FilterQueryItem[],
	errorSummary: ErrorSummaryItem[] | null,
	dateErrors: ErrorSummaryItem[],
	searchRepsLabel: boolean,
	representationsArePublished: boolean
): AsyncRequestHandler {
	return (req, res) => {
		const id = getStringParam(req.params, 'applicationId');

		if (!isValidUuidFormat(id)) {
			notFoundHandler(req, res);
			return Promise.resolve();
		}

		if (!caseFields) {
			notFoundHandler(req, res);
			return Promise.resolve();
		}

		const applicationStatus = caseFields.applicationStatus;
		const representationPublishDate = caseFields.representationsPublishDate;

		const links = applicationLinks(
			id,
			{
				start: caseFields.representationsPeriodStartDate ?? null,
				end: caseFields.representationsPeriodEndDate ?? null
			},
			representationPublishDate,
			displayApplicationUpdates,
			applicationStatus,
			tabText,
			repsTabAlwaysVisible
		);

		const reference = caseFields.reference;

		const acceptedReps = !!totalAcceptedRepresentations;
		const reps = !!totalRepresentations;

		const representationMessages =
			representationsArePublished && (hasSearch || hasQueries || representations.length > 0)
				? []
				: getRepresentationMessages(caseFields, acceptedReps, reps);

		const paginationParams = createPaginationParams(
			req,
			representationsArePublished ? totalAcceptedRepresentations : 0
		);

		const clearSearchUrl = buildUrlWithParams(req.baseUrl, req.query, { page: '1' }, ['searchCriteria']);
		const clearFilterUrl = buildUrlWithParams(
			req.baseUrl,
			req.query,
			{ page: '1' },
			getFilterQueryKeys(filters, filterQueries)
		);

		res.render('./view.njk', {
			pageCaption: reference,
			pageTitle: 'Written representations (comments)',
			tabTitle: buildTabTitle(hasSearch && SEARCH_RESULTS_TITLE, 'Written representations (comments)', reference),
			applicationReference: reference,
			representations: representations.map((representation) =>
				representationToViewModel(representation, true, {
					showWithheldNameAsInterestedParty: true
				})
			),
			representationMessages,
			links,
			paginationParams,
			baseUrl: req.baseUrl,
			currentUrl: req.originalUrl,
			caseFields,
			queryParams: req.query,
			clearSearchUrl,
			clearFilterUrl,
			searchValue: req.query?.searchCriteria || '',
			searchRepsLabel: searchRepsLabel,
			filters,
			mobileFilters,
			isMobileFilterOpen,
			hasQueries,
			hasSearch,
			representationsArePublished,
			filterQueries,
			errorSummary,
			dateErrors,
			containsDistressingContent: caseFields.containsDistressingContent || false
		});
		return Promise.resolve();
	};
}

export function getFilterQueryKeys(filters: FilterSection[], filterQueries: FilterQueryItem[]): string[] {
	const keys = new Set<string>(['formType']);

	for (const filter of filters) {
		if (filter.type === 'date-input') {
			for (const dateInput of filter.dateInputs) {
				if (dateInput.idPrefix) {
					keys.add(`${dateInput.idPrefix}-day`);
					keys.add(`${dateInput.idPrefix}-month`);
					keys.add(`${dateInput.idPrefix}-year`);
				}
			}
		} else if ('name' in filter && filter.name) {
			keys.add(filter.name);
		}
	}

	for (const query of filterQueries) {
		if (query.queryKeys) {
			for (const key of query.queryKeys) {
				keys.add(key);
			}
		}
	}

	return Array.from(keys);
}
