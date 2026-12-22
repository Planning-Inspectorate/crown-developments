import { type Page } from '@playwright/test';

import { ContactDetailsComponent } from '../page-components/contact-details.component.ts';
import { ADD_APPLICANT_CONTACT_DETAILS } from '../page-strings/create-case.strings.ts';
import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';

export class AddApplicantContactDetailsPage {
	public readonly contactDetails: ContactDetailsComponent;

	constructor(page: Page) {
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

	public readonly assertions = {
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
