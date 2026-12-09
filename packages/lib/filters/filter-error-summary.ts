import type { DateFilterInput } from '@pins/crowndev-lib/filters/date-filter.ts';
import {
	CONSOLIDATED_RANGE_ERROR,
	FROM_BEFORE_TO_ERROR,
	TO_AFTER_FROM_ERROR
} from '../validators/date-filter-validator.js';

type FilterSectionLike = {
	title?: string;
	type?: string;
	dateInputs?: DateFilterInput[];
};

type ErrorSummaryItem = {
	text: string;
	href: string;
};

type FormType = 'desktop' | 'mobile';

type MapDateFilterErrorSummaryOptions = {
	sectionTitle: string;
	getHref?: (dateInput: DateFilterInput, formType: FormType) => string;
	requireDateInputType?: boolean;
};

type MapDateFilterErrorSummaryArgs = {
	filters?: FilterSectionLike[];
	formType?: FormType;
} & MapDateFilterErrorSummaryOptions;

export function mapDateFilterErrorSummary({
	filters = [],
	formType = 'desktop',
	sectionTitle,
	getHref = (dateInput, ft) => {
		const suffix = ft === 'mobile' ? '-mobile' : '';
		return `#${dateInput.idPrefix}${suffix}-day`;
	},
	requireDateInputType = false
}: MapDateFilterErrorSummaryArgs): ErrorSummaryItem[] {
	const errorSummary: ErrorSummaryItem[] = [];

	filters.forEach((section) => {
		const isMatchingTitle = section?.title === sectionTitle;
		const isMatchingType = !requireDateInputType || section?.type === 'date-input';

		if (isMatchingTitle && isMatchingType && Array.isArray(section.dateInputs)) {
			const hasRangeOrderError = section.dateInputs.some(
				(dateInput) =>
					dateInput?.errorMessage?.text === FROM_BEFORE_TO_ERROR ||
					dateInput?.errorMessage?.text === TO_AFTER_FROM_ERROR
			);

			if (hasRangeOrderError) {
				const fromInput =
					section.dateInputs.find((dateInput) => dateInput?.errorMessage?.text === FROM_BEFORE_TO_ERROR) ??
					section.dateInputs.find((dateInput) => dateInput?.title === 'From') ??
					section.dateInputs[0];

				errorSummary.push({
					text: CONSOLIDATED_RANGE_ERROR,
					href: getHref(fromInput, formType)
				});
			}

			section.dateInputs.forEach((dateInput) => {
				const errText = dateInput?.errorMessage?.text;
				if (errText && errText !== FROM_BEFORE_TO_ERROR && errText !== TO_AFTER_FROM_ERROR) {
					errorSummary.push({
						text: errText,
						href: getHref(dateInput, formType)
					});
				}
			});
		}
	});

	return errorSummary;
}
