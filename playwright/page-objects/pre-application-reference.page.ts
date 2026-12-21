import { expect, type Page } from '@playwright/test';

import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { CommonComponent } from '../page-components/common.component.ts';
import { ListboxComponent } from '../page-components/listbox.component.ts';
import { runPageValidation } from '../page-utilities/page-validation.utility.ts';
import { PRE_APPLICATION_REFERENCE } from '../page-strings/create-case.strings.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';
import type { PreApplicationReferenceVariant } from '../types/create-case-options.types.ts';

const DEFAULT_TIMEOUT = PAGE_TIMEOUTS.pages.preApplicationReference;

type PreApplicationReferencePageOptions = PageDisplayOptions & {
	variant?: PreApplicationReferenceVariant;
};

type PreApplicationReferenceValueOptions = {
	variant?: PreApplicationReferenceVariant;
};

export class PreApplicationReferencePage {
	private readonly page: Page;
	private readonly commonComponent: CommonComponent;

	public readonly preApplicationReferenceListbox: ListboxComponent;

	constructor(page: Page) {
		this.page = page;
		this.commonComponent = new CommonComponent(page);
		this.preApplicationReferenceListbox = new ListboxComponent(page, 'preApplicationCaseId');
	}

	private getPageConfig(variant: PreApplicationReferenceVariant) {
		return {
			title: PRE_APPLICATION_REFERENCE.title,
			...PRE_APPLICATION_REFERENCE[variant]
		};
	}

	public readonly actions = {
		/**
		 * Enters the Council pre-application reference.
		 */
		enterReference: async (reference: string) => {
			await this.page.locator(`#${PRE_APPLICATION_REFERENCE.council.inputId}`).fill(reference);

			return this.actions;
		}
	};

	public readonly assertions = {
		/**
		 * Verifies the pre-application reference page is displayed.
		 * Full validation also checks the relevant input, back link, and continue button.
		 */
		isPageDisplayed: async (options: PreApplicationReferencePageOptions = {}) => {
			const { variant = 'pins', pageValidation = 'fullValidation', timeout = DEFAULT_TIMEOUT } = options;

			const pageConfig = this.getPageConfig(variant);

			await runPageValidation(
				pageValidation,
				async () => {
					await this.commonComponent.assertions.verifyPageTitle(pageConfig.title, {
						timeout
					});
				},
				async () => {
					await expect(
						this.page.locator(`label[for="${pageConfig.inputId}"]`, {
							hasText: pageConfig.title
						}),
						'Pre-application reference label should be visible'
					).toBeVisible({
						timeout
					});

					if (variant === 'pins') {
						await expect(
							this.page.locator(`input#${pageConfig.inputId}[role="combobox"]`),
							'Pre-application reference listbox should be visible'
						).toBeVisible({
							timeout
						});

						await expect(
							this.page.locator(`#${pageConfig.inputId}-select`),
							'Pre-application reference select should be attached'
						).toBeAttached({
							timeout
						});
					} else {
						await expect(
							this.page.locator(`input#${pageConfig.inputId}[type="text"]`),
							'Pre-application reference input should be visible'
						).toBeVisible({
							timeout
						});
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
		},

		/**
		 * Verifies the expected pre-application reference value.
		 */
		hasReferenceValue: async (expectedValue: string, options: PreApplicationReferenceValueOptions = {}) => {
			const { variant = 'pins' } = options;
			const pageConfig = this.getPageConfig(variant);

			if (variant === 'pins') {
				await this.preApplicationReferenceListbox.assertions.hasValue(expectedValue);
			} else {
				await expect(this.page.locator(`#${pageConfig.inputId}`)).toHaveValue(expectedValue, {
					timeout: DEFAULT_TIMEOUT
				});
			}

			return this.assertions;
		},

		/**
		 * Checks the summary and inline error for the active reference field.
		 */
		isErrorDisplayed: async (
			variant: PreApplicationReferenceVariant = 'council',
			message: string = PRE_APPLICATION_REFERENCE.error
		) => {
			const { inputId } = this.getPageConfig(variant);
			await this.commonComponent.assertions.verifyErrorSummary(message, {
				href: '#' + inputId,
				inlineId: inputId + '-error'
			});
			await expect(this.page.locator('.govuk-form-group--error', { hasText: message })).toBeVisible();
			return this.assertions;
		}
	};
}
