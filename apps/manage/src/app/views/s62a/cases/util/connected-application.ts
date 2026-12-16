import { APPLICATION_SUB_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';

/**
 * The link to the other case of a connected application, for the banner on the case details page:
 * 'This application is connected to a <link>.'
 *
 * The planning permission case links to its LBC case, and the LBC case to its planning permission case.
 */
export function getConnectedApplicationBannerLink(
	answers: { connectedApplicationId?: string; subTypeId?: string | null } | undefined
): string | undefined {
	const connectedCaseId = answers?.connectedApplicationId;
	if (!connectedCaseId) {
		return undefined;
	}

	const linkText =
		answers.subTypeId === APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT
			? 'planning permission application'
			: 'Listed Building Consent (LBC) application';

	// The ID is a database UUID and the link text is fixed, so this HTML is safe to show as-is
	return `<a href="/s62a/cases/${encodeURIComponent(connectedCaseId)}" class="govuk-link govuk-link--no-visited-state">${linkText}</a>`;
}
