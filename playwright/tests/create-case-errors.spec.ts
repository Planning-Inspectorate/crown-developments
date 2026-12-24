import {
	malformedEmails,
	malformedPhones,
	maximumContact,
	invalidCoordinates,
	invalidAreas,
	invalidDates
} from '../fixtures/create-case-validation-data.ts';
import { AddressUtility } from '../page-components/address.component.ts';
import { generateAddressFields, generateDevelopmentDescription } from '../page-utilities/generate.utility.ts';
import { getSimpleJourney } from '../page-utilities/journey-selector.utility.ts';
import { DETAIL_LIMITS } from '../page-components/check-details.component.ts';
import { applicationCreateCaseJourneys } from '../fixtures/application-journeys.ts';
import { SITE_ADDRESS } from '../page-strings/create-case.strings.ts';
import { multipleOrganisations, organisationJourney } from '../fixtures/applicant-organisation-journeys.ts';
import { CreateCaseUtility } from '../page-utilities/create-case/create-case.utility.ts';
import type { ApplicantOrganisation, ApplicantContact } from '../types/create-case-answers.type.ts';
import { expect, test } from '@playwright/test';
import { type ContactDetailsComponent } from '../page-components/contact-details.component.ts';
import { PageManager } from '../page-objects/page-manager.index.ts';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';
import { PRE_APPLICATION_REFERENCE } from '../page-strings/create-case.strings.ts';

test.use({ storageState: undefined });
test.beforeEach(async ({ page }) => {
	test.setTimeout(120_000);
	await msLogin(page);
});

async function checkAddress(address: AddressUtility, manager: PageManager) {
	for (const postcode of ['1234', '123456789', 'LI0 1FM', 'SW1A 1@A', 'SW1A 1CI']) {
		await test.step('Reject postcode ' + postcode, async () => {
			const values = await address.actions.enterAddress({ postcode }, false);
			await manager.common.actions.clickActionButton('continue');
			await address.assertions.isErrorDisplayed(
				postcode.length < 5 || postcode.length > 8 ? 'postcodeLength' : 'invalidPostcodeFormat'
			);
			await address.assertions.hasAddressValues(values);
		});
	}
	await test.step('Reject 251 characters in each address field', async () => {
		const values = await address.actions.enterAddress(generateAddressFields(251), false);
		await manager.common.actions.clickActionButton('continue');
		await address.assertions.isErrorDisplayed(['line1TooLong', 'line2TooLong', 'townTooLong', 'countyTooLong']);
		await address.assertions.hasAddressValues(values);
	});
}

