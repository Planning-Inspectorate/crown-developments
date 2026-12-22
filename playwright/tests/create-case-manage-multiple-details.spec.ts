import { expect, test } from '@playwright/test';

import { preApplicationCreateCaseJourneys } from '../fixtures/pre-application-journeys.ts';
import { PageManager } from '../page-objects/page-manager.index.ts';
import { CreateCaseUtility } from '../page-utilities/create-case.utility.ts';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';

import type { Page } from '@playwright/test';
import type { ContactDetails } from '../types/component-types/contact-details.type.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';

import { APPLICANT_TYPE, SITE_ADDRESS } from '../page-strings/create-case.strings.ts';

async function setupContacts(page: Page, kind: 'agent' | 'applicant', hasAgent: boolean) {
	const manager = new PageManager(page);
	const fixture = preApplicationCreateCaseJourneys.find(
		(j) =>
			j.applicationType === 'planningPermission' &&
			j.hasSecondaryLocalPlanningAuthority === 'no' &&
			j.hasAgent === (hasAgent ? 'yes' : 'no') &&
			!('applicantContacts' in j)
	);
	if (!fixture) throw new Error('Missing pre-application planning permission fixture');
	const pair = [{ email: kind + '.one@example.com' }, { email: kind + '.two@example.com' }] as const;
	const agent = kind === 'agent';
	const journey: CreateCaseJourney = agent
		? { ...fixture, agentContacts: pair }
		: { ...fixture, applicantContacts: pair };
	const answers = await new CreateCaseUtility(page).createCase(journey, {
		stopAt: agent ? 'applicantType' : undefined,
		fullValidation: false,
		validateCheckAnswers: false
	});
	const contacts = agent ? answers.agentContacts : answers.applicantContacts;
	if (contacts?.length !== 2) throw new Error('Expected two ' + kind + ' contacts');
	const list = agent ? manager.checkAgentContactDetails : manager.checkApplicantContactDetails;
	const form = agent ? manager.addAgentContactDetails : manager.addApplicantContactDetails;
	const title = agent ? APPLICANT_TYPE.title : SITE_ADDRESS.title;
	const main = page.getByRole('main');
	const verify = async (expected: readonly ContactDetails[]) => {
		if (agent) {
			await manager.checkAgentContactDetails.assertions.isPageDisplayed({ state: 'withDetails' });
			await manager.checkAgentContactDetails.assertions.hasContacts(expected);
		} else {
			await manager.checkApplicantContactDetails.assertions.isPageDisplayed({
				optional: hasAgent,
				state: expected.length ? 'withDetails' : 'withoutDetails'
			});
			await manager.checkApplicantContactDetails.assertions.hasContacts(expected, hasAgent);
		}
	};
	const returnToList = async (expected: readonly ContactDetails[]) => {
		await manager.common.assertions.verifyPageTitle(title);
		await manager.common.actions.clickActionButton('back');
		await verify(expected);
	};
	const persist = async (expected: readonly ContactDetails[]) => {
		await manager.common.actions.clickActionButton('continue');
		await returnToList(expected);
	};
	const remove = async (row: number, expected: readonly ContactDetails[]) => {
		const target = expected[row - 1];
		const subject = agent ? 'contact' : 'applicant contact';
		const open = async () => {
			await list.checkDetails.actions.clickAction('remove', row);
			await verifyRemoveContactPage(page, target, subject);
		};
		await test.step('Cancel removal and check all contacts remain', async () => {
			await open();
			await main.getByRole('link', { name: 'Cancel', exact: true }).click();
			await verify(expected);
		});
		const remaining = expected.filter((_, i) => i !== row - 1);
		await test.step('Confirm removal and verify the remaining list', async () => {
			await open();
			await main.getByRole('button', { name: 'Remove ' + subject, exact: true }).click();
			await verify(remaining);
			await expect(main).not.toContainText(target.email);
		});
		return remaining;
	};
	await returnToList(contacts);
	return { manager, contacts, list, form, verify, persist, remove };
}

/**
 * Verify that the Remove contact confirmation page displays
 * the details of the selected contact.
 */
async function verifyRemoveContactPage(page: Page, contact: ContactDetails, subject: string): Promise<void> {
	const main = page.getByRole('main');

	await expect(
		main.getByRole('heading', {
			name: 'Remove ' + subject,
			exact: true
		})
	).toBeVisible();

	await expect(main).toContainText('Are you sure you want to remove this ' + subject + '?');

	await expect(main).toContainText(`${contact.firstName} ${contact.lastName}`);

	await expect(main).toContainText(contact.email);

	await expect(
		main.getByRole('button', {
			name: 'Remove ' + subject,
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
	{ tag: ['@regression', '@manage-multiple-details', '@pre-application'] },
	() => {
		for (const scenario of [
			{ kind: 'agent', title: 'Agent contacts', hasAgent: true },
			{ kind: 'applicant', title: 'Individual applicant contacts without an agent', hasAgent: false },
			{ kind: 'applicant', title: 'Individual applicant contacts with an agent', hasAgent: true }
		] as const) {
			const { kind, title, hasAgent } = scenario;
			test.describe(title, { tag: '@' + kind + '-contacts' }, () => {
				for (const row of [1, 2]) {
					const position = row === 1 ? 'first' : 'second';
					test(`Change the ${position} ${kind} contact`, async ({ page }) => {
						const { manager, list, form, contacts, verify, persist } = await setupContacts(page, kind, hasAgent);
						const original = contacts[row - 1];
						const updated = {
							...original,
							firstName: 'Updated',
							lastName: 'Contact',
							email: `updated.${kind}.${row}@example.com`
						};
						const expected = contacts.map((c, i) => (i === row - 1 ? updated : c));
						await test.step('Check the saved details and edit only the selected contact', async () => {
							await list.checkDetails.actions.clickAction('change', row);
							await form.assertions.isPageDisplayed({ pageValidation: 'basicValidation' });
							await form.contactDetails.assertions.hasContactDetailsValues(original);
							await form.contactDetails.actions.enterContactDetails(updated);
							await form.contactDetails.assertions.hasContactDetailsValues(updated);
							await manager.common.actions.clickActionButton('continue');
							await verify(expected);
							await expect(page.getByRole('main')).not.toContainText(original.email);
						});
						await test.step('Verify both contacts after Continue and Back', () => persist(expected));
					});
					test(`Cancel and confirm removal of the ${position} ${kind} contact`, async ({ page }) => {
						const { contacts, remove, persist } = await setupContacts(page, kind, hasAgent);
						const remaining = await remove(row, contacts);
						await test.step('Verify the remaining contact and its removal rule after navigation', () =>
							persist(remaining));
					});
				}
				if (kind === 'applicant' && hasAgent) {
					test('Remove the final applicant contact and continue with an empty list', async ({ page }) => {
						const { contacts, remove, persist } = await setupContacts(page, kind, hasAgent);
						const last = await remove(2, contacts);
						await remove(1, last);
						await persist([]);
					});
				}
			});
		}
	}
);
