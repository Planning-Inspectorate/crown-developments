import { expect, test } from '@playwright/test';

import { preApplicationCreateCaseJourneys } from '../fixtures/pre-application-journeys.ts';
import { PageManager } from '../page-objects/page-manager.index.ts';
import { CreateCaseUtility } from '../page-utilities/create-case.utility.ts';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';

import type { Page } from '@playwright/test';
import type { ContactDetails } from '../types/component-types/contact-details.type.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';

const APPLICANT_TYPE_TITLE = 'Is the applicant an organisation or an individual?';

const basic = {
	pageValidation: 'basicValidation'
} as const;

/**
 * Return a pre-application journey configured with two agent contacts.
 */
function getMultipleAgentContactJourney(): CreateCaseJourney {
	const journey = preApplicationCreateCaseJourneys.find(
		(journey) =>
			journey.applicationType === 'planningPermission' &&
			journey.hasSecondaryLocalPlanningAuthority === 'no' &&
			journey.hasAgent === 'yes'
	);

	if (!journey) {
		throw new Error('No suitable pre-application fixture with an agent was found');
	}

	return {
		...journey,
		agentContacts: [{ email: 'agent.one@example.com' }, { email: 'agent.two@example.com' }]
	};
}

/**
 * Create a case containing two agent contacts and return to the
 * Check agent contact details page.
 */
async function setupMultipleAgentContacts(page: Page) {
	const pageManager = new PageManager(page);
	const createCaseUtility = new CreateCaseUtility(page);
	const journey = getMultipleAgentContactJourney();

	const answers = await createCaseUtility.createCase(journey, {
		fullValidation: false,
		validateCheckAnswers: false
	});

	if (answers.agentContacts?.length !== 2) {
		throw new Error('Expected exactly two captured agent contacts');
	}

	await pageManager.common.assertions.verifyPageTitle(APPLICANT_TYPE_TITLE);

	await pageManager.common.actions.clickActionButton('back');

	await pageManager.checkAgentContactDetails.assertions.isPageDisplayed({
		state: 'withDetails'
	});

	await pageManager.checkAgentContactDetails.assertions.hasContacts(answers.agentContacts);

	return {
		pageManager,
		contacts: answers.agentContacts
	};
}

/**
 * Verify that the expected agent contacts are displayed.
 */
async function verifyAgentContacts(pageManager: PageManager, contacts: readonly ContactDetails[]): Promise<void> {
	await pageManager.checkAgentContactDetails.assertions.isPageDisplayed({
		state: 'withDetails'
	});

	await pageManager.checkAgentContactDetails.assertions.hasContacts(contacts);
}

/**
 * Verify that saved agent contacts persist after navigating
 * forwards and then returning to the contact details page.
 */
async function verifyAgentContactsPersist(
	pageManager: PageManager,
	contacts: readonly ContactDetails[]
): Promise<void> {
	await pageManager.common.actions.clickActionButton('continue');

	await pageManager.common.assertions.verifyPageTitle(APPLICANT_TYPE_TITLE);

	await pageManager.common.actions.clickActionButton('back');

	await verifyAgentContacts(pageManager, contacts);
}

/**
 * Verify that the Remove contact confirmation page displays
 * the details of the selected contact.
 */
async function verifyRemoveContactPage(page: Page, contact: ContactDetails): Promise<void> {
	const main = page.getByRole('main');

	await expect(
		main.getByRole('heading', {
			name: 'Remove contact',
			exact: true
		})
	).toBeVisible();

	await expect(main).toContainText('Are you sure you want to remove this contact?');

	await expect(main).toContainText(`${contact.firstName} ${contact.lastName}`);

	await expect(main).toContainText(contact.email);

	await expect(
		main.getByRole('button', {
			name: 'Remove contact',
			exact: true
		})
	).toBeVisible();

	await expect(
		main.getByRole('link', {
			name: 'Cancel',
			exact: true
		})
	).toBeVisible();
}

/**
 * Start each test with a fresh browser session.
 */
test.use({
	storageState: undefined
});