async function checkContacts(
	manager: PageManager,
	contact: ContactDetailsComponent,
	kind: 'primary' | 'secondary' | 'agent' | 'applicant'
) {
	const submit = () => manager.common.actions.clickActionButton('continue');
	if (kind === 'agent' || kind === 'applicant') {
		await submit();
		await contact.assertions.isErrorDisplayed(['firstNameRequired', 'lastNameRequired', 'emailRequired']);
	}
	if (kind === 'agent' || kind === 'applicant') {
		for (const [field, error] of [
			['firstName', 'firstNameRequired'],
			['lastName', 'lastNameRequired'],
			['email', 'emailRequired']
		] as const) {
			await test.step('Reject whitespace-only ' + field, async () => {
				await contact.actions.enterContactDetails({
					firstName: 'Alex',
					lastName: 'Taylor',
					email: 'alex@example.com',
					[field]: '   '
				});
				await submit();
				await contact.assertions.isErrorDisplayed(error);
			});
		}
	}
	await test.step('Reject numbers in contact names', async () => {
		const input = await contact.actions.enterContactDetails({
			firstName: 'Alex1',
			lastName: 'Taylor2',
			email: 'alex@example.com'
		});
		await submit();
		await contact.assertions.isErrorDisplayed(['firstNameInvalidCharacters', 'lastNameInvalidCharacters']);
		await contact.assertions.hasContactDetailsValues(input);
	});
	await test.step('Reject invalid names, email and phone', async () => {
		await contact.actions.enterContactDetails({
			firstName: 'Test@',
			lastName: 'Test#',
			email: 'test@example',
			telephoneNumber: 'invalid'
		});
		await submit();
		await contact.assertions.isErrorDisplayed([
			'firstNameInvalidCharacters',
			'lastNameInvalidCharacters',
			'emailInvalid',
			'telephoneNumberInvalid'
		]);
	});
	await test.step('Reject overlong contact details', async () => {
		// 251 characters, with each domain label under 64 characters.
		const email = 'a'.repeat(62) + '@' + ('b'.repeat(60) + '.').repeat(3) + 'co.uk';
		await contact.actions.enterContactDetails({
			firstName: 'A'.repeat(251),
			lastName: 'B'.repeat(251),
			email,
			telephoneNumber: '1'.repeat(16)
		});
		await submit();
		await contact.assertions.isErrorDisplayed([
			'firstNameTooLong',
			'lastNameTooLong',
			'emailTooLong',
			'telephoneNumberTooLong'
		]);
	});
	for (const email of [...malformedEmails, 'alex..taylor@example.com', 'alex@-example.com']) {
		await test.step('Reject email ' + email, async () => {
			const inputs = await contact.actions.enterContactDetails({ ...maximumContact, email });
			await submit();
			await contact.assertions.isErrorDisplayed(['emailInvalid']);
			await contact.assertions.hasContactDetailsValues(inputs);
		});
	}
	for (const telephoneNumber of [...malformedPhones, '+', '07123 456789']) {
		await test.step('Reject telephone ' + telephoneNumber, async () => {
			const inputs = await contact.actions.enterContactDetails({ ...maximumContact, telephoneNumber });
			await submit();
			await contact.assertions.isErrorDisplayed(['telephoneNumberInvalid']);
			await contact.assertions.hasContactDetailsValues(inputs);
		});
	}
	const values = await contact.actions.enterContactDetails(
		kind === 'primary'
			? maximumContact
			: kind === 'secondary'
				? {}
				: {
						firstName: 'Joël',
						lastName: 'O’Connor-Jones',
						email: 'alex.taylor.' + kind + '1@example.com',
						telephoneNumber: kind === 'agent' ? '+447700900123' : ''
					}
	);
	await contact.assertions.hasContactDetailsValues(values);
	await submit();
	return values;
}

