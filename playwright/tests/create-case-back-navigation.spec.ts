import { generateSiteDate } from '../page-utilities/generate.utility.ts';
import { getSimpleJourney } from '../page-utilities/journey-selector.utility.ts';
import { multipleOrganisations } from '../fixtures/applicant-organisation-journeys.ts';
import { expect, test } from '@playwright/test';
import { applicationCreateCaseJourneys } from '../fixtures/application-journeys.ts';
import { preApplicationCreateCaseJourneys } from '../fixtures/pre-application-journeys.ts';
import { PageManager } from '../page-objects/page-manager.index.ts';
import { CreateCaseUtility } from '../page-utilities/create-case/create-case.utility.ts';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';

const basic = { pageValidation: 'basicValidation' } as const;
const fixtures: readonly CreateCaseJourney[] = [...applicationCreateCaseJourneys, ...preApplicationCreateCaseJourneys];

const routes = [
	{ variant: 'application', adviceRequested: 'council', secondary: 'yes', agent: 'yes' },
	{ variant: 'application', adviceRequested: 'pins', secondary: 'no', agent: 'yes' },
	{ variant: 'application', adviceRequested: 'no', secondary: 'yes', agent: 'no' },
	{ variant: 'preApplication', adviceRequested: undefined, secondary: 'yes', agent: 'yes' },
	{ variant: 'preApplication', adviceRequested: undefined, secondary: 'no', agent: 'no' }
] as const;

function findJourney(route: (typeof routes)[number]): CreateCaseJourney {
	const match = fixtures.find(
		(j) =>
			j.applicantType === 'individual' &&
			j.variant === route.variant &&
			j.adviceRequested === route.adviceRequested &&
			j.applicationType === 'planningPermission' &&
			(j.variant === 'preApplication' || j.applicationClassification === 'nonMajor') &&
			j.hasSecondaryLocalPlanningAuthority === route.secondary &&
			j.hasAgent === route.agent
	);
	if (!match) throw new Error('Missing back-navigation fixture ' + JSON.stringify(route));
	return match;
}

test.use({ storageState: undefined });
test.beforeEach(async ({ page }) => {
	test.setTimeout(120_000);
	await new PageManager(page).common.actions.clearBrowserState();
	await msLogin(page);
});

