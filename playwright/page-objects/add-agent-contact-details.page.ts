import { type Page } from '@playwright/test';

import { ContactDetailsComponent } from '../page-components/contact-details.component.ts';
import { ADD_AGENT_CONTACT_DETAILS } from '../page-strings/create-case.strings.ts';
import { PAGE_TIMEOUTS } from '../page-timeouts/test-timeouts.ts';
import { type PageDisplayOptions } from '../types/page-options.type.ts';

export class AddAgentContactDetailsPage {
	public readonly contactDetails: ContactDetailsComponent;

	constructor(page: Page) {
		this.contactDetails = new ContactDetailsComponent(page, {
			firstName: 'agentFirstName',
			lastName: 'agentLastName',
			email: 'agentContactEmail',
			telephoneNumber: 'agentContactTelephoneNumber'
		});
	}

	public readonly assertions = {
		isPageDisplayed: async (options: PageDisplayOptions = {}) => {
			await this.contactDetails.assertions.isPageDisplayed({
				expectedTitle: ADD_AGENT_CONTACT_DETAILS.title,
				expectedUrlContains: ADD_AGENT_CONTACT_DETAILS.url,
				pageValidation: options.pageValidation,
				timeout: options.timeout ?? PAGE_TIMEOUTS.pages.addAgentContactDetails
			});

			return this.assertions;
		}
	};
}
