import { expect, type Locator, type Page } from '@playwright/test';

import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { CommonComponent } from './common.component.ts';
import { runPageValidation } from '../page-utilities/page-validation.utility.ts';
import type {
	CheckYourAnswersAction,
	CheckYourAnswersRowRule,
	CheckAnswersPageOptions,
	ValidateCheckYourAnswersRowsOptions,
	CheckAnswersRowLookupOptions,
	CheckAnswersRow
} from '../types/component-types/check-answers.type.ts';
export type { CheckYourAnswersAction, CheckYourAnswersRowRule } from '../types/component-types/check-answers.type.ts';

const DEFAULT_TIMEOUT = PAGE_TIMEOUTS.components.checkAnswers;

export class CheckAnswersComponent {
	private readonly page: Page;
	private readonly commonComponent: CommonComponent;

	constructor(page: Page) {
		this.page = page;
		this.commonComponent = new CommonComponent(page);
	}

	/**
	 * Normalises text from the page by trimming leading and trailing
	 * whitespace and replacing multiple spaces or line breaks with a
	 * single space.
	 */
	private normaliseText(text: string): string {
		return text.trim().replace(/\s+/g, ' ');
	}

	private get rows() {
		return this.page.locator('main .govuk-summary-list__row');
	}

	private getSummaryRowByKey(keyText: string, options: CheckAnswersRowLookupOptions = {}): Locator {
		const key = this.page.locator('.govuk-summary-list__key').and(this.page.getByText(keyText, { exact: true }));
		const row = this.rows.filter({ has: key });
		if (!options.actionHrefContains) return row;
		const href = JSON.stringify(options.actionHrefContains);
		return row.filter({ has: this.page.locator('.govuk-summary-list__actions a[href*=' + href + ']') });
	}

	// One browser read per attempt. Keep individual list items separate, including their organisation labels.
	private async readRows() {
		return this.rows.evaluateAll((rows) =>
			rows.map((row) => {
				const visible = (node: HTMLElement) =>
					node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
				const text = (node: HTMLElement) => node.innerText.trim().replace(/\s+/g, ' ');
				const key = row.querySelector<HTMLElement>('.govuk-summary-list__key');
				const value = row.querySelector<HTMLElement>('.govuk-summary-list__value');
				const links = row.querySelectorAll<HTMLAnchorElement>('.govuk-summary-list__actions a');
				const link = links[0];
				if (!key || !value || links.length !== 1 || !visible(key) || !visible(value) || !visible(link)) {
					return { error: 'Expected a visible key, value and one action link', key: key?.textContent?.trim() };
				}
				const items = Array.from(value.querySelectorAll<HTMLElement>('li'));
				// GOV.UK links include a visually hidden question name for screen readers.
				const action = link.cloneNode(true) as HTMLElement;
				action.querySelectorAll('.govuk-visually-hidden').forEach((node) => node.remove());
				return {
					key: text(key),
					values: items.length ? items.filter(visible).map(text) : [text(value)],
					action: action.textContent?.trim(),
					path: link.origin === location.origin ? link.pathname : link.href
				};
			})
		);
	}

	public readonly actions = {
		submit: async (buttonText: string) => {
			const button = this.page.getByRole('main').getByRole('button', { name: buttonText, exact: true });
			await expect(button).toHaveAttribute('type', 'submit');
			await expect(button).toBeEnabled();
			await button.click();
		},

		/**
		 * Clicks the Change or Answer action link for a given Check your
		 * answers row.
		 *
		 * Optionally verifies that the action text matches the expected
		 * action before clicking.
		 */
		clickCheckYourAnswersAction: async (
			keyText: string,
			expectedAction?: CheckYourAnswersAction,
			options: CheckAnswersRowLookupOptions = {}
		) => {
			const row = this.getSummaryRowByKey(keyText, options);
			const actionLink = row.locator('.govuk-summary-list__actions a.govuk-link').first();

			await expect(actionLink, `Action link for '${keyText}' should be visible`).toBeVisible();

			const actionText = this.normaliseText(await actionLink.innerText());

			if (expectedAction && !actionText.includes(expectedAction)) {
				throw new Error(`Expected action '${expectedAction}' for '${keyText}' but found '${actionText}'`);
			}

			await actionLink.click();

			return this.actions;
		}
	};