test.beforeEach(async ({ page }) => {
	test.setTimeout(120_000);

	const pageManager = new PageManager(page);

	await pageManager.common.actions.clearBrowserState();

	await msLogin(page);
});

test.describe(
	'S62A > Create case > Manage multiple details',
	{
		tag: ['@regression', '@manage-multiple-details']
	},
	() => {
		/**
		 * Agent contacts
		 */
		test.describe(
			'Agent contacts',
			{
				tag: ['@agent-contacts', '@pre-application']
			},
			() => {
				for (const rowNumber of [1, 2]) {
					const position = rowNumber === 1 ? 'first' : 'second';

					test(`Change the ${position} agent contact`, async ({ page }) => {
						const { pageManager, contacts } = await test.step('Create a case with two agent contacts', async () => {
							return setupMultipleAgentContacts(page);
						});

						const list = pageManager.checkAgentContactDetails;
						const form = pageManager.addAgentContactDetails;

						const selectedContact = contacts[rowNumber - 1];

						const updatedContact: ContactDetails = {
							...selectedContact,
							firstName: 'Updated',
							lastName: 'Contact',
							email: `updated.agent.${rowNumber}@example.com`
						};

						const expectedContacts = contacts.map((contact, index) =>
							index === rowNumber - 1 ? updatedContact : contact
						);

						await test.step(`Select Change for the ${position} agent contact`, async () => {
							await list.checkDetails.actions.clickAction('change', rowNumber);

							await form.assertions.isPageDisplayed(basic);
						});

						await test.step('Verify the existing contact details are populated', async () => {
							await form.contactDetails.assertions.hasContactDetailsValues(selectedContact);
						});

						await test.step('Update and save the selected contact details', async () => {
							await form.contactDetails.actions.enterContactDetails(updatedContact);

							await form.contactDetails.assertions.hasContactDetailsValues(updatedContact);

							await pageManager.common.actions.clickActionButton('continue');
						});

						await test.step('Verify the selected contact has changed and the other contact is unchanged', async () => {
							await verifyAgentContacts(pageManager, expectedContacts);

							await expect(page.getByRole('main')).not.toContainText(selectedContact.email);
						});

						await test.step('Verify the updated contact details persist after navigation', async () => {
							await verifyAgentContactsPersist(pageManager, expectedContacts);
						});
					});

					test(`Cancel and confirm removal of the ${position} agent contact`, async ({ page }) => {
						const { pageManager, contacts } = await test.step('Create a case with two agent contacts', async () => {
							return setupMultipleAgentContacts(page);
						});

						const list = pageManager.checkAgentContactDetails;
						const main = page.getByRole('main');

						const selectedContact = contacts[rowNumber - 1];

						const remainingContacts = contacts.filter((_, index) => index !== rowNumber - 1);

						await test.step(`Select Remove for the ${position} agent contact`, async () => {
							await list.checkDetails.actions.clickAction('remove', rowNumber);

							await verifyRemoveContactPage(page, selectedContact);
						});

						await test.step('Cancel removal and verify both contacts remain unchanged', async () => {
							await main
								.getByRole('link', {
									name: 'Cancel',
									exact: true
								})
								.click();

							await verifyAgentContacts(pageManager, contacts);
						});

						await test.step(`Select Remove again for the ${position} agent contact`, async () => {
							await list.checkDetails.actions.clickAction('remove', rowNumber);

							await verifyRemoveContactPage(page, selectedContact);
						});

						await test.step('Confirm removal of the selected agent contact', async () => {
							await main
								.getByRole('button', {
									name: 'Remove contact',
									exact: true
								})
								.click();
						});

						await test.step('Verify the selected contact has been removed', async () => {
							await verifyAgentContacts(pageManager, remainingContacts);

							await expect(main).not.toContainText(selectedContact.email);
						});

						await test.step('Verify the remaining contact cannot be removed', async () => {
							await expect(
								main.getByRole('link', {
									name: /Remove/i
								})
							).toHaveCount(0);
						});

						await test.step('Verify the remaining contact persists after navigation', async () => {
							await verifyAgentContactsPersist(pageManager, remainingContacts);
						});
					});
				}
			}
		);
	}
);
