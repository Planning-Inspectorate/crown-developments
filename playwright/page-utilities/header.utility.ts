import { expect, type Locator, type Page } from '@playwright/test';

import { HEADER } from '../page-strings/header.strings.ts';

export type HeaderLink = keyof typeof HEADER.links;

export class HeaderUtility {
	private readonly page: Page;

	constructor(page: Page) {
		this.page = page;
	}

	private readonly locators = {
		organisationLogo: (): Locator => this.page.locator('header.govuk-header svg'),

		serviceName: (): Locator => this.page.locator('.govuk-service-navigation__service-name'),

		phaseBannerTag: (): Locator => this.page.locator('.govuk-phase-banner__content__tag'),

		phaseBannerText: (): Locator => this.page.locator('.govuk-phase-banner__text'),

		headerLink: (option: HeaderLink): Locator => {
			const container =
				option === 'feedback'
					? this.page.locator('.govuk-phase-banner')
					: this.page.locator('.govuk-service-navigation');

			return container.getByRole('link', {
				name: HEADER.links[option].text,
				exact: true
			});
		}
	};

	public readonly assertions = {
		/**
		 * Checks the header and validates the Beta banner when present or explicitly required.
		 */
		isHeaderDisplayed: async ({ expectBetaBanner = false } = {}) => {
			const logo = this.locators.organisationLogo();

			await expect(logo).toBeVisible();
			await expect(logo.locator('title')).toHaveText(HEADER.organisationName);

			await expect(this.locators.serviceName()).toBeVisible();
			await expect(this.locators.serviceName()).toHaveText(HEADER.serviceName);

			for (const option of ['allCases', 'createNewCase', 'signOut'] as const) {
				await this.assertions.hasHeaderLink(option);
			}

			if (expectBetaBanner || (await this.page.locator('.govuk-phase-banner').count()) > 0) {
				await this.assertions.isPhaseBannerDisplayed();
			}

			return this.assertions;
		},

		/**
		 * Verifies the Beta banner, supporting text and feedback link.
		 */
		isPhaseBannerDisplayed: async () => {
			await expect(this.locators.phaseBannerTag()).toBeVisible();
			await expect(this.locators.phaseBannerTag()).toHaveText(HEADER.phaseBanner.tag);

			await expect(this.locators.phaseBannerText()).toBeVisible();
			await expect(this.locators.phaseBannerText()).toHaveText(
				`${HEADER.phaseBanner.text} ${HEADER.links.feedback.text}`
			);

			await this.assertions.hasHeaderLink('feedback');

			return this.assertions;
		},

		/**
		 * Verifies the specified header link is visible
		 * and has the expected destination URL.
		 */
		hasHeaderLink: async (option: HeaderLink) => {
			const link = this.locators.headerLink(option);

			await expect(link, `Header link '${HEADER.links[option].text}' should be visible`).toBeVisible();
			await expect(link).toHaveAttribute('href', HEADER.links[option].href);

			return this.assertions;
		},

		/**
		 * Verifies the specified navigation link is active.
		 */
		hasActiveHeaderLink: async (option: Exclude<HeaderLink, 'feedback'>) => {
			await expect(this.locators.headerLink(option)).toHaveAttribute('aria-current', 'page');

			return this.assertions;
		}
	};

	public readonly actions = {
		/**
		 * Clicks the specified header link.
		 */
		clickHeaderLink: async (option: HeaderLink) => {
			const link = this.locators.headerLink(option);

			await expect(link, `Header link '${HEADER.links[option].text}' should be visible before clicking`).toBeVisible();
			await link.click();

			return this.actions;
		}
	};
}
