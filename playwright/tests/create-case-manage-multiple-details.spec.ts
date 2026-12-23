import { DETAIL_LIMITS } from '../page-components/check-details.component.ts';
import { applicationCreateCaseJourneys } from '../fixtures/application-journeys.ts';
import {
	maximumContactsJourney,
	maximumDetailsJourney,
	multipleOrganisations,
	organisationJourney
} from '../fixtures/applicant-organisation-journeys.ts';
import type { ApplicantContact } from '../types/create-case-answers.type.ts';
import { expect, test } from '@playwright/test';

import { preApplicationCreateCaseJourneys } from '../fixtures/pre-application-journeys.ts';
import { PageManager } from '../page-objects/page-manager.index.ts';
import { CreateCaseUtility } from '../page-utilities/create-case/create-case.utility.ts';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';

import type { Page } from '@playwright/test';
import type { ContactDetails } from '../types/component-types/contact-details.type.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';

import { APPLICANT_TYPE, SITE_ADDRESS } from '../page-strings/create-case.strings.ts';

async function setupContacts(page: Page, kind: 'agent' | 'applicant', hasAgent: boolean) {
	const manager = new PageManager(page);
	const fixture = preApplicationCreateCaseJourneys.find(
		(j) =>
			j.applicantType === 'individual' &&
			j.applicationType === 'planningPermission' &&
			j.hasSecondaryLocalPlanningAuthority === 'no' &&
			j.hasAgent === (hasAgent ? 'yes' : 'no') &&
			!('applicantContacts' in j)
	);
	if (!fixture || fixture.applicantType !== 'individual')
		throw new Error('Missing pre-application planning permission fixture');
	const pair = [{}, {}] as const;
	const agent = kind === 'agent';
	const journey: CreateCaseJourney = agent
		? { ...fixture, agentContacts: pair }
		: { ...fixture, applicantContacts: pair };
	const answers = await new CreateCaseUtility(page).createCase(journey, {
		stopAt: agent ? 'applicantType' : 'siteAddress',
		fullValidation: false,
		validateCheckAnswers: false
	});
	const contacts = agent ? answers.agentContacts : answers.applicantContacts;
	if (contacts?.length !== 2) throw new Error('Expected two ' + kind + ' contacts');
	contacts.forEach((contact, i) => expect(contact.email.endsWith('.' + kind + (i + 1) + '@example.com')).toBe(true));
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
	{ tag: ['@full-regression', '@regression', '@manage-multiple-details', '@pre-application'] },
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
							email: `updated.contact.${kind}${row}@example.com`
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
					test(
						`Cancel and confirm removal of the ${position} ${kind} contact`,
						{ tag: kind === 'agent' && row === 2 ? ['@smoke'] : [] },
						async ({ page }) => {
							const { contacts, remove, persist } = await setupContacts(page, kind, hasAgent);
							const remaining = await remove(row, contacts);
							await test.step('Verify the remaining contact and its removal rule after navigation', () =>
								persist(remaining));
						}
					);
				}
				if (kind === 'applicant' && hasAgent) {
					test(
						'Remove the final applicant contact and continue with an empty list',
						{ tag: '@smoke' },
						async ({ page }) => {
							const { contacts, remove, persist } = await setupContacts(page, kind, hasAgent);
							const last = await remove(2, contacts);
							await remove(1, last);
							await persist([]);
						}
					);
				}
			});
		}
	}
);

async function setupOrganisations(page: Page, optional = false) {
	const manager = new PageManager(page);
	const answers = await new CreateCaseUtility(page).createCase(multipleOrganisations(optional), {
		stopAt: 'siteAddress'
	});
	const organisations = answers.applicantOrganisations;
	const contacts = answers.applicantContacts;
	if (organisations?.length !== 2 || contacts?.length !== 3)
		throw new Error('Expected two organisations with three contacts');
	const list = manager.checkApplicantOrganisations;
	const people = manager.checkApplicantContactDetails;
	const next = () => manager.common.actions.clickActionButton('continue');
	const back = () => manager.common.actions.clickActionButton('back');
	const verifyContacts = async (expected: readonly ApplicantContact[]) => {
		await people.assertions.isPageDisplayed({ state: expected.length ? 'withDetails' : 'withoutDetails', optional });
		await people.assertions.hasContacts(expected, optional);
	};
	const persist = async (expected: readonly ApplicantContact[]) => {
		await next();
		await manager.common.assertions.verifyPageTitle(SITE_ADDRESS.title);
		await back();
		await verifyContacts(expected);
	};
	await back();
	await verifyContacts(contacts);
	return { manager, list, people, organisations, contacts, verifyContacts, back, next, persist };
}