for (const route of ['council', 'pins', 'no', 'preApplication'] as const) {
	const variant = route === 'preApplication' ? 'preApplication' : 'application';
	const tag = variant === 'application' ? '@application' : '@pre-application';
	const titles = {
		council: 'Application > Council advice > validate through individual applicant contact details',
		pins: 'Application > PINS advice > validate reference selection',
		no: 'Application > No advice > skip the reference and validate classification',
		preApplication: 'Pre-application > validate through individual applicant contact details'
	};
	test(
		'S62A > Create case validation > ' + titles[route],
		{ tag: ['@regression', '@full-regression', '@validation', tag, ...(route === 'pins' ? ['@pins-advice'] : [])] },
		async ({ page }) => {
			const pageManager = new PageManager(page);
			const submit = () => pageManager.common.actions.clickActionButton('continue');
			await pageManager.cases.assertions.isPageDisplayed();
			await pageManager.header.actions.clickHeaderLink('createNewCase');
			await test.step('Application stage required error', async () => {
				await pageManager.preApplicationOrApplication.assertions.isPageDisplayed({
					pageValidation: 'basicValidation'
				});
				await submit();
				await pageManager.preApplicationOrApplication.assertions.isErrorDisplayed();
				await pageManager.preApplicationOrApplication.actions.selectApplicationStage(variant);
				await pageManager.preApplicationOrApplication.assertions.hasSelectedRadioButton(variant);
				await submit();
			});

			if (route !== 'preApplication') {
				const advice = route;
				await test.step('Advice requested required error', async () => {
					await pageManager.adviceRequested.assertions.isPageDisplayed();
					await submit();
					await pageManager.adviceRequested.assertions.isErrorDisplayed();
					await pageManager.adviceRequested.actions.selectAdviceRequested(advice);
					await pageManager.adviceRequested.assertions.hasSelectedRadioButton(advice);
					await submit();
				});

				if (advice === 'pins') {
					const ref = pageManager.preApplicationReference;
					await ref.assertions.isPageDisplayed({ variant: 'pins' });
					const available = await ref.hasEligiblePinsReferences();
					await submit();
					if (!available) {
						await ref.assertions.isErrorDisplayed('pins', PRE_APPLICATION_REFERENCE.noOptions);
						return;
					}
					await ref.assertions.isErrorDisplayed('pins');
					const selected = await ref.preApplicationReferenceListbox.actions.selectDropListOption('autoRandom', {
						searchText: 's'
					});
					await ref.assertions.hasReferenceValue(selected, { variant: 'pins' });
					await submit();
				}
				if (advice === 'council') {
					const ref = pageManager.preApplicationReference;
					await ref.assertions.isPageDisplayed({ variant: 'council' });
					await submit();
					await ref.assertions.isErrorDisplayed('council');
					await ref.actions.enterReference('   ');
					await submit();
					await ref.assertions.isErrorDisplayed('council');
					await ref.actions.enterReference('X'.repeat(31));
					await submit();
					await ref.assertions.isErrorDisplayed('council', PRE_APPLICATION_REFERENCE.tooLong);
					await ref.actions.enterReference('X'.repeat(30));
					await submit();
				}
				await test.step('Application classification required error', async () => {
					await pageManager.applicationClassification.assertions.isPageDisplayed({
						pageValidation: 'basicValidation'
					});
					await submit();
					await pageManager.applicationClassification.assertions.isErrorDisplayed();
					await pageManager.applicationClassification.actions.selectApplicationClassification('nonMajor');
					await pageManager.applicationClassification.assertions.hasSelectedRadioButton('nonMajor');
					await submit();
				});

				// The remaining application pages are shared across advice choices.
				if (advice !== 'council') {
					await pageManager.applicationType.assertions.isPageDisplayed({ variant });
					return;
				}
			}
			let primaryPlanningAuthority = '';
			await test.step('Application type required error', async () => {
				await pageManager.applicationType.assertions.isPageDisplayed({
					variant,
					pageValidation: 'basicValidation'
				});
				await submit();
				await pageManager.applicationType.assertions.isErrorDisplayed();
				await pageManager.applicationType.actions.selectApplicationType('planningPermission');
				await pageManager.applicationType.assertions.hasSelectedRadioButton('planningPermission');
				await submit();
			});

			await test.step('Primary planning authority required error', async () => {
				await pageManager.whichPlanningAuthority.assertions.isPageDisplayed({
					variant,
					whichPlanningAuthorityType: 'primary',
					pageValidation: 'basicValidation'
				});
				await submit();
				await pageManager.whichPlanningAuthority.assertions.isErrorDisplayed({
					whichPlanningAuthorityType: 'primary'
				});

				primaryPlanningAuthority =
					await pageManager.whichPlanningAuthority.WhichPlanningAuthorityListbox.actions.selectDropListOption(
						'autoRandom'
					);

				await pageManager.whichPlanningAuthority.assertions.hasPlanningAuthorityValue(primaryPlanningAuthority);
				await submit();
			});

			await test.step('Primary LPA contact details validation', async () => {
				await pageManager.lpaContactDetail.assertions.isPageDisplayed({
					localPlanningAuthorityContactDetailsType: 'primary',
					pageValidation: 'basicValidation'
				});
				await checkContacts(pageManager, pageManager.lpaContactDetail.contactDetails, 'primary');
			});

			await test.step('Secondary planning authority question required error', async () => {
				await pageManager.secondaryPlanningAuthority.assertions.isPageDisplayed({
					variant,
					pageValidation: 'basicValidation'
				});
				await submit();
				await pageManager.secondaryPlanningAuthority.assertions.isErrorDisplayed();
				await pageManager.secondaryPlanningAuthority.actions.selectSecondaryLPAOption('yes');
				await pageManager.secondaryPlanningAuthority.assertions.hasSelectedRadioButton('yes');
				await submit();
			});

			await test.step('Secondary planning authority required error', async () => {
				await pageManager.whichPlanningAuthority.assertions.isPageDisplayed({
					variant,
					whichPlanningAuthorityType: 'secondary',
					pageValidation: 'basicValidation'
				});
				await submit();
				await pageManager.whichPlanningAuthority.assertions.isErrorDisplayed({
					whichPlanningAuthorityType: 'secondary'
				});

				const listbox = pageManager.whichPlanningAuthority.secondaryLocalPlanningAuthorityListbox;
				await listbox.actions.selectDropListOption('specific', primaryPlanningAuthority);
				await submit();
				await pageManager.common.assertions.verifyErrorSummary(
					'Secondary local planning authority cannot be the same as the local planning authority',
					{ href: '#secondaryLpaId', inlineId: 'secondaryLpaId-error' }
				);
				const secondaryPlanningAuthority = await listbox.actions.selectDropListOption('autoRandom', {
					excludedOptions: [primaryPlanningAuthority]
				});
				await pageManager.whichPlanningAuthority.assertions.hasPlanningAuthorityValue(secondaryPlanningAuthority, {
					whichPlanningAuthorityType: 'secondary'
				});
				expect(secondaryPlanningAuthority).not.toBe(primaryPlanningAuthority);
				await submit();
				await test.step('Reject changing the primary LPA to the saved secondary LPA', async () => {
					const back = () => pageManager.common.actions.clickActionButton('back');
					const authority = pageManager.whichPlanningAuthority;
					await back(); // Secondary LPA
					await back(); // Has secondary LPA
					await back(); // Primary contact
					await back(); // Primary LPA
					await authority.assertions.isPageDisplayed({
						variant,
						whichPlanningAuthorityType: 'primary',
						pageValidation: 'basicValidation'
					});
					const primary = authority.WhichPlanningAuthorityListbox;
					await primary.actions.selectDropListOption('specific', secondaryPlanningAuthority);
					await submit();
					await pageManager.common.assertions.verifyErrorSummary(
						'Local planning authority cannot be the same as the secondary local planning authority',
						{ href: '#lpaId', inlineId: 'lpaId-error' }
					);
					await primary.actions.selectDropListOption('specific', primaryPlanningAuthority);
					await submit();
					await pageManager.lpaContactDetail.assertions.isPageDisplayed({
						localPlanningAuthorityContactDetailsType: 'primary',
						pageValidation: 'basicValidation'
					});
					await submit();
					await pageManager.secondaryPlanningAuthority.assertions.hasSelectedRadioButton('yes');
					await submit();
					await authority.assertions.hasPlanningAuthorityValue(secondaryPlanningAuthority, {
						whichPlanningAuthorityType: 'secondary'
					});
					await submit();
				});
			});

			await test.step('Secondary LPA contact details validation', async () => {
				await pageManager.lpaContactDetail.assertions.isPageDisplayed({
					localPlanningAuthorityContactDetailsType: 'secondary',
					pageValidation: 'basicValidation'
				});
				await checkContacts(pageManager, pageManager.lpaContactDetail.secondaryContactDetails, 'secondary');
			});

			await test.step('Applicant using an agent required error', async () => {
				await pageManager.applicantUsingAgent.assertions.isPageDisplayed({
					pageValidation: 'basicValidation'
				});
				await submit();
				await pageManager.applicantUsingAgent.assertions.isErrorDisplayed();
				await pageManager.applicantUsingAgent.actions.selectApplicantUsingAgent('yes');
				await pageManager.applicantUsingAgent.assertions.hasSelectedRadioButton('yes');
				await submit();
			});

			await test.step('Agent organisation name validation', async () => {
				const organisationNameTooLong = 'A'.repeat(251);
				const organisationNameInvalidCharacters = 'Example@Agency';
				await pageManager.agentOrganisationName.assertions.isPageDisplayed({
					pageValidation: 'basicValidation'
				});
				await submit();
				await pageManager.agentOrganisationName.assertions.isErrorDisplayed('required');
				await pageManager.agentOrganisationName.actions.enterAgentOrganisationName('   ');
				await submit();
				await pageManager.agentOrganisationName.assertions.isErrorDisplayed('required');
				await pageManager.agentOrganisationName.actions.enterAgentOrganisationName(organisationNameTooLong);
				await submit();
				await pageManager.agentOrganisationName.assertions.isErrorDisplayed('tooLong');
				await pageManager.agentOrganisationName.actions.enterAgentOrganisationName(organisationNameInvalidCharacters);
				await submit();
				await pageManager.agentOrganisationName.assertions.isErrorDisplayed('invalidCharacters');

				const validOrganisationName = await pageManager.agentOrganisationName.actions.enterAgentOrganisationName(
					"O'Connor & Smith-Jones (UK)".padEnd(250, 'a')
				);

				await pageManager.agentOrganisationName.assertions.hasAgentOrganisationNameValue(validOrganisationName);
				await submit();
			});

			await test.step('Agent address errors, optional blanks and exact field limits', async () => {
				const address = pageManager.agentOrganisationAddress.address;
				await pageManager.agentOrganisationAddress.assertions.isPageDisplayed();
				await checkAddress(address, pageManager);
				await address.actions.enterAddress(
					variant === 'application' ? { ...generateAddressFields(250), postcode: 'M11AA' } : {},
					false
				);
				await submit();
			});
			await test.step('Add the first agent contact and check the saved row', async () => {
				const list = pageManager.checkAgentContactDetails;
				await list.assertions.isPageDisplayed({ state: 'withoutDetails' });
				await list.actions.clickAddDetails();
				await pageManager.addAgentContactDetails.assertions.isPageDisplayed();
				const contact = await checkContacts(pageManager, pageManager.addAgentContactDetails.contactDetails, 'agent');
				await list.assertions.isPageDisplayed({ state: 'withDetails' });
				await list.checkDetails.assertions.hasRowCount(1);
				await list.checkDetails.assertions.hasRowValues(
					[contact.firstName, contact.lastName, contact.email, contact.telephoneNumber],
					'exists',
					1
				);
				await submit();
			});
			await test.step('Applicant type is required', async () => {
				const type = pageManager.applicantType;
				await type.assertions.isPageDisplayed();
				await submit();
				await type.assertions.isErrorDisplayed();
				await type.actions.selectApplicantType('individual');
				await type.assertions.hasSelectedRadioButton('individual');
				await submit();
			});
			await test.step('Validate individual contact fields and accept a blank phone number', async () => {
				const list = pageManager.checkApplicantContactDetails;
				await list.assertions.isPageDisplayed({ optional: true, state: 'withoutDetails' });
				await list.actions.clickAddDetails();
				const form = pageManager.addApplicantContactDetails;
				await form.assertions.isPageDisplayed();
				const contact = await checkContacts(pageManager, form.contactDetails, 'applicant');
				await list.assertions.isPageDisplayed({ optional: true, state: 'withDetails' });
				await list.assertions.hasContacts([contact], true);
				await submit();
				await pageManager.common.assertions.verifyPageTitle('What is the site address?');
			});
		}
	);
}

