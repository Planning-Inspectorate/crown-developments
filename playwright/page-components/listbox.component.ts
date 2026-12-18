import { randomInt } from 'node:crypto';

import { expect, type Page } from '@playwright/test';

const LISTBOX_OPTIONS_TIMEOUT = 60_000;

export type RandomListboxSelectionOptions = {
	searchText?: string;
	excludedOptions?: readonly string[];
};

export type DropListOptionSelection = ['autoRandom', RandomListboxSelectionOptions?] | ['specific', string];

export class ListboxComponent {
	private readonly page: Page;
	private readonly inputId: string;

	constructor(page: Page, inputId: string) {
		this.page = page;
		this.inputId = inputId;
	}

	public readonly assertions = {
		/**
		 * Verifies the listbox input contains the expected value.
		 */
		hasValue: async (expectedValue: string) => {
			await expect(this.page.locator(`input#${this.inputId}[role="combobox"]`)).toHaveValue(expectedValue);

			return this.assertions;
		},

		/**
		 * Opens the listbox and verifies a specific option is visible.
		 */
		hasOption: async (optionText: string) => {
			await this.actions.openOptions(optionText);

			await expect(
				this.page.locator(`#${this.inputId}__listbox`).getByRole('option', {
					name: optionText,
					exact: true
				}),
				`Listbox option '${optionText}' should be visible`
			).toBeVisible();

			return this.assertions;
		}
	};

	public readonly actions = {
		/**
		 * Opens the listbox by clicking the input and entering search text.
		 * Defaults to a space so options load without filtering by a value.
		 */
		openOptions: async (searchText = ' ') => {
			const input = this.page.locator(`input#${this.inputId}[role="combobox"]`);

			await expect(input, `Listbox input '${this.inputId}' should be visible`).toBeVisible();
			await input.click();
			await input.fill(searchText);

			await expect(this.page.locator(`#${this.inputId}__listbox`)).toBeVisible({
				timeout: LISTBOX_OPTIONS_TIMEOUT
			});

			return this.actions;
		},

		/**
		 * Selects a listbox option.
		 *
		 * Use 'specific' with an exact option string.
		 * Use 'autoRandom' to select a random available option.
		 *
		 * Random selection supports optional search text and excluded options.
		 */
		selectDropListOption: async (...selection: DropListOptionSelection): Promise<string> => {
			const selectionType = selection[0];

			const input = this.page.locator(`input#${this.inputId}[role="combobox"]`);
			const listbox = this.page.locator(`#${this.inputId}__listbox`);

			if (selectionType === 'specific') {
				const optionText = selection[1];

				await this.actions.openOptions(optionText);

				const option = listbox.getByRole('option', {
					name: optionText,
					exact: true
				});

				await expect(option, `Listbox option '${optionText}' should be visible before selecting`).toBeVisible({
					timeout: LISTBOX_OPTIONS_TIMEOUT
				});

				await option.click();
				await expect(input).toHaveValue(optionText);

				return optionText;
			}

			const { searchText = ' ', excludedOptions = [] } = selection[1] ?? {};

			await this.actions.openOptions(searchText);

			const options = listbox.getByRole('option');

			await expect(options.first(), `Listbox '${this.inputId}' should contain at least one option`).toBeVisible({
				timeout: LISTBOX_OPTIONS_TIMEOUT
			});

			const availableOptions = (await options.allTextContents())
				.map((option) => option.trim())
				.filter((option) => option && !excludedOptions.includes(option));

			if (availableOptions.length === 0) {
				throw new Error(
					[
						`No available listbox options found for '${this.inputId}'`,
						`Search text: '${searchText}'`,
						`Excluded options: ${excludedOptions.join(', ') || 'None'}`
					].join('\n')
				);
			}

			const selectedValue = availableOptions[randomInt(availableOptions.length)];

			if (!selectedValue) {
				throw new Error(`Unable to select an option from listbox '${this.inputId}'`);
			}

			const selectedOption = listbox
				.getByRole('option', {
					name: selectedValue,
					exact: true
				})
				.first();

			await expect(selectedOption).toBeVisible({
				timeout: LISTBOX_OPTIONS_TIMEOUT
			});

			await selectedOption.click();
			await expect(input).toHaveValue(selectedValue);

			return selectedValue;
		},

		/**
		 * Types search text into the listbox input without selecting an option.
		 */
		typeSearchText: async (searchText: string) => {
			const input = this.page.locator(`input#${this.inputId}[role="combobox"]`);

			await expect(input, `Listbox input '${this.inputId}' should be visible before typing`).toBeVisible();
			await input.fill(searchText);

			return this.actions;
		},

		/**
		 * Clears the listbox input value.
		 */
		clear: async () => {
			await this.page.locator(`input#${this.inputId}[role="combobox"]`).clear();

			return this.actions;
		}
	};
}