test.describe(
	'S62A > Create case > Manage multiple details > Applicant organisations',
	{
		tag: ['@full-regression', '@regression', '@pre-application', '@manage-multiple-details', '@applicant-organisations']
	},
	() => {
		for (const row of [1, 2]) {
			test(`Change organisation ${row} and preserve its contact links`, async ({ page }) => {
				const { manager, list, organisations, contacts, back, next, verifyContacts, persist } =
					await setupOrganisations(page);
				await back();
				await list.assertions.isPageDisplayed(organisations);
				const original = organisations[row - 1];
				const name = 'Updated Homes ' + row;
				await list.checkDetails.actions.clickAction('change', row);
				const namePage = manager.applicantOrganisationName;
				await namePage.assertions.isPageDisplayed();
				await namePage.assertions.hasName(original.name);
				await namePage.actions.enterName(name);
				await next();
				const addressPage = manager.applicantOrganisationAddress;
				await addressPage.assertions.isPageDisplayed();
				await addressPage.address.assertions.hasAddressValues(original.address);
				const address = await addressPage.address.actions.enterAddress(
					{ line1: '22 Park Lane', town: 'York', postcode: 'YO1 7HH' },
					false
				);
				await next();
				await list.assertions.isPageDisplayed(organisations.map((o) => (o === original ? { name, address } : o)));
				await next();
				const expected = contacts.map((c) =>
					c.organisationName === original.name ? { ...c, organisationName: name } : c
				);
				await verifyContacts(expected);
				await persist(expected);
			});
			test(`Cancel then remove organisation ${row} and only its linked contacts`, async ({ page }) => {
				const { list, organisations, contacts, back, next, verifyContacts, persist } = await setupOrganisations(page);
				const target = organisations[row - 1];
				const open = async () => {
					await back();
					await list.assertions.isPageDisplayed(organisations);
					await list.checkDetails.actions.clickAction('remove', row);
					await list.assertions.isRemovalDisplayed(target.name);
				};
				await open();
				await list.actions.cancelRemoval();
				await list.assertions.isPageDisplayed(organisations);
				await next();
				await verifyContacts(contacts);
				await open();
				await list.actions.confirmRemoval();
				await list.assertions.isPageDisplayed(organisations.filter((o) => o !== target));
				await next();
				const expected = contacts.filter((c) => c.organisationName !== target.name);
				await verifyContacts(expected);
				await persist(expected);
			});
		}
		for (const optional of [false, true]) {
			test(
				'Reassign a contact between organisations ' + (optional ? 'with' : 'without') + ' an agent',
				async ({ page }) => {
					const { manager, contacts, organisations, people, verifyContacts, persist } = await setupOrganisations(
						page,
						optional
					);
					await people.checkDetails.actions.clickAction('change', 2);
					const form = manager.addApplicantContactDetails;
					await form.assertions.isPageDisplayed();
					await form.contactDetails.assertions.hasContactDetailsValues(contacts[1]);
					await form.assertions.hasOrganisationChoices(organisations.map((o) => o.name));
					await expect(page.getByRole('radio', { name: organisations[0].name, exact: true })).toBeChecked();
					await form.actions.selectOrganisation(organisations[1].name);
					await manager.common.actions.clickActionButton('continue');
					const expected = contacts.map((c, i) => (i === 1 ? { ...c, organisationName: organisations[1].name } : c));
					await verifyContacts(expected);
					await persist(expected);
				}
			);
			test(
				'Remove the only contact for one organisation ' + (optional ? 'with' : 'without') + ' an agent',
				async ({ page }) => {
					const { people, organisations, contacts, verifyContacts, next, persist } = await setupOrganisations(
						page,
						optional
					);
					await people.checkDetails.actions.clickAction('remove', 3);
					await verifyRemoveContactPage(page, contacts[2], 'applicant contact');
					await page.getByRole('button', { name: 'Remove applicant contact', exact: true }).click();
					const remaining = contacts.slice(0, 2);
					await verifyContacts(remaining);
					if (optional) await persist(remaining);
					else {
						await next();
						await expect(page.locator('.govuk-error-summary')).toContainText(
							'You must add a contact for ' + organisations[1].name
						);
						await verifyContacts(remaining);
					}
				}
			);
		}
		test('Skip all contacts for two organisations when an agent is present', async ({ page }) => {
			const journey = organisationJourney(true, [{ contacts: [] }, { contacts: [] }]);
			const answers = await new CreateCaseUtility(page).createCase(journey, { stopAt: 'siteAddress' });
			expect(answers.applicantContacts).toEqual([]);
			expect(answers.applicantOrganisations).toHaveLength(2);
		});
	}
);