test.describe(
	'S62A > Create case back navigation',
	{ tag: ['@regression', '@full-regression', '@back-navigation'] },
	() => {
		for (const route of routes) {
			const journey = findJourney(route);
			const { variant } = journey;
			test(
				journey.name,
				{
					tag: [
						variant === 'application' ? '@application' : '@pre-application',
						...(journey.adviceRequested === 'council' ? ['@smoke'] : []),
						...(journey.adviceRequested === 'pins' ? ['@pins-advice'] : [])
					]
				},
				async ({ page }) => {
					const manager = new PageManager(page);
					const back = () => manager.common.actions.clickActionButton('back');
					const next = () => manager.common.actions.clickActionButton('continue');
					const answers = await new CreateCaseUtility(page).createCase(journey, {
						stopAt: 'siteAddress',
						fullValidation: false,
						validateCheckAnswers: false
					});
					await test.step('Return from the site address and reopen the individual contact', async () => {
						const contact = answers.applicantContacts?.[0];
						if (!contact) throw new Error('Missing individual applicant contact');
						const optional = journey.hasAgent === 'yes';
						const list = manager.checkApplicantContactDetails;
						if (journey.adviceRequested === 'council') await manager.common.actions.goBack();
						else await back();
						await list.assertions.isPageDisplayed({ state: 'withDetails', optional });
						await list.assertions.hasContacts([contact], optional);
						await list.checkDetails.actions.clickAction('change', 1);
						const form = manager.addApplicantContactDetails;
						await form.assertions.isPageDisplayed(basic);
						await form.contactDetails.assertions.hasContactDetailsValues(contact);
						await form.contactDetails.actions.enterFirstName('Unsaved');
						await back();
						await list.assertions.isPageDisplayed({ state: 'withDetails', optional });
						await list.assertions.hasContacts([contact], optional);
						await back();
						await manager.applicantType.assertions.isPageDisplayed(basic);
						await manager.applicantType.assertions.hasSelectedRadioButton('individual');
						await back();
					});
					if (journey.hasAgent === 'yes') {
						const list = manager.checkAgentContactDetails;
						const contacts = answers.agentContacts;
						if (!contacts?.length) throw new Error('Agent contacts were not captured');
						const verifyContacts = async () => {
							await list.assertions.isPageDisplayed({ state: 'withDetails' });
							await list.assertions.hasContacts(contacts);
						};
						await verifyContacts();
						for (const [index, contact] of contacts.entries()) {
							await test.step(`Reopen agent contact ${index + 1} using Change and return without saving`, async () => {
								await list.checkDetails.actions.clickAction('change', index + 1);
								await manager.addAgentContactDetails.assertions.isPageDisplayed(basic);
								await manager.addAgentContactDetails.contactDetails.assertions.hasContactDetailsValues(contact);
								await back();
								await verifyContacts();
							});
						}
						await test.step('Leave Add details without saving another row', async () => {
							await list.actions.clickAddDetails();
							await manager.addAgentContactDetails.assertions.isPageDisplayed(basic);
							await manager.addAgentContactDetails.contactDetails.actions.enterFirstName('Unsaved');
							await back();
							await verifyContacts();
						});
						await test.step('Return to the saved agent address and organisation name', async () => {
							if (!answers.agentOrganisationAddress || !answers.agentOrganisationName)
								throw new Error('Agent organisation was not captured');
							await back();
							await manager.agentOrganisationAddress.assertions.isPageDisplayed(basic);
							await manager.agentOrganisationAddress.address.assertions.hasAddressValues(
								answers.agentOrganisationAddress
							);
							await back();
							await manager.agentOrganisationName.assertions.isPageDisplayed(basic);
							await manager.agentOrganisationName.assertions.hasAgentOrganisationNameValue(
								answers.agentOrganisationName
							);
							await back();
						});
					}
					await test.step('Check the agent choice, skipping agent details for No', async () => {
						await manager.applicantUsingAgent.assertions.isPageDisplayed(basic);
						await manager.applicantUsingAgent.assertions.hasSelectedRadioButton(journey.hasAgent);
					});

					// On the short route, exercise Back before the first contact has been saved.
					if (variant === 'preApplication' && journey.hasAgent === 'no') {
						await test.step('Leave an unsaved first contact and return through the empty list', async () => {
							const agent = manager.applicantUsingAgent;
							await agent.actions.selectApplicantUsingAgent('yes');
							await next();
							await manager.agentOrganisationName.assertions.isPageDisplayed(basic);
							const name = await manager.agentOrganisationName.actions.enterAgentOrganisationName('Test Agency');
							await next();
							await manager.agentOrganisationAddress.assertions.isPageDisplayed(basic);
							const address = await manager.agentOrganisationAddress.address.actions.enterAddress({}, false);
							await next();
							const list = manager.checkAgentContactDetails;
							await list.assertions.isPageDisplayed({ state: 'withoutDetails' });
							await list.actions.clickAddDetails();
							await manager.addAgentContactDetails.assertions.isPageDisplayed(basic);
							await manager.addAgentContactDetails.contactDetails.actions.enterFirstName('Unsaved');
							await back();
							await list.assertions.isPageDisplayed({ state: 'withoutDetails' });
							await back();
							await manager.agentOrganisationAddress.assertions.isPageDisplayed(basic);
							await manager.agentOrganisationAddress.address.assertions.hasAddressValues(address);
							await back();
							await manager.agentOrganisationName.assertions.isPageDisplayed(basic);
							await manager.agentOrganisationName.assertions.hasAgentOrganisationNameValue(name);
							await back();
							await agent.assertions.isPageDisplayed(basic);
							await agent.assertions.hasSelectedRadioButton('yes');
							await agent.actions.selectApplicantUsingAgent('no');
							await next();
							await manager.common.assertions.verifyPageTitle('Is the applicant an organisation or an individual?');
							await back();
							await agent.assertions.hasSelectedRadioButton('no');
						});
					}

					async function checkAuthority(type: 'primary' | 'secondary') {
						const secondary = type === 'secondary';
						const contact = secondary ? answers.secondaryLpaContactDetails : answers.lpaContactDetails;
						const authority = secondary ? answers.secondaryLocalPlanningAuthority : answers.localPlanningAuthority;
						if (!contact || !authority) throw new Error('Missing captured ' + type + ' LPA answers');
						const lpa = manager.lpaContactDetail;
						await back();
						await lpa.assertions.isPageDisplayed({ ...basic, localPlanningAuthorityContactDetailsType: type });
						const fields = secondary ? lpa.secondaryContactDetails : lpa.contactDetails;
						await fields.assertions.hasContactDetailsValues(contact);
						await back();
						await manager.whichPlanningAuthority.assertions.isPageDisplayed({
							...basic,
							variant,
							whichPlanningAuthorityType: type
						});
						await manager.whichPlanningAuthority.assertions.hasPlanningAuthorityValue(authority, {
							whichPlanningAuthorityType: type
						});
					}
					if (journey.hasSecondaryLocalPlanningAuthority === 'yes') {
						await test.step('Check secondary LPA contacts and authority', () => checkAuthority('secondary'));
					}
					await test.step('Check the secondary LPA choice, skipping details for No', async () => {
						await back();
						await manager.secondaryPlanningAuthority.assertions.isPageDisplayed({ ...basic, variant });
						await manager.secondaryPlanningAuthority.assertions.hasSelectedRadioButton(
							journey.hasSecondaryLocalPlanningAuthority
						);
					});
					await test.step('Check primary LPA contacts and authority', () => checkAuthority('primary'));
					await test.step('Return to application type', async () => {
						await back();
						await manager.applicationType.assertions.isPageDisplayed({ ...basic, variant });
						await manager.applicationType.assertions.hasSelectedRadioButton(journey.applicationType);
					});
					if (journey.variant === 'application') {
						const advice = journey.adviceRequested;
						await test.step('Return to classification', async () => {
							await back();
							await manager.applicationClassification.assertions.isPageDisplayed(basic);
							await manager.applicationClassification.assertions.hasSelectedRadioButton(
								journey.applicationClassification
							);
						});
						if (advice !== 'no') {
							await test.step('Check saved pre-application reference', async () => {
								if (!answers.preApplicationReference) throw new Error('Reference was not captured');
								await back();
								await manager.preApplicationReference.assertions.isPageDisplayed({ ...basic, variant: advice });
								await manager.preApplicationReference.assertions.hasReferenceValue(answers.preApplicationReference, {
									variant: advice
								});
							});
						}
						await test.step('Return to advice requested, skipping the reference for No', async () => {
							await back();
							await manager.adviceRequested.assertions.isPageDisplayed(basic);
							await manager.adviceRequested.assertions.hasSelectedRadioButton(advice);
						});
					}
					await test.step('Return to the first question and then All cases', async () => {
						await back();
						await manager.preApplicationOrApplication.assertions.isPageDisplayed(basic);
						await manager.preApplicationOrApplication.assertions.hasSelectedRadioButton(variant);
						await back();
						await expect(page).toHaveURL((url) => url.pathname === '/s62a/cases');
						await manager.cases.assertions.isPageDisplayed();
					});
				}
			);
		}
	}
);

