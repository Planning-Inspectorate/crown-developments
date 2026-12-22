import { type Page } from '@playwright/test';

import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { CommonComponent } from '../page-components/common.component.ts';
import { RadioGroupComponent } from '../page-components/radio-group.component.ts';
import { runPageValidation } from '../page-utilities/page-validation.utility.ts';
import { APPLICANT_TYPE } from '../page-strings/create-case.strings.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';
import type { ApplicantTypeOption } from '../types/create-case-options.types.ts';

const DEFAULT_TIMEOUT = PAGE_TIMEOUTS.pages.applicantType;

export class ApplicantTypePage {
	private readonly commonComponent: CommonComponent;
	private readonly applicantTypeRadioGroup: RadioGroupComponent;

	constructor(page: Page) {
		this.commonComponent = new CommonComponent(page);
		this.applicantTypeRadioGroup = new RadioGroupComponent(page, 'applicantType');
	}

	private readonly optionTextMap: Record<ApplicantTypeOption, string> = APPLICANT_TYPE.options;

	public readonly actions = {
		/**
		 * Selects the applicant type.
		 */
		selectApplicantType: async (option: ApplicantTypeOption) => {
			await this.applicantTypeRadioGroup.actions.selectOptionContaining(this.optionTextMap[option]);

			return this.actions;
		}
	};

	public readonly assertions = {
		/**
		 * Verifies the applicant type page is displayed.
		 * Full validation also checks URL, radio options, back link, and continue button.
		 */
		isPageDisplayed: async (options: PageDisplayOptions = {}) => {
			const { pageValidation = 'fullValidation', timeout = DEFAULT_TIMEOUT } = options;

			await runPageValidation(
				pageValidation,
				async () => {
					await this.commonComponent.assertions.verifyPageURL(APPLICANT_TYPE.url, {
						timeout
					});
					await this.commonComponent.assertions.verifyPageTitle(APPLICANT_TYPE.title, {
						timeout
					});
				},
				async () => {
					await this.applicantTypeRadioGroup.assertions.hasOptions(Object.values(this.optionTextMap));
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
		 * Verifies the applicant type required error.
		 */
		isErrorDisplayed: async () => {
			await this.commonComponent.assertions.verifyErrorSummary(APPLICANT_TYPE.error, {
				href: APPLICANT_TYPE.errorHref,
				inlineId: APPLICANT_TYPE.inlineErrorId
			});

			return this.assertions;
		},

		/**
		 * Verifies the expected applicant type option is selected.
		 */
		hasSelectedRadioButton: async (option: ApplicantTypeOption) => {
			await this.applicantTypeRadioGroup.assertions.isOptionSelected(this.optionTextMap[option]);

			return this.assertions;
		}
	};
}