test.describe(
	'S62A > Application > Organisation contact links',
	{ tag: ['@full-regression', '@regression', '@application', '@manage-multiple-details', '@applicant-organisations'] },
	() => {
		for (const two of [false, true]) {
			test(
				two ? 'Link contacts to two organisations' : 'Automatically link two contacts to one organisation',
				{ tag: two ? ['@smoke'] : [] },
				async ({ page }) => {
					const base = applicationCreateCaseJourneys.find(
						(j) =>
							j.applicantType === 'organisation' &&
							j.adviceRequested === 'no' &&
							j.applicationType === 'planningPermission' &&
							j.hasAgent === 'no' &&
							j.hasSecondaryLocalPlanningAuthority === 'no'
					);
					if (!base || base.applicantType !== 'organisation')
						throw new Error('Missing application organisation fixture');
					const first = { contacts: [{}, {}] };
					const second = { contacts: [{}] };
					const answers = await new CreateCaseUtility(page).createCase({
						...base,
						applicantOrganisations: two ? [first, second] : [first]
					});
					const names = answers.applicantOrganisations?.map((o) => o.name) ?? [];
					expect(names).toHaveLength(two ? 2 : 1);
					answers.applicantContacts?.forEach((c, i) =>
						expect(c.email.endsWith('.applicant' + (i + 1) + '@example.com')).toBe(true)
					);
					expect(answers.applicantContacts?.map((c) => c.organisationName)).toEqual(
						two ? [names[0], names[0], names[1]] : [names[0], names[0]]
					);
				}
			);
		}
	}
);

