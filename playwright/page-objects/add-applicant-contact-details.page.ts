import { expect, type Page } from '@playwright/test';

import { ContactDetailsComponent } from '../page-components/contact-details.component.ts';
import { ADD_APPLICANT_CONTACT_DETAILS } from '../page-strings/create-case.strings.ts';
import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';

export class AddApplicantContactDetailsPage {
	public readonly contactDetails: ContactDetailsComponent;

	private readonly page: Page;
	constructor(page: Page) {
		this.page = page;
		this.contactDetails = new ContactDetailsComponent(
			page,
			{
				firstName: 'applicantFirstName',
				lastName: 'applicantLastName',
				email: 'applicantContactEmail',
				telephoneNumber: 'applicantContactTelephoneNumber'
			},
			{
				firstNameRequired: "Enter the applicant's first name",
				lastNameRequired: "Enter the applicant's last name",
				emailRequired: "Enter the applicant's email address",
				emailTooLong: 'Input too long - Please enter no more than 250 characters'
			}
		);
	}

	public readonly actions = {
		selectOrganisation: async (name: string) => {
			const radio = this.page.getByRole('radio', { name, exact: true });
			await radio.check();
			await expect(radio).toBeChecked();
		}
	};
	public readonly assertions = {
		hasOrganisationChoices: async (names: readonly string[]) => {
			const main = this.page.getByRole('main');
			await expect(main.getByRole('radio')).toHaveCount(names.length > 1 ? names.length : 0);
			if (names.length > 1) {
				await expect(main.getByText('Which organisation is this contact for?', { exact: true })).toBeVisible();
				for (const name of names) await expect(main.getByRole('radio', { name, exact: true })).toBeVisible();
			}
		},
		isPageDisplayed: async (options: PageDisplayOptions = {}) => {
			await this.contactDetails.assertions.isPageDisplayed({
				expectedTitle: ADD_APPLICANT_CONTACT_DETAILS.title,
				expectedUrlContains: ADD_APPLICANT_CONTACT_DETAILS.url,
				pageValidation: options.pageValidation,
				timeout: options.timeout ?? PAGE_TIMEOUTS.pages.addApplicantContactDetails
			});

			return this.assertions;
		}
	};
}
