import { expect, type Page } from '@playwright/test';
import { HEADER } from '../page-strings/header.strings.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';

const listPath = HEADER.links.allCases.href;
const successPath = listPath + '/create-a-case/success';

export class CaseCreatedPage {
	private readonly page: Page;
	constructor(page: Page) {
		this.page = page;
	}

	public readonly assertions = {
		captureCreatedCases: async (journey: CreateCaseJourney) => {
			const preApplication = journey.variant === 'preApplication';
			const connected = !preApplication && journey.applicationType === 'planningPermissionAndListedBuildingConsent';
			await expect(this.page).toHaveURL((url) => url.pathname === successPath, { timeout: 30000 });
			const main = this.page.getByRole('main');
			const panel = main.locator('.govuk-panel');
			await expect(panel.getByRole('heading', { level: 1 })).toHaveText(connected ? 'Cases created' : 'Case created');
			await expect(panel).toContainText(connected ? 'Case reference numbers' : 'Case reference number');
			const labels = panel.locator('strong');
			await expect(labels).toHaveCount(connected ? 2 : 1);
			const references = (await labels.allInnerTexts()).map((text) => text.trim());
			expect(references[0]).toMatch(preApplication ? /^S62A\/\d{4}\/\d{7}\/PRE$/ : /^S62A\/\d{4}\/\d{7}$/);
			if (connected) expect(references[1]).toBe(references[0] + '/LBC');
			await expect(main.getByRole('heading', { level: 2, name: 'What happens next', exact: true })).toBeVisible();
			await expect(main.locator('p.govuk-body strong')).toHaveText(preApplication ? 'pre-notified' : 'new');
			await expect(this.returnLink()).toHaveAttribute('href', listPath);
			const cases = [];
			for (const reference of references) {
				const name = connected ? 'View the details for ' + reference : 'View the details for this case';
				const link = main.getByRole('link', { name, exact: true });
				await expect(link).toBeVisible();
				const detailsPath = await link.getAttribute('href');
				if (!detailsPath || !/^\/s62a\/cases\/[^/?#]+$/.test(detailsPath))
					throw new Error('Invalid case details link for ' + reference);
				cases.push({ reference, detailsPath });
			}
			expect(new Set(cases.map((item) => item.detailsPath)).size).toBe(cases.length);
			return cases;
		}
	};
	private returnLink() {
		return this.page.getByRole('main').getByRole('link', { name: 'Return to your case list', exact: true });
	}
	public readonly actions = {
		returnToCaseList: async () => {
			await this.returnLink().click();
			await expect(this.page).toHaveURL((url) => url.pathname === listPath);
		}
	};
}