for (const optional of [false, true]) {
	test(
		'S62A > Create case back navigation > Organisation and contact retention ' +
			(optional ? 'with' : 'without') +
			' an agent',
		{ tag: ['@pre-application', '@back-navigation', '@full-regression', '@regression', '@applicant-organisations'] },
		async ({ page }) => {
			const manager = new PageManager(page);
			const back = () => manager.common.actions.clickActionButton('back');
			const next = () => manager.common.actions.clickActionButton('continue');
			const answers = await new CreateCaseUtility(page).createCase(multipleOrganisations(optional), {
				stopAt: 'siteAddress'
			});
			const organisations = answers.applicantOrganisations;
			const contacts = answers.applicantContacts;
			if (!organisations || !contacts) throw new Error('Missing saved organisations or contacts');
			const people = manager.checkApplicantContactDetails;
			await back();
			await people.assertions.hasContacts(contacts, optional);
			await people.checkDetails.actions.clickAction('change', 1);
			const form = manager.addApplicantContactDetails;
			await form.assertions.isPageDisplayed();
			await form.actions.selectOrganisation(organisations[1].name);
			await back();
			await people.assertions.hasContacts(contacts, optional);
			await back();
			const list = manager.checkApplicantOrganisations;
			await list.assertions.isPageDisplayed(organisations);
			await list.checkDetails.actions.clickAction('change', 1);
			await manager.applicantOrganisationName.assertions.hasName(organisations[0].name);
			await next();
			const address = manager.applicantOrganisationAddress;
			await address.assertions.isPageDisplayed();
			await address.address.assertions.hasAddressValues(organisations[0].address);
			await address.address.actions.enterAddress({ town: 'Unsaved' }, false);
			await back();
			await manager.applicantOrganisationName.assertions.hasName(organisations[0].name);
			await back();
			await list.assertions.isPageDisplayed(organisations);
			await back();
			await manager.applicantType.assertions.hasSelectedRadioButton('organisation');
			await next();
			await list.assertions.isPageDisplayed(organisations);
			await next();
			await people.assertions.hasContacts(contacts, optional);
		}
	);
}

test(
	'S62A > Site details > Return from Check your answers through every site page',
	{ tag: ['@site-details', '@back-navigation', '@application', '@regression', '@full-regression'] },
	async ({ page }) => {
		const manager = new PageManager(page);
		const site = manager.siteDetails;
		const back = () => manager.common.actions.clickActionButton('back');
		const answers = await new CreateCaseUtility(page).createCase({
			...getSimpleJourney('application'),
			site: {
				notification: generateSiteDate('before')
			}
		});
		const saved = answers.site;
		if (!saved?.notification) throw new Error('Site details missing');
		// Check your answers has no GOV.UK Back link.
		await manager.common.actions.goBack();
		await site.assertions.isPageDisplayed('application');
		await site.expectedSubmission.assertions.hasDateValue(saved.expectedSubmission);
		await back();
		await site.assertions.isPageDisplayed('notification');
		await site.notification.assertions.hasDateValue(saved.notification);
		await back();
		await site.assertions.isPageDisplayed('description');
		await site.assertions.hasDescription(saved.description);
		await back();
		await site.assertions.isPageDisplayed('area');
		await site.assertions.hasArea(saved.area);
		await back();
		await site.assertions.isPageDisplayed('coordinates');
		await manager.coordinates.assertions.hasCoordinateValues(saved.coordinates);
		await back();
		await site.assertions.isPageDisplayed('address');
		await manager.address.assertions.hasAddressValues(saved.address);
		await back();
		await manager.checkApplicantContactDetails.assertions.isPageDisplayed({ optional: false, state: 'withDetails' });
	}
);
