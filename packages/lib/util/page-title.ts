export const PAGE_TITLE_SEPARATOR = ' – ';
export const SEARCH_RESULTS_TITLE = 'Search results';

type TitlePart = string | null | undefined | false;

/**
 * Builds the text for the browser tab <title>, excluding the service name
 * (the layout appends that). Empty parts are skipped, so optional parts can be
 * passed inline, e.g. buildTabTitle(hasSearch && SEARCH_RESULTS_TITLE, 'Documents', reference)
 */
export function buildTabTitle(...parts: TitlePart[]): string {
	return parts
		.filter((part): part is string => typeof part === 'string')
		.map((part) => part.trim())
		.filter(Boolean)
		.join(PAGE_TITLE_SEPARATOR);
}
