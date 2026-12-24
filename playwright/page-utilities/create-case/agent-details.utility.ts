import { generateOrganisationName } from '../generate.utility.ts';
import { APPLICANT_USING_AGENT } from '../../page-strings/create-case.strings.ts';
import type { PageManager } from '../../page-objects/page-manager.index.ts';
import type { CreateCaseJourney } from '../../types/create-case-journey.type.ts';
import type { CreateCaseCapturedAnswers } from '../../types/create-case-answers.type.ts';
import type { PageValidation } from '../../types/page-options.type.ts';

export async function completeAgentDetails(
	manager: PageManager,
	journey: CreateCaseJourney,
	pageValidation: PageValidation
): Promise<
	Pick<CreateCaseCapturedAnswers, 'hasAgent' | 'agentOrganisationName' | 'agentOrganisationAddress' | 'agentContacts'>
> {
	const next = () => manager.common.actions.clickActionButton('continue');

	let agentOrganisationName: string | undefined;
	let agentOrganisationAddress: CreateCaseCapturedAnswers['agentOrganisationAddress'];
	let agentContacts: CreateCaseCapturedAnswers['agentContacts'];
	// Is the applicant using an agent?
	await manager.applicantUsingAgent.assertions.isPageDisplayed({
		pageValidation
	});

	await manager.applicantUsingAgent.actions.selectApplicantUsingAgent(journey.hasAgent);
	await manager.applicantUsingAgent.assertions.hasSelectedRadioButton(journey.hasAgent);
	await next();

	if (journey.hasAgent === 'yes') {
		// What is the name of the agent organisation?
		await manager.agentOrganisationName.assertions.isPageDisplayed({
			pageValidation
		});

		agentOrganisationName = await manager.agentOrganisationName.actions.enterAgentOrganisationName(
			journey.agentOrganisationName ?? generateOrganisationName(1)
		);

		await manager.agentOrganisationName.assertions.hasAgentOrganisationNameValue(agentOrganisationName);

		await next();

		// What is the address of the agent organisation?
		await manager.agentOrganisationAddress.assertions.isPageDisplayed({
			pageValidation
		});

		agentOrganisationAddress = await manager.agentOrganisationAddress.address.actions.enterAddress(
			journey.agentOrganisationAddress
		);

		await manager.agentOrganisationAddress.address.assertions.hasAddressValues(agentOrganisationAddress);

		await next();

		// Check agent contact details - without details
		await manager.checkAgentContactDetails.assertions.isPageDisplayed({
			state: 'withoutDetails',
			pageValidation
		});

		const list = manager.checkAgentContactDetails;
		const form = manager.addAgentContactDetails;
		agentContacts = [];
		for (const details of journey.agentContacts ?? [{}]) {
			await list.actions.clickAddDetails();
			await form.assertions.isPageDisplayed({ pageValidation });
			const contact = await form.contactDetails.actions.enterGeneratedContactDetails(details, {
				role: 'agent',
				number: agentContacts.length + 1
			});
			await form.contactDetails.assertions.hasContactDetailsValues(contact);
			await next();
			agentContacts.push(contact);
			await list.assertions.isPageDisplayed({ state: 'withDetails', pageValidation });
			await list.assertions.hasContacts(agentContacts);
		}
		await next();
	}

	return {
		hasAgent: APPLICANT_USING_AGENT.options[journey.hasAgent],
		agentOrganisationName,
		agentOrganisationAddress,
		agentContacts
	};
}