// Keep boundary journeys outside the regression-tagged groups above.
test.describe(
	'S62A > Create case > Maximum entries',
	{ tag: ['@full-regression', '@manage-multiple-details', '@maximum-entries', '@pre-application'] },
	() => {
		for (const kind of ['agent', 'applicant'] as const) {
			test('Maximum of 10 ' + kind + ' contacts', { tag: '@' + kind + '-contacts' }, async ({ page }) => {
				test.setTimeout(240_000);
				const agent = kind === 'agent';
				const limit = agent ? DETAIL_LIMITS.agentContacts : DETAIL_LIMITS.applicantContacts;
				const manager = new PageManager(page);
				const list = agent ? manager.checkAgentContactDetails : manager.checkApplicantContactDetails;
				const form = agent ? manager.addAgentContactDetails : manager.addApplicantContactDetails;
				const next = () => manager.common.actions.clickActionButton('continue');
				const back = () => manager.common.actions.clickActionButton('back');
				const answers = await new CreateCaseUtility(page).createCase(maximumContactsJourney(kind), {
					stopAt: agent ? 'applicantType' : 'siteAddress'
				});
				const contacts = agent ? answers.agentContacts : answers.applicantContacts;
				if (contacts?.length !== limit) throw new Error('Expected ' + limit + ' saved contacts');
				const verify = async (expected: ContactDetails[]) => {
					if (agent) {
						await manager.checkAgentContactDetails.assertions.isPageDisplayed({ state: 'withDetails' });
						await manager.checkAgentContactDetails.assertions.hasContacts(expected);
					} else {
						await manager.checkApplicantContactDetails.assertions.isPageDisplayed({
							state: 'withDetails',
							optional: false
						});
						await manager.checkApplicantContactDetails.assertions.hasContacts(expected, false);
					}
				};
				await back();
				await verify(contacts);
				const remaining = contacts.slice(0, -1);
				await test.step('Remove the last row and check Add details returns', async () => {
					await list.checkDetails.actions.clickAction('remove', limit);
					const subject = agent ? 'contact' : 'applicant contact';
					await verifyRemoveContactPage(page, contacts[limit - 1], subject);
					await page.getByRole('button', { name: 'Remove ' + subject, exact: true }).click();
					await verify(remaining);
				});
				await test.step('Add a replacement and check Add details disappears again', async () => {
					await list.actions.clickAddDetails();
					await form.assertions.isPageDisplayed();
					const replacement = await form.contactDetails.actions.enterGeneratedContactDetails(
						{ firstName: 'Replacement', lastName: 'Tester' },
						{ role: kind, number: limit }
					);
					await next();
					const restored = [...remaining, replacement];
					await verify(restored);
					await next();
					await manager.common.assertions.verifyPageTitle(agent ? APPLICANT_TYPE.title : SITE_ADDRESS.title);
					await back();
					await verify(restored);
				});
			});
		}
		test(
			'10 agent contacts, 10 applicant organisations and 10 linked contacts',
			{ tag: '@applicant-organisations' },
			async ({ page }) => {
				test.setTimeout(300_000);
				const manager = new PageManager(page);
				const list = manager.checkApplicantOrganisations;
				const people = manager.checkApplicantContactDetails;
				const back = () => manager.common.actions.clickActionButton('back');
				const next = () => manager.common.actions.clickActionButton('continue');
				const answers = await new CreateCaseUtility(page).createCase(maximumDetailsJourney(), {
					stopAt: 'siteAddress'
				});
				expect(answers.agentContacts).toHaveLength(DETAIL_LIMITS.agentContacts);
				const organisations = answers.applicantOrganisations;
				const contacts = answers.applicantContacts;
				const limit = DETAIL_LIMITS.applicantOrganisations;
				if (organisations?.length !== limit || contacts?.length !== limit)
					throw new Error('Expected one contact per organisation');
				expect(contacts.map((c) => c.organisationName)).toEqual(organisations.map((o) => o.name));
				await back();
				await people.assertions.hasContacts(contacts, true);
				await back();
				await list.assertions.isPageDisplayed(organisations);
				await list.checkDetails.actions.clickAction('remove', limit);
				await list.assertions.isRemovalDisplayed(organisations[limit - 1].name);
				await list.actions.confirmRemoval();
				const remaining = organisations.slice(0, -1);
				await list.assertions.isPageDisplayed(remaining);
				await list.actions.clickAddDetails();
				const name = 'Replacement Homes';
				await manager.applicantOrganisationName.assertions.isPageDisplayed();
				await manager.applicantOrganisationName.actions.enterName(name);
				await next();
				await manager.applicantOrganisationAddress.assertions.isPageDisplayed();
				const address = await manager.applicantOrganisationAddress.address.actions.enterAddress();
				await next();
				const restored = [...remaining, { name, address }];
				await list.assertions.isPageDisplayed(restored);
				await next();
				await people.assertions.isPageDisplayed({ optional: true, state: 'withDetails' });
				await people.assertions.hasContacts(contacts.slice(0, -1), true);
				await people.actions.clickAddDetails();
				const form = manager.addApplicantContactDetails;
				await form.assertions.isPageDisplayed();
				await form.assertions.hasOrganisationChoices(restored.map((o) => o.name));
				const replacement = await form.contactDetails.actions.enterGeneratedContactDetails(
					{ firstName: 'Replacement', lastName: 'Tester' },
					{ role: 'applicant', number: limit }
				);
				await form.actions.selectOrganisation(name);
				await next();
				await people.assertions.isPageDisplayed({ optional: true, state: 'withDetails' });
				await people.assertions.hasContacts(
					[...contacts.slice(0, -1), { ...replacement, organisationName: name }],
					true
				);
				await next();
				await manager.common.assertions.verifyPageTitle(SITE_ADDRESS.title);
				await back();
				await people.assertions.isPageDisplayed({ optional: true, state: 'withDetails' });
				await people.assertions.hasContacts(
					[...contacts.slice(0, -1), { ...replacement, organisationName: name }],
					true
				);
				await back();
				await list.assertions.isPageDisplayed(restored);
			}
		);
	}
);

test(
	'S62A > Same person represents two organisations using separate contact entries',
	{
		tag: [
			'@regression',
			'@full-regression',
			'@pre-application',
			'@manage-multiple-details',
			'@applicant-organisations',
			'@organisation-links'
		]
	},
	async ({ page }) => {
		const person = {
			firstName: 'Alex',
			lastName: 'Tester',
			email: 'alex.tester.applicant1@example.com',
			telephoneNumber: '07700900123'
		};
		const journey = organisationJourney(false, [{ contacts: [person] }, { contacts: [person] }]);
		const answers = await new CreateCaseUtility(page).createCase(journey, { stopAt: 'siteAddress' });
		const names = answers.applicantOrganisations?.map((o) => o.name) ?? [];
		expect(new Set(names).size).toBe(2);
		const expected = names.map((organisationName) => ({ ...person, organisationName }));
		expect(answers.applicantContacts).toEqual(expected);
		const manager = new PageManager(page);
		await manager.common.actions.clickActionButton('back');
		const list = manager.checkApplicantContactDetails;
		await list.assertions.isPageDisplayed({ state: 'withDetails', optional: false });
		await list.assertions.hasContacts(expected, false);
	}
);
