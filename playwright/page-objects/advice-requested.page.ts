import { type Page } from '@playwright/test';

import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { CommonComponent } from '../page-components/common.component.ts';
import { RadioGroupComponent } from '../page-components/radio-group.component.ts';
import { runPageValidation } from '../page-utilities/page-validation.utility.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';
import { ADVICE_REQUESTED } from '../page-strings/create-case.strings.ts';
import type { AdviceRequestedVariant } from '../types/create-case-options.types.ts';

const DEFAULT_TIMEOUT = PAGE_TIMEOUTS.pages.adviceRequested;

export class AdviceRequestedPage {
	private readonly commonComponent: CommonComponent;
	private readonly adviceRequestedRadioGroup: RadioGroupComponent;

	constructor(page: Page) {
		this.commonComponent = new CommonComponent(page);
		this.adviceRequestedRadioGroup = new RadioGroupComponent(page, 'preApplicationAdviceId');
	}

	private readonly optionTextMap: Record<AdviceRequestedVariant, string> = ADVICE_REQUESTED.options;

	public readonly actions = {
		/**
		 * Selects the advice requested option.
		 */
		selectAdviceRequested: async (option: AdviceRequestedVariant) => {
			await this.adviceRequestedRadioGroup.actions.selectOptionContaining(this.optionTextMap[option]);

			return this.actions;
		}
	};

	public readonly assertions = {
		/**
		 * Verifies the advice requested page is displayed.
		 * Full validation also checks URL, radio options, back link, and continue button.
		 */
		isPageDisplayed: async (options: PageDisplayOptions = {}) => {
			const { pageValidation = 'fullValidation', timeout = DEFAULT_TIMEOUT } = options;

			await runPageValidation(
				pageValidation,
				async () => {
					await this.commonComponent.assertions.verifyPageURL(ADVICE_REQUESTED.url, {
						timeout
					});
					await this.commonComponent.assertions.verifyPageTitle(ADVICE_REQUESTED.title, {
						timeout
					});
				},
				async () => {
					await this.commonComponent.assertions.checkActionExists('back', {
						timeout
					});
					await this.adviceRequestedRadioGroup.assertions.hasOptions(Object.values(this.optionTextMap));
					await this.commonComponent.assertions.checkActionExists('continue', {
						timeout
					});
				}
			);

			return this.assertions;
		},

		/**
		 * Verifies the expected advice requested option is selected.
		 */
		hasSelectedRadioButton: async (option: AdviceRequestedVariant) => {
			await this.adviceRequestedRadioGroup.assertions.isOptionSelected(this.optionTextMap[option]);

			return this.assertions;
		},

		/**
		 * Verifies the advice requested required error.
		 */
		isErrorDisplayed: async () => {
			await this.commonComponent.assertions.verifyErrorSummary(ADVICE_REQUESTED.error, {
				href: ADVICE_REQUESTED.errorHref,
				inlineId: ADVICE_REQUESTED.inlineErrorId
			});

			return this.assertions;
		}
	};
}
