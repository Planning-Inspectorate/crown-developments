import {
	completeApplicantDetails,
	prepareApplicantDetails
} from '../page-utilities/create-case/applicant-details.utility.ts';
import { completeAgentDetails } from '../page-utilities/create-case/agent-details.utility.ts';
import { test, expect } from '@playwright/test';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';
import { startAnswerEdits } from '../page-utilities/create-case/edit-answers.utility.ts';
import { getSimpleJourney } from '../page-utilities/journey-selector.utility.ts';
import { generateSiteDate } from '../page-utilities/generate.utility.ts';
import {
	ADVICE_REQUESTED,
	APPLICATION_STAGE,
	APPLICATION_CLASSIFICATION,
	PRE_APPLICATION_REFERENCE,
	APPLICANT_USING_AGENT,
	APPLICATION_TYPE,
	CHECK_ANSWERS,
	SECONDARY_LOCAL_PLANNING_AUTHORITY
} from '../page-strings/create-case.strings.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';
import { expectedSummaryRows } from '../page-utilities/create-case/check-answers.utility.ts';

const blankContact = { firstName: '', lastName: '', email: '', telephoneNumber: '' };
const blankAddress = { line1: '', line2: '', town: '', county: '', postcode: '' };
const address = { ...blankAddress, line1: '21 Test Street', town: 'London', postcode: 'SW1A 1AA' };
const blankDate = { day: '', month: '', year: '' };

test.use({ storageState: undefined });
test.beforeEach(async ({ page }) => {
	test.setTimeout(120_000);
	await msLogin(page);
});