	public readonly assertions = {
		/** Validate every row in display order, including expanded lists and edit destinations. */
		hasExactRows: async (expected: readonly CheckAnswersRow[], timeout: number = DEFAULT_TIMEOUT) => {
			await expect(this.rows).toHaveCount(expected.length, { timeout });
			const toggles = this.rows.getByRole('button', { name: /^Show \d+ more$/i });
			const count = await toggles.count();
			for (let index = 0; index < count; index++) {
				// Each click removes a button from the matching set, so use the first remaining button.
				await toggles.first().click({ timeout });
			}
			const normalised = expected.map((row) => ({
				...row,
				values: row.values.map((value) => this.normaliseText(value))
			}));
			await expect
				.poll(() => this.readRows(), { timeout, message: 'Check your answers rows, values, actions and destinations' })
				.toEqual(normalised);
			return this.assertions;
		},

		/**
		 * Verifies the Check your answers page is displayed.
		 *
		 * Basic validation checks the page load state and page title.
		 * Full validation also checks the URL, summary list, expected keys,
		 * row structure, optional warning text, and submit button.
		 */
		isPageDisplayed: async (options: CheckAnswersPageOptions = {}) => {
			const {
				expectedTitle = 'Check your answers',
				expectedUrlContains,
				expectedKeys = [],
				expectedWarningText,
				submitButtonText = 'Accept & Submit',
				pageValidation = 'fullValidation',
				timeout = DEFAULT_TIMEOUT
			} = options;

			await runPageValidation(
				pageValidation,
				async () => {
					if (expectedUrlContains) {
						await this.commonComponent.assertions.verifyPageURL(expectedUrlContains, {
							timeout
						});
					}

					await this.commonComponent.assertions.verifyPageTitle(expectedTitle, {
						timeout
					});
				},
				async () => {
					await expect(
						this.page.locator('dl.govuk-summary-list'),
						'Check your answers summary list should be visible'
					).toBeVisible({
						timeout
					});

					for (const keyText of expectedKeys) {
						const row = this.getSummaryRowByKey(keyText);

						await expect(
							row.locator('.govuk-summary-list__key').first(),
							`Summary key '${keyText}' should be visible`
						).toBeVisible({
							timeout
						});
					}

					await expect(this.rows.first()).toBeVisible({ timeout });
					const warning = this.page.locator('main .govuk-warning-text');
					if (expectedWarningText === null) await expect(warning).toHaveCount(0, { timeout });
					else if (expectedWarningText) {
						await expect(warning).toBeVisible({ timeout });
						await expect(warning).toContainText(expectedWarningText, { timeout });
					}
					const submitButton = this.page.getByRole('button', {
						name: submitButtonText,
						exact: true
					});

					await expect(submitButton, `${submitButtonText} button should be visible`).toBeVisible({
						timeout
					});

					await expect(submitButton).toHaveAttribute('type', 'submit');
				}
			);

			return this.assertions;
		},

		/**
		 * Validates mandatory and optional rows on the Check your answers page.
		 *
		 * Mandatory rows must always have a Change action.
		 * Optional rows must have Change when a value exists, or Answer when
		 * the value is empty.
		 */
		validateCheckYourAnswersRows: async (options: ValidateCheckYourAnswersRowsOptions = {}) => {
			const { mandatoryKeys = [], optionalKeys = [] } = options;

			const assertRow = async (keyText: string, rule: CheckYourAnswersRowRule) => {
				const row = this.getSummaryRowByKey(keyText);
				const value = row.locator('.govuk-summary-list__value').first();
				const actionLink = row.locator('.govuk-summary-list__actions a.govuk-link').first();

				await expect(value, `Value for '${keyText}' should exist`).toBeAttached();
				await expect(actionLink, `Action link for '${keyText}' should be visible`).toBeVisible();

				const valueText = this.normaliseText(await value.innerText());
				const actionText = this.normaliseText(await actionLink.innerText());

				if (rule === 'mandatory') {
					expect(actionText, `Mandatory row '${keyText}' should have a Change action`).toContain('Change');

					return;
				}

				if (valueText.length > 0 && valueText !== 'Not started') {
					expect(actionText, `Optional row '${keyText}' with a value should have a Change action`).toContain('Change');

					return;
				}

				expect(actionText, `Optional row '${keyText}' without a value should have an Answer action`).toContain(
					'Answer'
				);
			};

			for (const keyText of mandatoryKeys) {
				await assertRow(keyText, 'mandatory');
			}

			for (const keyText of optionalKeys) {
				await assertRow(keyText, 'optional');
			}

			return this.assertions;
		},

		/**
		 * Verifies that a Check your answers row contains one or more
		 * expected values.
		 *
		 * Empty expected values are ignored.
		 */
		hasRowValues: async (
			keyText: string,
			expectedValues: string | string[],
			options: CheckAnswersRowLookupOptions = {}
		) => {
			const values = (Array.isArray(expectedValues) ? expectedValues : [expectedValues]).filter(
				(value): value is string => Boolean(value?.trim())
			);

			if (values.length === 0) {
				return this.assertions;
			}

			const row = this.getSummaryRowByKey(keyText, options);
			const value = row.locator('.govuk-summary-list__value').first();

			await expect(value, `Value for '${keyText}' should exist`).toBeAttached();

			const actualText = this.normaliseText(await value.innerText());

			for (const expectedValue of values) {
				const trimmedExpectedValue = expectedValue.trim();

				expect(
					actualText,
					[
						'Check Your Answers validation failed',
						`Row: '${keyText}'`,
						options.actionHrefContains ? `Action href contains: '${options.actionHrefContains}'` : '',
						`Expected value: '${trimmedExpectedValue}'`,
						`Actual value: '${actualText}'`
					]
						.filter(Boolean)
						.join('\n')
				).toContain(trimmedExpectedValue);
			}

			return this.assertions;
		},

		/**
		 * Verifies a Check your answers row has the expected action.
		 */
		hasRowAction: async (
			keyText: string,
			expectedAction: CheckYourAnswersAction,
			options: CheckAnswersRowLookupOptions = {}
		) => {
			const row = this.getSummaryRowByKey(keyText, options);
			const actionLink = row.locator('.govuk-summary-list__actions a.govuk-link').first();

			await expect(actionLink, `Action link for '${keyText}' should be visible`).toBeVisible();

			const actionText = this.normaliseText(await actionLink.innerText());

			expect(actionText, `Expected action '${expectedAction}' for '${keyText}'`).toContain(expectedAction);

			return this.assertions;
		}
	};
}
