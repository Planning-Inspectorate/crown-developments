import { expect, type Page } from '@playwright/test';
import { CheckDetailsComponent, type CheckDetailsPageState } from '../page-components/check-details.component.ts';
import { CHECK_APPLICANT_CONTACT_DETAILS as labels } from '../page-strings/create-case.strings.ts';
import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import type { ApplicantContact } from '../types/create-case-answers.type.ts';
import type { PageDisplayOptions } from '../types/page-options.type.ts';

export class CheckApplicantContactDetailsPage {
	private readonly page: Page;
	public readonly checkDetails: CheckDetailsComponent;
	constructor(page: Page) {
		this.page = page;
		this.checkDetails = new CheckDetailsComponent(page);
	}
	private addButton() {
		return this.page.getByRole('button', { name: 'Add details', exact: true });
	}
	public readonly actions = {
		clickAddDetails: async () => {
			await this.addButton().click();
		}
	};
	public readonly assertions = {
		isPageDisplayed: async ({
			optional,
			state,
			pageValidation = 'fullValidation',
			timeout = PAGE_TIMEOUTS.pages.checkApplicantContactDetails
		}: PageDisplayOptions & { optional: boolean; state: CheckDetailsPageState }) => {
			const title = labels.title + (optional ? ' (optional)' : '');
			await this.checkDetails.assertions.isPageDisplayed({
				state,
				expectedTitleParts: [title],
				expectedUrlContains: labels.url,
				emptyText: labels.emptyText,
				expectedHeaders: labels.headers,
				pageValidation,
				timeout
			});
			await expect(this.page.locator('main h1')).toHaveText(title, { timeout });
			if (state === 'withoutDetails') await this.checkDetails.assertions.hasRowCount(0);
			else await expect(this.page.locator('main tbody tr').first()).toBeVisible();
			if (state === 'withoutDetails' || (await this.page.locator('main tbody tr').count()) < 10)
				await expect(this.addButton()).toBeVisible();
			const next = this.page.getByRole('button', { name: 'Continue', exact: true });
			if (optional || state === 'withDetails') await expect(next).toBeVisible();
			else await expect(next).toHaveCount(0);
			if (pageValidation === 'fullValidation') {
				const hint = this.page.getByText(labels.hint, { exact: true });
				if (optional) await expect(hint).toBeVisible();
				else await expect(hint).toHaveCount(0);
				await expect(this.page.getByRole('link', { name: 'Back', exact: true })).toBeVisible();
			}
		},
		hasContacts: async (contacts: readonly ApplicantContact[], optional: boolean) => {
			await this.checkDetails.assertions.hasRowCount(contacts.length);
			if (!contacts.length) return;
			const table = this.page.locator('main table');
			const linked = Boolean(contacts[0].organisationName);
			await expect(table.getByRole('columnheader', { name: 'Applicant organisation', exact: true })).toHaveCount(
				linked ? 1 : 0
			);
			for (const [index, contact] of contacts.entries()) {
				if (contact.organisationName)
					await expect(table.locator('tbody tr').nth(index).locator('th,td').nth(3)).toHaveText(
						contact.organisationName
					);
				await this.checkDetails.assertions.hasRowValues(
					[contact.firstName, contact.lastName, contact.email, contact.telephoneNumber].filter(Boolean),
					'exists',
					index + 1
				);
			}
			const canRemove = optional || contacts.length > 1;
			await this.checkDetails.assertions.hasRowActions({ expectRemove: canRemove });
			if (!canRemove)
				await expect(this.page.locator('main tbody').getByRole('link', { name: /Remove/i })).toHaveCount(0);
		}
	};
}