for (const variant of ['application', 'preApplication'] as const) {
	const tag = variant === 'application' ? '@application' : '@pre-application';
	test.describe('Check your answers > ' + variant, { tag: [tag, '@check-answers', '@full-regression'] }, () => {
		test(
			'Answer blank site fields, change the area and clear the notification date',
			{ tag: ['@answer', '@change', '@clear', '@regression', ...(variant === 'preApplication' ? ['@smoke'] : [])] },
			async ({ page }) => {
				const journey: CreateCaseJourney = {
					...getSimpleJourney(variant),
					site: { address: {}, coordinates: { easting: '', northing: '' }, area: null, notification: null }
				};
				const { manager, site, open, finish } = await startAnswerEdits(page, journey);
				const details = manager.siteDetails;
				await open('address', 'Answer');
				await manager.address.assertions.hasAddressValues(blankAddress);
				site.address = await manager.address.actions.enterAddress(address, false);
				await finish('address');
				await open('coordinates', 'Answer');
				await manager.coordinates.assertions.hasCoordinateValues(site.coordinates);
				site.coordinates = { easting: '530012', northing: '180034' };
				await manager.coordinates.actions.enterCoordinates(site.coordinates);
				await finish('coordinates');
				await open('area', 'Answer');
				await details.assertions.hasArea(null);
				await details.actions.enterArea('2.5');
				site.area = { unit: 'hectares', value: '2.5' };
				await finish('area');
				await open('area', 'Change');
				await details.assertions.hasArea(site.area);
				await details.actions.enterArea('', '3200');
				site.area = { unit: 'squareMetres', value: '3200' };
				await finish('area');
				await open('notification', 'Answer');
				await details.notification.assertions.hasDateValue(blankDate);
				site.notification = generateSiteDate('before');
				await details.notification.actions.enterDate(site.notification);
				await finish('notification');
				await open('notification', 'Change');
				await details.notification.assertions.hasDateValue(site.notification);
				await details.notification.actions.enterDate(blankDate);
				site.notification = null;
				await finish('notification');
			}
		);
		test(
			'Change the description and expected submission date',
			{ tag: ['@change', '@regression', ...(variant === 'application' ? ['@smoke'] : [])] },
			async ({ page }) => {
				const { manager, site, open, finish } = await startAnswerEdits(page, getSimpleJourney(variant));
				const details = manager.siteDetails;
				await open('description', 'Change');
				await details.assertions.hasDescription(site.description);
				site.description = 'Updated proposal for a new access road.';
				await details.actions.enterDescription(site.description);
				await finish('description');
				await open('expected', 'Change');
				await details.expectedSubmission.assertions.hasDateValue(site.expectedSubmission);
				site.expectedSubmission = {
					...site.expectedSubmission,
					year: String(Number(site.expectedSubmission.year) + 4)
				};
				await details.expectedSubmission.actions.enterDate(site.expectedSubmission);
				await finish('expected');
			}
		);
		test(
			'Change secondary LPA from No to Yes and back to No',
			{ tag: ['@change', '@regression'] },
			async ({ page }) => {
				const journey = { ...getSimpleJourney(variant) };
				const { manager, answers, open, next, finish } = await startAnswerEdits(page, journey);
				const secondary = manager.secondaryPlanningAuthority;
				await open('secondary', 'Change');
				await secondary.assertions.hasSelectedRadioButton('no');
				await secondary.actions.selectSecondaryLPAOption('yes');
				await next('secondary');
				const authority = manager.whichPlanningAuthority;
				await authority.assertions.isPageDisplayed({ variant, whichPlanningAuthorityType: 'secondary' });
				answers.secondaryLocalPlanningAuthority =
					await authority.secondaryLocalPlanningAuthorityListbox.actions.selectDropListOption('autoRandom', {
						excludedOptions: [answers.localPlanningAuthority]
					});
				expect(answers.secondaryLocalPlanningAuthority).not.toBe(answers.localPlanningAuthority);
				await next('secondaryName');
				await manager.lpaContactDetail.assertions.isPageDisplayed({
					localPlanningAuthorityContactDetailsType: 'secondary'
				});
				answers.secondaryLpaContactDetails =
					await manager.lpaContactDetail.secondaryContactDetails.actions.enterGeneratedContactDetails(
						{},
						{ role: 'secondarylpa', number: 1 }
					);
				journey.hasSecondaryLocalPlanningAuthority = 'yes';
				answers.hasSecondaryLocalPlanningAuthority = SECONDARY_LOCAL_PLANNING_AUTHORITY.options.yes;
				await finish('secondaryContact');
				await open('secondary', 'Change');
				await secondary.assertions.hasSelectedRadioButton('yes');
				await secondary.actions.selectSecondaryLPAOption('no');
				journey.hasSecondaryLocalPlanningAuthority = 'no';
				answers.hasSecondaryLocalPlanningAuthority = SECONDARY_LOCAL_PLANNING_AUTHORITY.options.no;
				delete answers.secondaryLocalPlanningAuthority;
				delete answers.secondaryLpaContactDetails;
				await finish('secondary');
			}
		);
		test(
			'Open every populated Change link and return without editing',
			{ tag: ['@change', '@link-destinations'] },
			async ({ page }) => {
				const route = getSimpleJourney(variant);
				const journey: CreateCaseJourney = {
					...(route.variant === 'application' ? { ...route, adviceRequested: 'council' as const } : route),
					hasAgent: 'yes',
					hasSecondaryLocalPlanningAuthority: 'yes',
					applicantType: 'organisation',
					applicantContacts: undefined,
					applicantOrganisations: [{ name: 'Meadow Homes' }],
					agentOrganisationAddress: address,
					site: { address, notification: generateSiteDate('before') }
				};
				const { manager, answers, verify } = await startAnswerEdits(page, journey);
				for (const row of expectedSummaryRows(journey, answers)) {
					await test.step('Open ' + row.key, async () => {
						expect(row.action).toBe('Change');
						await manager.checkAnswers.actions.clickCheckYourAnswersAction(row.key, 'Change', {
							actionHrefContains: row.path
						});
						await expect(page).toHaveURL((url) => url.pathname === row.path);
						await expect(page.locator('main h1')).toBeVisible();
						await manager.common.actions.goBack();
						await expect(page).toHaveURL((url) => url.pathname === CHECK_ANSWERS.url);
					});
				}
				await verify();
			}
		);

		test(
			'Answer primary and secondary contact details and the agent address',
			{ tag: ['@answer'] },
			async ({ page }) => {
				const journey: CreateCaseJourney = {
					...getSimpleJourney(variant),
					hasSecondaryLocalPlanningAuthority: 'yes',
					lpaContactDetails: blankContact,
					secondaryLpaContactDetails: blankContact,
					hasAgent: 'yes',
					agentOrganisationAddress: blankAddress
				};
				const { manager, answers, open, finish } = await startAnswerEdits(page, journey);
				for (const id of ['primaryContact', 'secondaryContact'] as const) {
					await open(id, 'Answer');
					const primary = id === 'primaryContact';
					const fields = primary
						? manager.lpaContactDetail.contactDetails
						: manager.lpaContactDetail.secondaryContactDetails;
					await fields.assertions.hasContactDetailsValues(blankContact);
					const contact = await fields.actions.enterGeneratedContactDetails(
						{},
						{ role: primary ? 'lpa' : 'secondarylpa', number: 1 }
					);
					if (primary) answers.lpaContactDetails = contact;
					else answers.secondaryLpaContactDetails = contact;
					await finish(id);
				}
				await open('agentAddress', 'Answer');
				const fields = manager.agentOrganisationAddress.address;
				await fields.assertions.hasAddressValues(blankAddress);
				answers.agentOrganisationAddress = await fields.actions.enterAddress(address, false);
				await finish('agentAddress');
			}
		);

		test(
			'Answer applicant contacts, change the contact and remove the agent',
			{ tag: ['@answer', '@change', '@regression'] },
			async ({ page }) => {
				const route = getSimpleJourney(variant);
				if (route.applicantType !== 'individual') throw new Error('Expected individual fixture');
				const journey: CreateCaseJourney = { ...route, hasAgent: 'yes', applicantContacts: [] };
				const { manager, answers, open, finish } = await startAnswerEdits(page, journey);
				const list = manager.checkApplicantContactDetails;
				const form = manager.addApplicantContactDetails;
				await open('applicantContacts', 'Answer');
				await list.assertions.isPageDisplayed({ optional: true, state: 'withoutDetails' });
				await list.actions.clickAddDetails();
				await form.assertions.isPageDisplayed();
				const original = await form.contactDetails.actions.enterGeneratedContactDetails(
					{ firstName: 'Alex' },
					{ role: 'applicant', number: 1 }
				);
				await manager.common.actions.clickActionButton('continue');
				answers.applicantContacts = [original];
				await list.assertions.hasContacts(answers.applicantContacts, true);
				await finish('applicantContacts');
				await open('applicantContacts', 'Change');
				await list.checkDetails.actions.clickAction('change', 1);
				await form.contactDetails.assertions.hasContactDetailsValues(original);
				await form.contactDetails.actions.enterFirstName('Taylor');
				await manager.common.actions.clickActionButton('continue');
				answers.applicantContacts = [{ ...original, firstName: 'Taylor' }];
				await list.assertions.hasContacts(answers.applicantContacts, true);
				await finish('applicantContacts');
				await open('agent', 'Change');
				await manager.applicantUsingAgent.assertions.hasSelectedRadioButton('yes');
				await manager.applicantUsingAgent.actions.selectApplicantUsingAgent('no');
				journey.hasAgent = 'no';
				answers.hasAgent = APPLICANT_USING_AGENT.options.no;
				delete answers.agentContacts;
				delete answers.agentOrganisationAddress;
				delete answers.agentOrganisationName;
				await finish('agent');
			}
		);

		test('Change to combined planning and listed building consent and back', { tag: ['@change'] }, async ({ page }) => {
			const journey = { ...getSimpleJourney(variant) };
			const { manager, answers, open, finish } = await startAnswerEdits(page, journey);
			for (const type of ['planningPermissionAndListedBuildingConsent', 'planningPermission'] as const) {
				await open('type', 'Change');
				await manager.applicationType.assertions.hasSelectedRadioButton(journey.applicationType);
				await manager.applicationType.actions.selectApplicationType(type);
				journey.applicationType = type;
				answers.applicationType = APPLICATION_TYPE.options[type];
				await finish('type');
			}
		});

		test(
			'Change an organisation and preserve each contact association',
			{ tag: ['@change', '@applicant-organisations', '@regression'] },
			async ({ page }) => {
				const journey: CreateCaseJourney = {
					...getSimpleJourney(variant),
					applicantType: 'organisation',
					applicantContacts: undefined,
					applicantOrganisations: [{ name: 'Meadow Homes', address, contacts: [{}, {}] }, { name: 'Field Homes' }]
				};
				const { manager, answers, open, finish } = await startAnswerEdits(page, journey);
				const organisations = answers.applicantOrganisations;
				const contacts = answers.applicantContacts;
				if (!organisations || !contacts) throw new Error('Missing organisation details');
				expect(contacts.map((c) => c.organisationName)).toEqual(['Meadow Homes', 'Meadow Homes', 'Field Homes']);
				await open('organisations', 'Change');
				const list = manager.checkApplicantOrganisations;
				await list.assertions.isPageDisplayed(organisations);
				await list.checkDetails.actions.clickAction('change', 1);
				const namePage = manager.applicantOrganisationName;
				const addressPage = manager.applicantOrganisationAddress;
				const original = organisations[0];
				const name = 'Updated Meadow Homes';
				await namePage.assertions.hasName(original.name);
				await namePage.actions.enterName(name);
				await manager.common.actions.clickActionButton('continue');
				await addressPage.address.assertions.hasAddressValues(original.address);
				const updated = await addressPage.address.actions.enterAddress(
					{ line1: '22 Park Lane', town: 'York', postcode: 'YO1 7HH' },
					false
				);
				await manager.common.actions.clickActionButton('continue');
				answers.applicantOrganisations = [{ name, address: updated }, organisations[1]];
				answers.applicantContacts = contacts.map((c) =>
					c.organisationName === original.name ? { ...c, organisationName: name } : c
				);
				await list.assertions.isPageDisplayed(answers.applicantOrganisations);
				await finish('organisations');
			}
		);
		test(
			'Change and clear site address, coordinates and area and change notification date',
			{ tag: ['@change', '@clear', '@regression'] },
			async ({ page }) => {
				const { manager, site, open, finish } = await startAnswerEdits(page, {
					...getSimpleJourney(variant),
					site: {
						address,
						coordinates: { easting: '530012', northing: '180034' },
						notification: { day: '12', month: '10', year: '2024' }
					}
				});
				for (const value of [
					{ ...address, line1: '32 High Street', town: 'York', postcode: 'YO1 7HH' },
					blankAddress
				]) {
					await open('address', 'Change');
					await manager.address.assertions.hasAddressValues(site.address);
					site.address = await manager.address.actions.enterAddress(value, false);
					await finish('address');
				}
				for (const value of [
					{ easting: '431234', northing: '223456' },
					{ easting: '', northing: '' }
				]) {
					await open('coordinates', 'Change');
					await manager.coordinates.assertions.hasCoordinateValues(site.coordinates);
					await manager.coordinates.actions.enterCoordinates(value);
					site.coordinates = value;
					await finish('coordinates');
				}
				await open('area', 'Change');
				await manager.siteDetails.assertions.hasArea(site.area);
				await manager.siteDetails.actions.enterArea('', '');
				site.area = null;
				await finish('area');
				await open('notification', 'Change');
				const date = manager.siteDetails.notification;
				await date.assertions.hasDateValue(site.notification ?? blankDate);
				site.notification = { day: '15', month: '11', year: '2025' };
				await date.actions.enterDate(site.notification);
				await finish('notification');
			}
		);

		for (const kind of ['primary', 'secondary'] as const) {
			test('Change the ' + kind + ' LPA contact and clear it', { tag: ['@change', '@clear'] }, async ({ page }) => {
				const { manager, answers, open, finish } = await startAnswerEdits(page, {
					...getSimpleJourney(variant),
					hasSecondaryLocalPlanningAuthority: 'yes'
				});
				const primary = kind === 'primary';
				const contactId = primary ? 'primaryContact' : 'secondaryContact';
				const fields = primary
					? manager.lpaContactDetail.contactDetails
					: manager.lpaContactDetail.secondaryContactDetails;
				for (const value of [
					{
						firstName: 'Jo',
						lastName: 'Stevens',
						email: 'jo.stevens.' + kind + '@example.com',
						telephoneNumber: '07700900123'
					},
					blankContact
				]) {
					await open(contactId, 'Change');
					const previous = primary ? answers.lpaContactDetails : answers.secondaryLpaContactDetails;
					if (!previous) throw new Error('Missing LPA contact');
					await fields.assertions.hasContactDetailsValues(previous);
					await fields.actions.enterContactDetails(value);
					if (primary) answers.lpaContactDetails = value;
					else answers.secondaryLpaContactDetails = value;
					await finish(contactId);
				}
			});
		}

		test(
			'Change the primary authority and retain its contact',
			{ tag: ['@change', '@regression'] },
			async ({ page }) => {
				const { manager, answers, open, finish } = await startAnswerEdits(page, getSimpleJourney(variant));
				const authority = manager.whichPlanningAuthority;
				const first = answers.localPlanningAuthority;
				await open('primary', 'Change');
				await authority.assertions.hasPlanningAuthorityValue(first, { whichPlanningAuthorityType: 'primary' });
				answers.localPlanningAuthority = await authority.WhichPlanningAuthorityListbox.actions.selectDropListOption(
					'autoRandom',
					{ excludedOptions: [first] }
				);
				expect(answers.localPlanningAuthority).not.toBe(first);
				await finish('primary');
			}
		);
		test('Reject duplicate authorities and restore each selection', { tag: ['@change'] }, async ({ page }) => {
			const { manager, answers, open, next, finish } = await startAnswerEdits(page, {
				...getSimpleJourney(variant),
				hasSecondaryLocalPlanningAuthority: 'yes'
			});
			const authority = manager.whichPlanningAuthority;
			const first = answers.localPlanningAuthority;
			const second = answers.secondaryLocalPlanningAuthority;
			if (!second) throw new Error('Missing secondary authority');
			for (const id of ['primary', 'secondaryName'] as const) {
				const primary = id === 'primary';
				const list = primary
					? authority.WhichPlanningAuthorityListbox
					: authority.secondaryLocalPlanningAuthorityListbox;
				await open(id, 'Change');
				await list.actions.selectDropListOption('specific', primary ? second : first);
				await next(id);
				const error = primary
					? 'Local planning authority cannot be the same as the secondary local planning authority'
					: 'Secondary local planning authority cannot be the same as the local planning authority';
				await expect(page.getByRole('alert').getByRole('link', { name: error, exact: true })).toBeVisible();
				await list.actions.selectDropListOption('specific', primary ? first : second);
				await finish(id);
			}
		});
		test('Change the secondary authority directly', { tag: ['@change'] }, async ({ page }) => {
			const { manager, answers, open, finish } = await startAnswerEdits(page, {
				...getSimpleJourney(variant),
				hasSecondaryLocalPlanningAuthority: 'yes'
			});
			await open('secondaryName', 'Change');
			const authority = manager.whichPlanningAuthority;
			const old = answers.secondaryLocalPlanningAuthority;
			if (!old) throw new Error('Missing secondary authority');
			await authority.assertions.hasPlanningAuthorityValue(old, { whichPlanningAuthorityType: 'secondary' });
			const list = authority.secondaryLocalPlanningAuthorityListbox;
			await list.actions.openOptions();
			const options = page.getByRole('listbox').getByRole('option');
			await expect(options.first()).toBeVisible();
			const excluded = [answers.localPlanningAuthority, old];
			const names = (await options.allTextContents()).map((name) => name.trim());
			expect(names).toContain(old);
			const alternative = names.find((name) => name && !excluded.includes(name));
			if (!alternative) return test.skip(true, 'Replacing a secondary LPA requires a third distinct authority.');
			answers.secondaryLocalPlanningAuthority = await list.actions.selectDropListOption('specific', alternative);
			await finish('secondaryName');
		});
		test(
			'Add an agent, rename it, change and clear its address and update its contact',
			{ tag: ['@change', '@clear', '@regression'] },
			async ({ page }) => {
				const journey = { ...getSimpleJourney(variant) };
				const { manager, answers, open, finish } = await startAnswerEdits(page, journey);
				await open('agent', 'Change');
				await manager.applicantUsingAgent.assertions.hasSelectedRadioButton('no');
				journey.hasAgent = 'yes';
				journey.agentOrganisationAddress = address;
				journey.agentContacts = [{ telephoneNumber: '07700900123' }];
				Object.assign(answers, await completeAgentDetails(manager, journey, 'basicValidation'));
				await finish('applicantType');
				await open('agentName', 'Change');
				const name = manager.agentOrganisationName;
				if (!answers.agentOrganisationName) throw new Error('Missing agent name');
				await name.assertions.hasAgentOrganisationNameValue(answers.agentOrganisationName);
				answers.agentOrganisationName = await name.actions.enterAgentOrganisationName('York Design Studio');
				await finish('agentName');
				const fields = manager.agentOrganisationAddress.address;
				for (const value of [{ ...address, line1: '16 Park Lane', town: 'York', postcode: 'YO1 7HH' }, blankAddress]) {
					await open('agentAddress', 'Change');
					if (!answers.agentOrganisationAddress) throw new Error('Missing agent address');
					await fields.assertions.hasAddressValues(answers.agentOrganisationAddress);
					answers.agentOrganisationAddress = await fields.actions.enterAddress(value, false);
					await finish('agentAddress');
				}
				await open('agentContacts', 'Change');
				const list = manager.checkAgentContactDetails;
				if (!answers.agentContacts?.length) throw new Error('Missing agent contact');
				await list.checkDetails.actions.clickAction('change', 1);
				const form = manager.addAgentContactDetails.contactDetails;
				await form.assertions.hasContactDetailsValues(answers.agentContacts[0]);
				answers.agentContacts = [
					await form.actions.enterContactDetails({
						firstName: 'Avery',
						lastName: 'Green',
						email: 'avery.green.agent1@example.com',
						telephoneNumber: ''
					})
				];
				await manager.common.actions.clickActionButton('continue');
				await list.assertions.hasContacts(answers.agentContacts);
				await finish('agentContacts');
			}
		);
		test(
			'Clear the optional applicant contact and restore the Answer link',
			{ tag: ['@change', '@clear', '@regression'] },
			async ({ page }) => {
				const base = getSimpleJourney(variant);
				if (base.applicantType !== 'individual') throw new Error('Expected individual fixture');
				const { manager, answers, open, finish, clearApplicantContact } = await startAnswerEdits(page, {
					...base,
					hasAgent: 'yes',
					applicantContacts: [{ telephoneNumber: '07700900123' }]
				});
				await open('applicantContacts', 'Change');
				const list = manager.checkApplicantContactDetails;
				const original = answers.applicantContacts?.[0];
				if (!original) throw new Error('Missing applicant contact');
				await list.checkDetails.actions.clickAction('change', 1);
				const form = manager.addApplicantContactDetails.contactDetails;
				await form.assertions.hasContactDetailsValues(original);
				answers.applicantContacts = [
					await form.actions.enterContactDetails({
						firstName: 'Robin',
						lastName: 'Hall',
						email: 'robin.hall.applicant1@example.com',
						telephoneNumber: ''
					})
				];
				await manager.common.actions.clickActionButton('continue');
				await list.assertions.hasContacts(answers.applicantContacts, true);
				await finish('applicantContacts');
				await clearApplicantContact();
			}
		);
		test(
			'Switch the application phase and verify the new questions',
			{ tag: ['@change', '@regression'] },
			async ({ page }) => {
				const target = getSimpleJourney(variant === 'application' ? 'preApplication' : 'application');
				const { manager, answers, open, next, finish } = await startAnswerEdits(page, getSimpleJourney(variant));
				await open('phase', 'Change');
				await manager.preApplicationOrApplication.assertions.hasSelectedRadioButton(variant);
				await manager.preApplicationOrApplication.actions.selectApplicationStage(target.variant);
				answers.applicationStage = APPLICATION_STAGE.options[target.variant];
				if (target.variant === 'application') {
					await next('phase');
					await manager.adviceRequested.actions.selectAdviceRequested('no');
					answers.adviceRequested = ADVICE_REQUESTED.options.no;
					await next('advice');
					await manager.applicationClassification.actions.selectApplicationClassification(
						target.applicationClassification
					);
					answers.applicationClassification = APPLICATION_CLASSIFICATION.options[target.applicationClassification];
					await finish('classification', target);
				} else {
					delete answers.adviceRequested;
					delete answers.applicationClassification;
					await finish('phase', target);
				}
			}
		);
		test(
			'Switch individual to organisation, clear its address and switch back',
			{ tag: ['@change', '@clear', '@applicant-organisations', '@regression'] },
			async ({ page }) => {
				const base = getSimpleJourney(variant);
				if (base.applicantType !== 'individual') throw new Error('Expected individual fixture');
				const initial: CreateCaseJourney = { ...base, hasAgent: 'yes', applicantContacts: [] };
				const target: CreateCaseJourney = {
					...initial,
					applicantType: 'organisation',
					applicantContacts: undefined,
					applicantOrganisations: [{ name: 'Meadow Homes', address, contacts: [] }]
				};
				const { manager, answers, open, finish } = await startAnswerEdits(page, initial);
				await open('applicantType', 'Change');
				await manager.applicantType.assertions.hasSelectedRadioButton('individual');
				Object.assign(
					answers,
					await completeApplicantDetails(
						manager,
						target,
						'basicValidation',
						prepareApplicantDetails(target),
						'applicantContacts'
					)
				);
				await finish('applicantContacts', target);
				await open('organisations', 'Change');
				const list = manager.checkApplicantOrganisations;
				await list.checkDetails.actions.clickAction('change', 1);
				await manager.applicantOrganisationName.assertions.hasName('Meadow Homes');
				await manager.common.actions.clickActionButton('continue');
				const fields = manager.applicantOrganisationAddress.address;
				await fields.assertions.hasAddressValues(address);
				await fields.actions.enterAddress(blankAddress, false);
				await manager.common.actions.clickActionButton('continue');
				answers.applicantOrganisations = [{ name: 'Meadow Homes', address: blankAddress }];
				await list.assertions.isPageDisplayed(answers.applicantOrganisations);
				await finish('organisations');
				await open('applicantType', 'Change');
				await manager.applicantType.assertions.hasSelectedRadioButton('organisation');
				await manager.applicantType.actions.selectApplicantType('individual');
				answers.applicantType = 'individual';
				delete answers.applicantOrganisations;
				await finish('applicantType', initial);
			}
		);

		test(
			'Answer an optional organisation contact, reassign it and clear it',
			{ tag: ['@answer', '@change', '@clear', '@applicant-organisations', '@regression'] },
			async ({ page }) => {
				const names = ['Meadow Homes', 'Field Homes'];
				const { manager, answers, open, finish, clearApplicantContact } = await startAnswerEdits(page, {
					...getSimpleJourney(variant),
					hasAgent: 'yes',
					applicantType: 'organisation',
					applicantContacts: undefined,
					applicantOrganisations: [
						{ name: names[0], contacts: [] },
						{ name: names[1], contacts: [] }
					]
				});
				const list = manager.checkApplicantContactDetails;
				const form = manager.addApplicantContactDetails;
				await open('applicantContacts', 'Answer');
				await list.assertions.isPageDisplayed({ optional: true, state: 'withoutDetails' });
				await list.actions.clickAddDetails();
				await form.assertions.hasOrganisationChoices(names);
				const contact = await form.contactDetails.actions.enterGeneratedContactDetails(
					{},
					{ role: 'applicant', number: 1 }
				);
				await form.actions.selectOrganisation(names[0]);
				await manager.common.actions.clickActionButton('continue');
				answers.applicantContacts = [{ ...contact, organisationName: names[0] }];
				await list.assertions.hasContacts(answers.applicantContacts, true);
				await finish('applicantContacts');
				await open('applicantContacts', 'Change');
				await list.checkDetails.actions.clickAction('change', 1);
				await form.contactDetails.assertions.hasContactDetailsValues(contact);
				await expect(page.getByRole('radio', { name: names[0], exact: true })).toBeChecked();
				await form.actions.selectOrganisation(names[1]);
				await manager.common.actions.clickActionButton('continue');
				answers.applicantContacts = [{ ...contact, organisationName: names[1] }];
				await list.assertions.hasContacts(answers.applicantContacts, true);
				await finish('applicantContacts');
				await clearApplicantContact();
			}
		);

		if (variant === 'application') {
			test('Change the application classification', { tag: ['@change', '@regression'] }, async ({ page }) => {
				const journey = { ...getSimpleJourney('application') };
				if (journey.variant !== 'application') throw new Error('Expected application fixture');
				const { manager, answers, open, finish } = await startAnswerEdits(page, journey);
				await open('classification', 'Change');
				await manager.applicationClassification.assertions.hasSelectedRadioButton(journey.applicationClassification);
				journey.applicationClassification = journey.applicationClassification === 'major' ? 'nonMajor' : 'major';
				await manager.applicationClassification.actions.selectApplicationClassification(
					journey.applicationClassification
				);
				answers.applicationClassification = APPLICATION_CLASSIFICATION.options[journey.applicationClassification];
				await finish('classification');
			});
			test(
				'Replace a PINS reference with another eligible case',
				{ tag: ['@change', '@pins-advice'] },
				async ({ page }) => {
					const base = getSimpleJourney('application');
					if (base.variant !== 'application') throw new Error('Expected application fixture');
					const { manager, answers, open, finish } = await startAnswerEdits(page, { ...base, adviceRequested: 'pins' });
					const old = answers.preApplicationReference;
					if (!old) throw new Error('Expected a PINS reference');
					await open('reference', 'Change');
					const reference = manager.preApplicationReference;
					await reference.assertions.hasReferenceValue(old, { variant: 'pins' });
					const select = page.locator('select#' + PRE_APPLICATION_REFERENCE.pins.inputId + '-select');
					await expect(select).toBeAttached();
					const options = select.locator('option:enabled:not([value=""])');
					await expect(options.first()).toBeAttached();
					test.skip((await options.count()) < 2, 'A second eligible PINS reference is required for replacement.');
					answers.preApplicationReference = await reference.preApplicationReferenceListbox.actions.selectDropListOption(
						'autoRandom',
						{ searchText: 's', excludedOptions: [old] }
					);
					expect(answers.preApplicationReference).not.toBe(old);
					await finish('reference');
				}
			);
			test(
				'Reopen the selected PINS reference and remove the advice',
				{ tag: ['@change', '@pins-advice'] },
				async ({ page }) => {
					const base = getSimpleJourney('application');
					if (base.variant !== 'application') throw new Error('Expected application fixture');
					const journey: CreateCaseJourney = { ...base, adviceRequested: 'pins' };
					const { manager, answers, open, finish } = await startAnswerEdits(page, journey);
					const reference = answers.preApplicationReference;
					if (!reference) throw new Error('Expected a selected PINS reference');
					await open('reference', 'Change');
					await manager.preApplicationReference.assertions.hasReferenceValue(reference, { variant: 'pins' });
					await finish('reference');
					await open('advice', 'Change');
					await manager.adviceRequested.assertions.hasSelectedRadioButton('pins');
					await manager.adviceRequested.actions.selectAdviceRequested('no');
					journey.adviceRequested = 'no';
					answers.adviceRequested = ADVICE_REQUESTED.options.no;
					delete answers.preApplicationReference;
					await finish('advice');
				}
			);

			test(
				'Change advice from No to Council, edit the reference and remove advice',
				{ tag: ['@change', '@regression'] },
				async ({ page }) => {
					const journey = { ...getSimpleJourney('application') };
					if (journey.variant !== 'application') throw new Error('Expected application fixture');
					const { manager, answers, open, next, finish } = await startAnswerEdits(page, journey);
					const advice = manager.adviceRequested;
					const reference = manager.preApplicationReference;
					await open('advice', 'Change');
					await advice.assertions.hasSelectedRadioButton('no');
					await advice.actions.selectAdviceRequested('council');
					await next('advice');
					await reference.assertions.isPageDisplayed({ variant: 'council' });
					journey.adviceRequested = 'council';
					answers.adviceRequested = ADVICE_REQUESTED.options.council;
					answers.preApplicationReference = 'REF-100001';
					await reference.actions.enterReference(answers.preApplicationReference);
					await finish('reference');
					await open('reference', 'Change');
					await reference.assertions.hasReferenceValue(answers.preApplicationReference, { variant: 'council' });
					answers.preApplicationReference = 'REF-100002';
					await reference.actions.enterReference(answers.preApplicationReference);
					await finish('reference');
					await open('advice', 'Change');
					await advice.assertions.hasSelectedRadioButton('council');
					await advice.actions.selectAdviceRequested('no');
					journey.adviceRequested = 'no';
					answers.adviceRequested = ADVICE_REQUESTED.options.no;
					delete answers.preApplicationReference;
					await finish('advice');
				}
			);
		}
	});
}
