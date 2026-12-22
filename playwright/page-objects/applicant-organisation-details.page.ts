import { expect, type Page } from '@playwright/test';
import { DETAIL_LIMITS, CheckDetailsComponent } from '../page-components/check-details.component.ts';
import { CHECK_APPLICANT_ORGANISATIONS as labels } from '../page-strings/create-case.strings.ts';
import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import type { ApplicantOrganisation } from '../types/create-case-answers.type.ts';
import type { PageDisplayOptions } from '../types/page-options.type.ts';

export class CheckApplicantOrganisationsPage {
	private readonly page: Page;
	public readonly checkDetails: CheckDetailsComponent;
	constructor(page: Page) {
		this.page = page;
		this.checkDetails = new CheckDetailsComponent(page);
	}
	private main() {
		return this.page.getByRole('main');
	}
	public readonly actions = {
		clickAddDetails: async () => {
			await this.main().getByRole('button', { name: 'Add details', exact: true }).click();
		},
		cancelRemoval: async () => {
			await this.main().getByRole('link', { name: 'Cancel', exact: true }).click();
		},
		confirmRemoval: async () => {
			await this.main().getByRole('button', { name: labels.remove, exact: true }).click();
		}
	};
	public readonly assertions = {
		isPageDisplayed: async (
			organisations: readonly ApplicantOrganisation[],
			{
				pageValidation = 'fullValidation',
				timeout = PAGE_TIMEOUTS.pages.checkApplicantOrganisations
			}: PageDisplayOptions = {}
		) => {
			const count = organisations.length;
			await this.checkDetails.assertions.isPageDisplayed({
				state: count ? 'withDetails' : 'withoutDetails',
				expectedTitleParts: [labels.title],
				expectedUrlContains: labels.url,
				expectedHeaders: labels.headers,
				emptyText: labels.emptyText,
				pageValidation,
				timeout
			});
			await this.checkDetails.assertions.hasRowCount(count);
			const main = this.main();
			const next = main.getByRole('button', { name: 'Continue', exact: true });
			await this.checkDetails.assertions.hasAddDetailsAvailability(DETAIL_LIMITS.applicantOrganisations, timeout);
			if (!count) {
				await expect(next).toHaveCount(0);
				return;
			}
			await expect(next).toBeVisible();
			await this.checkDetails.assertions.hasRowActions({ expectRemove: count > 1 });
			if (count === 1) await expect(main.getByRole('link', { name: /Remove/ })).toHaveCount(0);
			for (const [index, org] of organisations.entries()) {
				const cells = main.locator('tbody tr').nth(index).locator('th,td');
				await expect(cells.nth(0)).toHaveText(org.name);
				const values = Object.values(org.address).filter(Boolean);
				if (!values.length) await expect(cells.nth(1)).toHaveText('-');
				for (const value of values) await expect(cells.nth(1)).toContainText(value);
			}
		},
		isRemovalDisplayed: async (name: string) => {
			const main = this.main();
			await expect(main.getByRole('heading', { name: labels.remove, exact: true })).toBeVisible();
			await expect(main).toContainText(labels.warning);
			await expect(main).toContainText(name);
		}
	};
}
