import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';
import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { HeaderUtility } from '../page-utilities/header.utility.ts';
import { HEADER } from '../page-strings/header.strings.ts';

const CASES_PATH = HEADER.links.allCases.href;
const DEFAULT_TIMEOUT = PAGE_TIMEOUTS.pages.cases;

type CaseTableColumn = 'Reference' | 'Site location' | 'Local planning authority (LPA)' | 'Application type' | 'Status';

export class CasesPage {
	private readonly page: Page;
	private readonly headerUtility: HeaderUtility;

	constructor(page: Page, headerUtility: HeaderUtility = new HeaderUtility(page)) {
		this.page = page;
		this.headerUtility = headerUtility;
	}

	private readonly locators = {
		pageHeading: (): Locator => this.page.locator('h1.govuk-heading-xl'),
		searchForm: (): Locator => this.page.locator('#search-bar-form'),
		searchLabel: (): Locator => this.page.locator('#search-label'),
		searchHint: (): Locator => this.page.locator('#search-hint'),
		searchInput: (): Locator => this.page.locator('#search-input'),
		searchButton: (): Locator => this.page.locator('#search-button'),
		casesTable: (): Locator => this.page.locator('table.govuk-table'),
		tableRows: (): Locator => this.page.locator('tbody.govuk-table__body tr.govuk-table__row'),

		tableColumnHeader: (name: CaseTableColumn): Locator =>
			this.page.getByRole('button', {
				name,
				exact: true
			}),

		referenceLink: (reference: string): Locator =>
			this.page.locator('table.govuk-table').getByRole('link', {
				name: reference,
				exact: true
			})
	};

	public readonly assertions = {
		/**
		 * Verifies the cases page is displayed, including the header,
		 * search functionality and case table column headings.
		 */
		isPageDisplayed: async () => {
			try {
				await this.page.waitForURL((url) => url.pathname === CASES_PATH, {
					timeout: DEFAULT_TIMEOUT
				});
			} catch {
				throw new Error('Test failed: Cases page did not load in time');
			}

			await this.headerUtility.assertions.isHeaderDisplayed();

			await expect(this.locators.pageHeading()).toBeVisible();
			await expect(this.locators.pageHeading()).toHaveText(HEADER.serviceName);

			await expect(this.locators.searchForm()).toBeVisible();

			await expect(this.locators.searchLabel()).toBeVisible();
			await expect(this.locators.searchLabel()).toContainText('Search cases');

			await expect(this.locators.searchHint()).toBeVisible();
			await expect(this.locators.searchHint()).toContainText(
				'To find a specific case, search by reference or historical reference.'
			);

			await expect(this.locators.searchInput()).toBeVisible();

			await expect(this.locators.searchButton()).toBeVisible();
			await expect(this.locators.searchButton()).toContainText('Search');

			await expect(this.locators.casesTable()).toBeVisible();

			await expect(this.locators.tableColumnHeader('Reference')).toBeVisible();
			await expect(this.locators.tableColumnHeader('Site location')).toBeVisible();
			await expect(this.locators.tableColumnHeader('Local planning authority (LPA)')).toBeVisible();
			await expect(this.locators.tableColumnHeader('Application type')).toBeVisible();
			await expect(this.locators.tableColumnHeader('Status')).toBeVisible();

			return this.assertions;
		},

		/**
		 * Verifies the specified case reference is displayed in the cases table.
		 */
		isReferenceDisplayed: async (reference: string) => {
			await expect(this.locators.referenceLink(reference), `Reference '${reference}' should be visible`).toBeVisible();

			return this.assertions;
		},

		/**
		 * Verifies the search input contains the expected value.
		 */
		searchInputHasValue: async (expectedValue: string) => {
			await expect(this.locators.searchInput()).toHaveValue(expectedValue);

			return this.assertions;
		},

		/**
		 * Verifies the current page URL matches the expected URL.
		 */
		urlContains: async (expectedUrl: string | RegExp) => {
			await expect(this.page).toHaveURL(expectedUrl);

			return this.assertions;
		}
	};

	public readonly actions = {
		/**
		 * Navigates to the Section 62A cases page.
		 */
		goto: async () => {
			await this.page.goto(CASES_PATH);

			return this.actions;
		},

		/**
		 * Enters the supplied search criteria into the search input.
		 */
		typeSearchCases: async (searchText: string) => {
			const searchInput = this.locators.searchInput();

			await expect(searchInput, 'Search input should be visible before typing').toBeVisible();
			await searchInput.fill(searchText);

			return this.actions;
		},

		/**
		 * Clicks the Search button and waits for the submitted
		 * search criteria to appear in the URL.
		 */
		clickSearchCasesButton: async () => {
			const searchButton = this.locators.searchButton();

			await expect(searchButton, 'Search button should be visible before clicking').toBeVisible();

			const criteria = await this.locators.searchInput().inputValue();

			await Promise.all([
				this.page.waitForURL(
					(url) => url.pathname === CASES_PATH && url.searchParams.get('searchCriteria') === criteria,
					{
						timeout: DEFAULT_TIMEOUT
					}
				),
				searchButton.click()
			]);

			return this.actions;
		},

		/**
		 * Searches for a case using a reference or historical reference.
		 */
		searchCases: async (searchText: string) => {
			await this.actions.typeSearchCases(searchText);
			await this.actions.clickSearchCasesButton();

			return this.actions;
		},

		/**
		 * Clicks the specified case reference and waits for
		 * navigation to the corresponding case details page.
		 */
		clickReference: async (reference: string) => {
			const referenceLink = this.locators.referenceLink(reference);

			await expect(referenceLink, `Reference link '${reference}' should be visible before clicking`).toBeVisible();

			const href = await referenceLink.getAttribute('href');

			if (!href?.startsWith(CASES_PATH + '/')) {
				throw new Error('Unexpected case reference URL: ' + href);
			}

			await Promise.all([
				this.page.waitForURL(new URL(href, this.page.url()).href, {
					timeout: DEFAULT_TIMEOUT
				}),
				referenceLink.click()
			]);

			return this.actions;
		},

		/**
		 * Returns the number of case rows displayed on the current page.
		 */
		getCaseRowsCount: async (): Promise<number> => {
			return await this.locators.tableRows().count();
		}
	};
}