test(
	'S62A > Create case validation > Applicant organisation name, address and contact assignment',
	{
		tag: [
			'@organisation-links',
			'@pre-application',
			'@validation',
			'@smoke',
			'@full-regression',
			'@regression',
			'@applicant-organisations'
		]
	},
	async ({ page }) => {
		const manager = new PageManager(page);
		const next = () => manager.common.actions.clickActionButton('continue');
		await new CreateCaseUtility(page).createCase(multipleOrganisations(), { stopAt: 'applicantType' });
		await manager.applicantType.actions.selectApplicantType('organisation');
		await next();
		const list = manager.checkApplicantOrganisations;
		const saved: ApplicantOrganisation[] = [];
		await list.assertions.isPageDisplayed(saved);
		for (const name of ['Oak Grove Homes', 'Elm Park Developments']) {
			await list.actions.clickAddDetails();
			const namePage = manager.applicantOrganisationName;
			await namePage.assertions.isPageDisplayed();
			if (!saved.length) {
				await next();
				await namePage.assertions.isErrorDisplayed();
				await namePage.actions.enterName('   ');
				await next();
				await namePage.assertions.isErrorDisplayed();
			}
			await namePage.actions.enterName(name);
			await next();
			const addressPage = manager.applicantOrganisationAddress;
			await addressPage.assertions.isPageDisplayed();
			if (!saved.length) {
				await checkAddress(addressPage.address, manager);
			}
			const address = await addressPage.address.actions.enterAddress(
				saved.length ? { ...generateAddressFields(250), postcode: 'SW1A 1AA' } : {},
				false
			);
			await next();
			saved.push({ name, address });
			await list.assertions.isPageDisplayed(saved);
		}
		await next();
		const people = manager.checkApplicantContactDetails;
		await people.assertions.isPageDisplayed({ state: 'withoutDetails', optional: false });
		const contacts: ApplicantContact[] = [];
		for (const org of saved) {
			await people.actions.clickAddDetails();
			const form = manager.addApplicantContactDetails;
			await form.assertions.isPageDisplayed();
			await form.assertions.hasOrganisationChoices(saved.map((o) => o.name));
			const values = await form.contactDetails.actions.enterGeneratedContactDetails(
				{},
				{ role: 'applicant', number: contacts.length + 1 }
			);
			if (!contacts.length) {
				await next();
				await expect(page.locator('.govuk-error-summary')).toContainText('Select an organisation for this contact');
				await form.contactDetails.assertions.hasContactDetailsValues(values);
			}
			await form.actions.selectOrganisation(org.name);
			await next();
			contacts.push({ ...values, organisationName: org.name });
			await people.assertions.hasContacts(contacts, false);
			await next();
			if (contacts.length === 1)
				await expect(page.locator('.govuk-error-summary')).toContainText('You must add a contact for ' + saved[1].name);
		}
		await manager.common.assertions.verifyPageTitle('What is the site address?');
	}
);

