import type { PageManager } from '../../page-objects/page-manager.index.ts';
import type { ApplicationVariant } from '../../types/create-case-options.types.ts';
import type { SiteInput, SiteDetails } from '../../types/site-details.type.ts';
import type { PageValidation } from '../../types/page-options.type.ts';
import {
	generateSiteCoordinates,
	generateSiteArea,
	generateDevelopmentDescription,
	generateSiteDate
} from '../generate.utility.ts';
import { SITE_QUESTIONS } from '../../page-strings/create-case.strings.ts';

export async function completeSiteDetails(
	manager: PageManager,
	variant: ApplicationVariant,
	input: SiteInput = {},
	pageValidation: PageValidation = 'fullValidation'
): Promise<SiteDetails> {
	const site = manager.siteDetails;
	const next = () => manager.common.actions.clickActionButton('continue');
	const {
		coordinates = generateSiteCoordinates(),
		area = generateSiteArea(variant === 'application' ? 'hectares' : 'squareMetres'),
		description = generateDevelopmentDescription(250),
		notification = null,
		expectedSubmission = generateSiteDate('after')
	} = input;
	await site.assertions.isPageDisplayed('address');
	const address = await manager.address.actions.enterAddress(input.address, input.address === undefined);
	await manager.address.assertions.hasAddressValues(address);
	await next();
	await manager.coordinates.assertions.isPageDisplayed({
		expectedTitle: SITE_QUESTIONS.coordinates.title,
		expectedUrlContains: SITE_QUESTIONS.coordinates.url,
		pageValidation
	});
	await manager.coordinates.actions.enterCoordinates(coordinates);
	await manager.coordinates.assertions.hasCoordinateValues(coordinates);
	await next();
	await site.assertions.isPageDisplayed('area');
	await site.actions.enterArea(
		area?.unit === 'hectares' ? area.value : '',
		area?.unit === 'squareMetres' ? area.value : ''
	);
	await site.assertions.hasArea(area);
	await next();
	await site.assertions.isPageDisplayed('description');
	await site.actions.enterDescription(description);
	await site.assertions.hasDescription(description);
	await next();
	await site.assertions.isPageDisplayed('notification');
	const notificationFields = notification ?? { day: '', month: '', year: '' };
	await site.notification.actions.enterDate(notificationFields);
	await site.notification.assertions.hasDateValue(notificationFields);
	await next();
	await site.assertions.isPageDisplayed(variant);
	await site.expectedSubmission.actions.enterDate(expectedSubmission);
	await site.expectedSubmission.assertions.hasDateValue(expectedSubmission);
	await next();
	return { address, coordinates, area, description, notification, expectedSubmission };
}
