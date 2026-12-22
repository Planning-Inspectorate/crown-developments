import { expect, type Page } from '@playwright/test';
import { CommonComponent } from '../page-components/common.component.ts';
import { APPLICANT_ORGANISATION_NAME as labels } from '../page-strings/create-case.strings.ts';
import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import type { PageDisplayOptions } from '../types/page-options.type.ts';

export class ApplicantOrganisationNamePage {
	private readonly page: Page;
	private readonly common: CommonComponent;
	constructor(page: Page) {
		this.page = page;
		this.common = new CommonComponent(page);
	}
	private input() {
		return this.page.locator('#organisationName');
	}
	public readonly actions = {
		enterName: async (name: string) => {
			await this.input().fill(name);
			await this.assertions.hasName(name);
		}
	};
	public readonly assertions = {
		isPageDisplayed: async ({
			pageValidation = 'fullValidation',
			timeout = PAGE_TIMEOUTS.pages.applicantOrganisationName
		}: PageDisplayOptions = {}) => {
			await this.common.assertions.verifyPageURL(labels.url, { timeout });
			await this.common.assertions.verifyPageTitle(labels.title, { timeout });
			await expect(this.input()).toBeVisible();
			if (pageValidation === 'fullValidation') {
				await expect(this.input()).toHaveAttribute('name', 'organisationName');
				await this.common.assertions.checkActionExists('continue');
				await this.common.assertions.checkActionExists('back');
			}
		},
		hasName: async (name: string) => {
			await expect(this.input()).toHaveValue(name);
		},
		isErrorDisplayed: async () => {
			await this.common.assertions.verifyErrorSummary(labels.required, {
				href: '#organisationName',
				inlineId: 'organisationName-error'
			});
		}
	};
}