test.describe(
	'S62A > Required organisation contact links',
	{ tag: ['@full-regression', '@validation', '@applicant-organisations', '@organisation-links'] },
	() => {
		for (const scenario of [
			{
				name: 'Application requires a contact for the second organisation',
				mode: 'application',
				tag: ['@application', '@regression']
			},
			{
				name: 'Two contacts for the first organisation do not cover the second',
				mode: 'duplicate',
				tag: ['@pre-application', '@regression']
			},
			{
				name: 'Reassigning the only contact leaves its original organisation uncovered',
				mode: 'reassign',
				tag: ['@pre-application']
			},
			{
				name: 'Ten organisations require more than nine contacts',
				mode: 'maximum',
				tag: ['@pre-application', '@maximum-entries']
			}
		] as const) {
			test(scenario.name, { tag: [...scenario.tag] }, async ({ page }) => {
				test.setTimeout(120_000);
				const manager = new PageManager(page);
				const list = manager.checkApplicantContactDetails;
				const form = manager.addApplicantContactDetails;
				const next = () => manager.common.actions.clickActionButton('continue');
				const count = scenario.mode === 'maximum' ? DETAIL_LIMITS.applicantOrganisations : 2;
				const organisations = [{}, ...Array.from({ length: count - 1 }, () => ({}))] as const;
				const application = applicationCreateCaseJourneys.find(
					(j) =>
						j.applicantType === 'organisation' &&
						j.adviceRequested === 'no' &&
						j.applicationType === 'planningPermission' &&
						j.hasAgent === 'no' &&
						j.hasSecondaryLocalPlanningAuthority === 'no'
				);
				const journey = scenario.mode === 'application' ? application : organisationJourney(false, organisations);
				if (!journey || journey.applicantType !== 'organisation')
					throw new Error('Missing organisation fixture without an agent');
				const answers = await new CreateCaseUtility(page).createCase(
					{ ...journey, applicantOrganisations: organisations },
					{ stopAt: 'applicantContacts' }
				);
				const names = answers.applicantOrganisations?.map((o) => o.name) ?? [];
				expect(names).toHaveLength(count);
				const saved: ApplicantContact[] = [];
				const checkRows = async () => {
					await list.assertions.isPageDisplayed({ state: 'withDetails', optional: false });
					await list.assertions.hasContacts(saved, false);
				};
				const add = async (organisationName: string) => {
					await list.actions.clickAddDetails();
					await form.assertions.isPageDisplayed();
					await form.assertions.hasOrganisationChoices(names);
					const contact = await form.contactDetails.actions.enterGeneratedContactDetails(
						{},
						{ role: 'applicant', number: saved.length + 1 }
					);
					await form.actions.selectOrganisation(organisationName);
					await next();
					saved.push({ ...contact, organisationName });
					await checkRows();
				};
				const reassign = async (organisationName: string) => {
					await list.checkDetails.actions.clickAction('change', 2);
					await form.assertions.isPageDisplayed();
					await form.contactDetails.assertions.hasContactDetailsValues(saved[1]);
					await expect(page.getByRole('radio', { name: saved[1].organisationName, exact: true })).toBeChecked();
					await form.actions.selectOrganisation(organisationName);
					await next();
					saved[1] = { ...saved[1], organisationName };
					await checkRows();
				};
				const missing = names[count - 1];
				for (const name of names.slice(0, -1)) {
					await add(name);
					if (count - saved.length === 2) {
						await test.step('Identify both organisations still missing a contact', async () => {
							await next();
							await expect(page.locator('.govuk-error-summary')).toContainText(
								'You must add a contact for ' + names.slice(-2).join(', ')
							);
							await checkRows();
						});
					}
				}
				if (scenario.mode === 'duplicate') await add(names[0]);
				if (scenario.mode === 'reassign') {
					await add(missing);
					await reassign(names[0]);
				}
				await test.step('Block Continue and identify the organisation without a contact', async () => {
					await next();
					await expect(page.locator('.govuk-error-summary')).toContainText('You must add a contact for ' + missing);
					await checkRows();
				});
				await test.step('Correct the association and continue to site address', async () => {
					if (saved.length === count) await reassign(missing);
					else await add(missing);
					await next();
					await manager.common.assertions.verifyPageTitle(SITE_ADDRESS.title);
				});
			});
		}
	}
);

