import { APPLICATION_SUB_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';

interface ConnectedApplicationCase {
	id: string;
	subTypeId?: string | null;
	/** Published cases that share this case's details. Includes the case itself */
	publishedCases: { id: string }[];
}

/**
 * The link to the other case of a connected application (planning permission + LBC), for the banner on the
 * application information page: 'This application is connected to a <link>.'
 *
 * Only shown once the other case is published too, so the link always goes to a page that exists.
 */
export function getConnectedApplicationBannerLink(s62aCase: ConnectedApplicationCase): string | undefined {
	const connectedCase = s62aCase.publishedCases.find((otherCase) => otherCase.id !== s62aCase.id);
	if (!connectedCase) {
		return undefined;
	}

	const linkText =
		s62aCase.subTypeId === APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT
			? 'planning permission application'
			: 'Listed Building Consent (LBC) application';

	// The ID is a database UUID and the link text is fixed, so this HTML is safe to show as-is
	return `<a href="/applications/${encodeURIComponent(connectedCase.id)}/application-information" class="govuk-link govuk-link--no-visited-state">${linkText}</a>`;
}
