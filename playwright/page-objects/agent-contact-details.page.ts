import { expect, type Page } from '@playwright/test';

import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { CommonComponent } from '../page-components/common.component.ts';
import { CheckDetailsComponent, type CheckDetailsPageState } from '../page-components/check-details.component.ts';
import { CHECK_AGENT_CONTACT_DETAILS } from '../page-strings/create-case.strings.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';

const DEFAULT_TIMEOUT = PAGE_TIMEOUTS.pages.checkAgentContactDetails;

type CheckAgentContactDetailsPageOptions = PageDisplayOptions & {
	state?: CheckDetailsPageState;
};

export class CheckAgentContactDetailsPage {
	private readonly page: Page;
	private readonly commonComponent: CommonComponent;

	public readonly checkDetails: CheckDetailsComponent;

	constructor(page: Page) {
		this.page = page;
		this.commonComponent = new CommonComponent(page);
		this.checkDetails = new CheckDetailsComponent(page);
	}

	public readonly actions = {
		/**
		 * Clicks the Add details button.
		 */
		clickAddDetails: async () => {
			await this.page
				.getByRole('button', {
					name: CHECK_AGENT_CONTACT_DETAILS.buttons.addDetails,
					exact: true
				})
				.click();

			return this.actions;
		}
	};

	public readonly assertions = {
		/**
		 * Verifies the Check agent contact details page is displayed.
		 * Supports both empty and populated contact details states.
		 */
		isPageDisplayed: async (options: CheckAgentContactDetailsPageOptions = {}) => {
			const { state = 'withoutDetails', pageValidation = 'fullValidation', timeout = DEFAULT_TIMEOUT } = options;

			await this.checkDetails.assertions.isPageDisplayed({
				state,
				expectedTitleParts: [CHECK_AGENT_CONTACT_DETAILS.title],
				expectedUrlContains: CHECK_AGENT_CONTACT_DETAILS.url,
				emptyText: CHECK_AGENT_CONTACT_DETAILS.emptyText,
				expectedHeaders: CHECK_AGENT_CONTACT_DETAILS.headers,
				pageValidation,
				timeout
			});

			if (pageValidation === 'fullValidation') {
				await this.commonComponent.assertions.checkActionExists('back', {
					timeout
				});

				await expect(
					this.page.getByRole('button', {
						name: CHECK_AGENT_CONTACT_DETAILS.buttons.addDetails,
						exact: true
					})
				).toBeVisible({
					timeout
				});

				if (state === 'withDetails') {
					await this.checkDetails.assertions.hasRowActions({
						expectChange: true,
						expectRemove: true,
						allowSingleRowWithoutRemove: true
					});

					await this.commonComponent.assertions.checkActionExists('continue', {
						timeout
					});
				} else {
					await expect(
						this.page.getByRole('button', {
							name: CHECK_AGENT_CONTACT_DETAILS.buttons.continue,
							exact: true
						})
					).toHaveCount(0, {
						timeout
					});
				}
			}

			return this.assertions;
		}
	};
}
