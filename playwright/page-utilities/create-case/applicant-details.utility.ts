import { generateOrganisationName } from '../generate.utility.ts';
import { DETAIL_LIMITS } from '../../page-components/check-details.component.ts';
import type { PageManager } from '../../page-objects/page-manager.index.ts';
import type {
	CreateCaseJourney,
	ApplicantOrganisationInput,
	CreateCaseUtilityOptions
} from '../../types/create-case-journey.type.ts';
import type { CreateCaseCapturedAnswers, ApplicantOrganisation } from '../../types/create-case-answers.type.ts';
import type { PageValidation } from '../../types/page-options.type.ts';

// Generate names once so the table and the contact selectors use the same labels.
export function prepareApplicantDetails(journey: CreateCaseJourney, stopAt?: CreateCaseUtilityOptions['stopAt']) {
	const organisations = (journey.applicantOrganisations ?? []).map((org, i) => ({
		...org,
		name: org.name ?? generateOrganisationName(i + 1)
	}));
	const contactGroups =
		journey.applicantType === 'organisation'
			? organisations.map((org) => ({ organisationName: org.name, contacts: org.contacts ?? [{}] }))
			: [{ organisationName: undefined, contacts: journey.applicantContacts ?? [{}] }];
	if (stopAt !== 'applicantType') {
		if (journey.hasAgent === 'no' && contactGroups.some((group) => !group.contacts.length))
			throw new Error('Without an agent each applicant requires a contact');
		if (
			organisations.length > DETAIL_LIMITS.applicantOrganisations ||
			contactGroups.reduce((sum, g) => sum + g.contacts.length, 0) > DETAIL_LIMITS.applicantContacts
		)
			throw new Error('Maximum of 10 organisations and 10 applicant contacts per case');
		if (new Set(organisations.map((o) => o.name)).size !== organisations.length)
			throw new Error('Use distinct organisation names to select contacts by label');
	}

	return { organisations, contactGroups };
}

export async function completeApplicantDetails(
	manager: PageManager,
	journey: CreateCaseJourney,
	pageValidation: PageValidation,
	prepared: ReturnType<typeof prepareApplicantDetails>,
	stopAt?: CreateCaseUtilityOptions['stopAt']
): Promise<Pick<CreateCaseCapturedAnswers, 'applicantType' | 'applicantOrganisations' | 'applicantContacts'>> {
	const next = () => manager.common.actions.clickActionButton('continue');

	const { organisations, contactGroups } = prepared;
	const answers: Pick<CreateCaseCapturedAnswers, 'applicantType' | 'applicantOrganisations' | 'applicantContacts'> = {
		applicantType: undefined,
		applicantOrganisations: undefined,
		applicantContacts: undefined
	};
	const type = manager.applicantType;
	await type.assertions.isPageDisplayed({ pageValidation });
	if (stopAt === 'applicantType') return answers;
	await type.actions.selectApplicantType(journey.applicantType);
	await type.assertions.hasSelectedRadioButton(journey.applicantType);
	answers.applicantType = journey.applicantType;
	await next();

	if (journey.applicantType === 'organisation')
		answers.applicantOrganisations = await addApplicantOrganisations(manager, organisations, pageValidation);
	const optional = journey.hasAgent === 'yes';
	const list = manager.checkApplicantContactDetails;
	const form = manager.addApplicantContactDetails;
	await list.assertions.isPageDisplayed({ optional, state: 'withoutDetails', pageValidation });
	answers.applicantContacts = [];
	if (stopAt === 'applicantContacts') return answers;
	for (const { organisationName, contacts } of contactGroups) {
		for (const details of contacts) {
			await list.actions.clickAddDetails();
			await form.assertions.isPageDisplayed({ pageValidation });
			await form.assertions.hasOrganisationChoices(organisations.map((o) => o.name));
			const contact = await form.contactDetails.actions.enterGeneratedContactDetails(details, {
				role: 'applicant',
				number: answers.applicantContacts.length + 1
			});
			await form.contactDetails.assertions.hasContactDetailsValues(contact);
			if (organisationName && organisations.length > 1) await form.actions.selectOrganisation(organisationName);
			await next();
			answers.applicantContacts.push({ ...contact, organisationName });
			await list.assertions.isPageDisplayed({ optional, state: 'withDetails', pageValidation });
			await list.assertions.hasContacts(answers.applicantContacts, optional);
		}
	}
	await next();

	return answers;
}
async function addApplicantOrganisations(
	manager: PageManager,
	inputs: readonly (ApplicantOrganisationInput & { name: string })[],
	pageValidation: PageValidation
): Promise<ApplicantOrganisation[]> {
	const next = () => manager.common.actions.clickActionButton('continue');
	const saved: ApplicantOrganisation[] = [];
	const list = manager.checkApplicantOrganisations;
	const namePage = manager.applicantOrganisationName;
	const addressPage = manager.applicantOrganisationAddress;
	await list.assertions.isPageDisplayed(saved, { pageValidation });
	for (const input of inputs) {
		await list.actions.clickAddDetails();
		await namePage.assertions.isPageDisplayed({ pageValidation });
		await namePage.actions.enterName(input.name);
		await next();
		await addressPage.assertions.isPageDisplayed({ pageValidation });
		const address = await addressPage.address.actions.enterAddress(input.address, input.address === undefined);
		await addressPage.address.assertions.hasAddressValues(address);
		await next();
		saved.push({ name: input.name, address });
		await list.assertions.isPageDisplayed(saved, { pageValidation });
	}
	await next();
	return saved;
}
