import { expect, type Page } from '@playwright/test';
import { DateUtility } from '../page-components/date.component.ts';
import { SITE_QUESTIONS } from '../page-strings/create-case.strings.ts';
import type { SiteDetails } from '../types/site-details.type.ts';

export class SiteDetailsPage {
	private readonly page: Page;
	readonly notification: DateUtility;
	readonly expectedSubmission: DateUtility;
	constructor(page: Page) {
		this.page = page;
		this.notification = new DateUtility(page, {
			fieldPrefix: 'notificationReceivedDate',
			dateName: 'notification of intent date'
		});
		this.expectedSubmission = new DateUtility(page, {
			fieldPrefix: 'expectedSubmissionDate',
			dateName: 'expected submission date'
		});
	}
	readonly actions = {
		enterArea: async (hectares = '', squareMetres = '') => {
			await this.page.locator('#siteAreaHectares').fill(hectares);
			await this.page.locator('#siteAreaSquareMetres').fill(squareMetres);
		},
		enterDescription: async (text: string) => {
			await this.page.locator('#developmentDescription').fill(text);
		}
	};
	readonly assertions = {
		isPageDisplayed: async (key: keyof typeof SITE_QUESTIONS) => {
			const { title, url } = SITE_QUESTIONS[key];
			await expect(this.page.locator('main h1')).toHaveText(title);
			await expect(this.page).toHaveURL((u) => u.pathname.endsWith('/' + url));
			await expect(this.page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
		},
		hasArea: async (area: SiteDetails['area']) => {
			await expect(this.page.locator('#siteAreaHectares')).toHaveValue(area?.unit === 'hectares' ? area.value : '');
			await expect(this.page.locator('#siteAreaSquareMetres')).toHaveValue(
				area?.unit === 'squareMetres' ? area.value : ''
			);
		},
		hasDescription: async (text: string) => {
			await expect(this.page.locator('#developmentDescription')).toHaveValue(text);
		}
	};
}