test(
	'S62A > Site details > Correct invalid entries and leave optional questions blank',
	{ tag: ['@site-details', '@validation', '@pre-application', '@regression', '@full-regression'] },
	async ({ page }) => {
		const manager = new PageManager(page);
		const site = manager.siteDetails;
		const next = () => manager.common.actions.clickActionButton('continue');
		const reject = async (...messages: string[]) => {
			const url = page.url();
			await next();
			await expect(page).toHaveURL(url);
			for (const message of messages) {
				await expect(page.locator('.govuk-error-summary__list a').filter({ hasText: message }).first()).toHaveText(
					message
				);
				await expect(page.locator('main .govuk-error-message').filter({ hasText: message }).first()).toBeVisible();
			}
		};
		await new CreateCaseUtility(page).createCase(getSimpleJourney('preApplication'), { stopAt: 'siteAddress' });
		const siteAddress = new AddressUtility(page, {
			errorHrefIds: {
				line1: 'siteAddress_addressLine1',
				line2: 'siteAddress_addressLine2',
				town: 'siteAddress_townCity',
				county: 'siteAddress_county',
				postcode: 'siteAddress_postcode'
			}
		});
		await checkAddress(siteAddress, manager);
		await siteAddress.actions.enterAddress({}, false);
		await next();
		await site.assertions.isPageDisplayed('coordinates');
		for (const [easting, northing] of invalidCoordinates) {
			await test.step('Reject coordinates ' + [easting, northing].join(' / '), async () => {
				const coordinates = { easting, northing };
				await manager.coordinates.actions.enterCoordinates(coordinates);
				const messages = [];
				for (const [label, value] of [
					['Easting', easting],
					['Northing', northing]
				]) {
					if (value.length !== 6) messages.push('The ' + label + ' grid reference must contain 6 digits');
					else if (/\D/.test(value)) messages.push('The ' + label + ' grid reference must be a number');
				}
				expect(messages.length).toBeGreaterThan(0);
				await reject(...messages);
				await manager.coordinates.assertions.hasCoordinateValues(coordinates);
			});
		}
		await manager.coordinates.actions.enterCoordinates({ easting: '', northing: '' });
		await next();
		await site.assertions.isPageDisplayed('area');
		await site.actions.enterArea('1', '2');
		await reject('Enter the site area in either hectares or square metres, not both');
		for (const unit of ['hectares', 'square metres']) {
			for (const [value, message] of invalidAreas) {
				await test.step('Reject ' + value + ' in ' + unit, async () => {
					await site.actions.enterArea(unit === 'hectares' ? value : '', unit === 'square metres' ? value : '');
					await reject('Site area in ' + unit + ' must ' + message);
					await site.assertions.hasArea({ unit: unit === 'hectares' ? 'hectares' : 'squareMetres', value });
				});
			}
		}
		await site.actions.enterArea();
		await next();
		await site.assertions.isPageDisplayed('description');
		await reject('Enter a description of the development');
		await site.actions.enterDescription('   ');
		await reject('Enter a description of the development');
		await site.actions.enterDescription(generateDevelopmentDescription(1001));
		await reject('Description of the development must be 1000 characters or less');
		const description = generateDevelopmentDescription(1000);
		await site.actions.enterDescription(description);
		await next();
		await site.assertions.isPageDisplayed('notification');
		for (const field of ['notification', 'expectedSubmission'] as const) {
			const control = site[field];
			const label = field === 'notification' ? 'Notification of intent date' : 'Expected submission date';
			if (field === 'expectedSubmission') {
				await site.assertions.isPageDisplayed('preApplication');
				await reject('Enter expected submission date');
			}
			for (const [day, month, year, error] of invalidDates) {
				await test.step(label + ' rejects ' + [day, month, year].join('/'), async () => {
					const date = { day, month, year };
					await control.actions.enterDate(date);
					await control.assertions.hasDateValue(date);
					await reject(label + ' ' + error);
					await control.assertions.hasDateValue(date);
				});
			}
			const corrected =
				field === 'notification' ? { day: '', month: '', year: '' } : { day: '29', month: '02', year: '2028' };
			await control.actions.enterDate(corrected);
			await next();
		}
		await manager.checkAnswers.assertions.isPageDisplayed({ expectedUrlContains: '/check-your-answers' });
		await manager.checkAnswers.assertions.hasRowValues('Development description', description);
		for (const key of ['Site address', 'Site coordinates', 'Site area', 'Date notification submitted'])
			await manager.checkAnswers.assertions.hasRowAction(key, 'Answer');
	}
);
