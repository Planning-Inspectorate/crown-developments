import { expect, type Page } from '@playwright/test';

import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { AddressUtility } from '../page-components/address.component.ts';
import { CommonComponent } from '../page-components/common.component.ts';
import { runPageValidation } from '../page-utilities/page-validation.utility.ts';
import { APPLICANT_ORGANISATION_ADDRESS } from '../page-strings/create-case.strings.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';
import type { AddressErrorHrefIds } from '../types/component-types/address.type.ts';

const DEFAULT_TIMEOUT = PAGE_TIMEOUTS.pages.applicantOrganisationAddress;

const APPLICANT_ORGANISATION_ADDRESS_ERROR_HREF_IDS = {
	line1: 'organisationAddress_addressLine1',
	line2: 'organisationAddress_addressLine2',
	town: 'organisationAddress_townCity',
	county: 'organisationAddress_county',
	postcode: 'organisationAddress_postcode'
} satisfies AddressErrorHrefIds;

const APPLICANT_ORGANISATION_ADDRESS_FIELDS = [
	{
		fieldId: 'address-line-1',
		name: 'organisationAddress_addressLine1',
		label: 'Address line 1 (optional)',
		autocomplete: 'address-line1'
	},
	{
		fieldId: 'address-line-2',
		name: 'organisationAddress_addressLine2',
		label: 'Address line 2 (optional)',
		autocomplete: 'address-line2'
	},
	{
		fieldId: 'address-town',
		name: 'organisationAddress_townCity',
		label: 'Town or city (optional)',
		autocomplete: 'address-level2'
	},
	{
		fieldId: 'address-county',
		name: 'organisationAddress_county',
		label: 'County (optional)',
		autocomplete: 'address-level1'
	},
	{
		fieldId: 'address-postcode',
		name: 'organisationAddress_postcode',
		label: 'Postcode (optional)',
		autocomplete: 'postal-code'
	}
] as const;

export class ApplicantOrganisationAddressPage {
	private readonly page: Page;
	private readonly commonComponent: CommonComponent;

	public readonly address: AddressUtility;

	constructor(page: Page) {
		this.page = page;
		this.commonComponent = new CommonComponent(page);
		this.address = new AddressUtility(page, {
			errorHrefIds: APPLICANT_ORGANISATION_ADDRESS_ERROR_HREF_IDS
		});
	}

	public readonly assertions = {
		/**
		 * Verifies the applicant organisation address page is displayed.
		 * Full validation also checks fields, labels,
		 * back link, and continue button.
		 */
		isPageDisplayed: async (options: PageDisplayOptions = {}) => {
			const { pageValidation = 'fullValidation', timeout = DEFAULT_TIMEOUT } = options;

			await runPageValidation(
				pageValidation,
				async () => {
					await this.commonComponent.assertions.verifyPageURL(APPLICANT_ORGANISATION_ADDRESS.url, {
						timeout
					});
					await this.commonComponent.assertions.verifyPageTitle(APPLICANT_ORGANISATION_ADDRESS.title, {
						timeout
					});
				},
				async () => {
					for (const field of APPLICANT_ORGANISATION_ADDRESS_FIELDS) {
						await expect(
							this.page.locator(`label[for="${field.fieldId}"]`, {
								hasText: field.label
							}),
							`Label '${field.label}' should be visible`
						).toBeVisible({
							timeout
						});

						const input = this.page.locator(`#${field.fieldId}`);

						await expect(input, `Input '${field.fieldId}' should be visible`).toBeVisible({
							timeout
						});
						await expect(input).toHaveAttribute('name', field.name);
						await expect(input).toHaveAttribute('type', 'text');
						await expect(input).toHaveAttribute('autocomplete', field.autocomplete);
					}

					await this.commonComponent.assertions.checkActionExists('back', {
						timeout
					});
					await this.commonComponent.assertions.checkActionExists('continue', {
						timeout
					});
				}
			);

			return this.assertions;
		}
	};
}
