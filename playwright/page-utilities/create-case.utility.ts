import { DETAIL_LIMITS } from '../page-components/check-details.component.ts';
import { generateOrganisationName } from './generate.utility.ts';
import { randomInt } from 'node:crypto';
import { test, type Page } from '@playwright/test';

import { applicationCreateCaseJourneys } from '../fixtures/application-journeys.ts';
import { preApplicationCreateCaseJourneys } from '../fixtures/pre-application-journeys.ts';

import { PageManager } from '../page-objects/page-manager.index.ts';
import {
	SITE_ADDRESS,
	ADVICE_REQUESTED,
	APPLICANT_USING_AGENT,
	APPLICATION_CLASSIFICATION,
	APPLICATION_STAGE,
	APPLICATION_TYPE,
	SECONDARY_LOCAL_PLANNING_AUTHORITY
} from '../page-strings/create-case.strings.ts';
import {
	type ApplicantOrganisationInput,
	type CreateCaseJourney,
	type CreateCaseUtilityOptions
} from '../types/create-case-journey.type.ts';
import type { ApplicantOrganisation, CreateCaseCapturedAnswers } from '../types/create-case-answers.type.ts';
import type { PageValidation } from '../types/page-options.type.ts';

export type CreateCaseJourneyName =
	(typeof preApplicationCreateCaseJourneys)[number]['name'] | (typeof applicationCreateCaseJourneys)[number]['name'];

// const CHECK_YOUR_ANSWERS_TITLE = 'Check your answers';

const CHECK_YOUR_ANSWERS_ROWS = {
	applicationStage: {
		key: 'Application stage',
		actionHrefContains: 'pre-application-or-application'
	},
	applicationClassification: {
		key: 'Application classification',
		actionHrefContains: 'major-or-non-major'
	},
	applicationType: {
		key: 'Application type',
		actionHrefContains: 'application-type'
	},
	localPlanningAuthority: {
		key: 'LPA',
		actionHrefContains: 'local-planning-authority'
	},
	lpaContactDetails: {
		key: 'LPA',
		actionHrefContains: 'lpa-contact-details'
	},
	hasSecondaryLocalPlanningAuthority: {
		key: 'Secondary LPA?',
		actionHrefContains: 'has-secondary-local-planning-authority'
	},
	secondaryLocalPlanningAuthority: {
		key: 'Secondary LPA name',
		actionHrefContains: 'secondary-local-planning-authority'
	},
	secondaryLpaContactDetails: {
		key: 'Secondary LPA name',
		actionHrefContains: 'secondary-lpa-contact-details'
	},
	hasAgent: {
		key: 'Agent?',
		actionHrefContains: 'has-agent'
	},
	agentOrganisationName: {
		key: 'Agent organisation name',
		actionHrefContains: 'add-agent-details'
	},
	agentOrganisationAddress: {
		key: 'Agent address',
		actionHrefContains: 'agent-address'
	}
} as const;

const allJourneys: readonly CreateCaseJourney[] = [
	...preApplicationCreateCaseJourneys,
	...applicationCreateCaseJourneys
];

export class CreateCaseUtility {
	private readonly pageManager: PageManager;

	constructor(page: Page) {
		this.pageManager = new PageManager(page);
	}

	public async createCaseByJourneyName(
		journeyName: CreateCaseJourneyName,
		options: CreateCaseUtilityOptions = {}
	): Promise<CreateCaseCapturedAnswers> {
		const journey = allJourneys.find((item) => item.name === journeyName);

		if (!journey) {
			throw new Error(`Journey not found: ${journeyName}`);
		}

		return await this.createCase(journey, options);
	}

	public async createCase(
		journey: CreateCaseJourney,
		options: CreateCaseUtilityOptions = {}
	): Promise<CreateCaseCapturedAnswers> {
		const { fullValidation = true } = options;

		// TODO: Restore Check your answers validation when the journey reaches that page.
		if (options.validateCheckAnswers === true) {
			throw new Error(
				'Check your answers validation is not yet supported. The create case journey currently stops at the site address page.'
			);
		}

		const organisations = (journey.applicantOrganisations ?? []).map((org, i) => ({
			...org,
			name: org.name ?? generateOrganisationName(i + 1)
		}));
		const contactGroups =
			journey.applicantType === 'organisation'
				? organisations.map((org) => ({ organisationName: org.name, contacts: org.contacts ?? [{}] }))
				: [{ organisationName: undefined, contacts: journey.applicantContacts ?? [{}] }];
		if ((journey.agentContacts?.length ?? 0) > DETAIL_LIMITS.agentContacts) throw new Error('Too many agent contacts');
		if (options.stopAt !== 'applicantType') {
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
		const pageValidation: PageValidation = fullValidation ? 'fullValidation' : 'basicValidation';

		const answers: Partial<CreateCaseCapturedAnswers> = {
			journeyName: journey.name,
			applicationStage: APPLICATION_STAGE.options[journey.variant],
			applicationType: APPLICATION_TYPE.options[journey.applicationType],
			hasSecondaryLocalPlanningAuthority:
				SECONDARY_LOCAL_PLANNING_AUTHORITY.options[journey.hasSecondaryLocalPlanningAuthority],
			hasAgent: APPLICANT_USING_AGENT.options[journey.hasAgent]
		};

		// Start from the cases page using the service navigation.
		await this.pageManager.cases.assertions.isPageDisplayed();
		await this.pageManager.header.actions.clickHeaderLink('createNewCase');

		// Is this a pre-application or an application?
		await this.pageManager.preApplicationOrApplication.assertions.isPageDisplayed({
			pageValidation
		});

		await this.pageManager.preApplicationOrApplication.actions.selectApplicationStage(journey.variant);
		await this.pageManager.preApplicationOrApplication.assertions.hasSelectedRadioButton(journey.variant);
		await this.clickContinue();

		// Has pre-application advice been requested for this case?
		if (journey.variant === 'application') {
			answers.adviceRequested = ADVICE_REQUESTED.options[journey.adviceRequested];

			await this.pageManager.adviceRequested.assertions.isPageDisplayed({
				pageValidation
			});

			await this.pageManager.adviceRequested.actions.selectAdviceRequested(journey.adviceRequested);
			await this.pageManager.adviceRequested.assertions.hasSelectedRadioButton(journey.adviceRequested);
			await this.clickContinue();

			// What is the pre-application reference?
			if (journey.adviceRequested === 'pins') {
				await this.pageManager.preApplicationReference.assertions.isPageDisplayed({
					variant: 'pins',
					pageValidation
				});

				// Temporary until each PINS test can provision its own pre-application.
				test.skip(
					!(await this.pageManager.preApplicationReference.hasEligiblePinsReferences()),
					'No eligible PINS pre-application is available to link in this environment.'
				);

				answers.preApplicationReference =
					await this.pageManager.preApplicationReference.preApplicationReferenceListbox.actions.selectDropListOption(
						'autoRandom',
						{ searchText: 's' }
					);

				await this.pageManager.preApplicationReference.assertions.hasReferenceValue(answers.preApplicationReference, {
					variant: 'pins'
				});

				await this.clickContinue();
			} else if (journey.adviceRequested === 'council') {
				await this.pageManager.preApplicationReference.assertions.isPageDisplayed({
					variant: 'council',
					pageValidation
				});

				answers.preApplicationReference = journey.preApplicationReference ?? `REF-${randomInt(100000, 1000000)}`;

				await this.pageManager.preApplicationReference.actions.enterReference(answers.preApplicationReference);
				await this.pageManager.preApplicationReference.assertions.hasReferenceValue(answers.preApplicationReference, {
					variant: 'council'
				});

				await this.clickContinue();
			}
		}

		// Is this a major or non-major application?
		if (journey.variant === 'application') {
			answers.applicationClassification = APPLICATION_CLASSIFICATION.options[journey.applicationClassification];

			await this.pageManager.applicationClassification.assertions.isPageDisplayed({
				pageValidation
			});
			await this.pageManager.applicationClassification.actions.selectApplicationClassification(
				journey.applicationClassification
			);
			await this.pageManager.applicationClassification.assertions.hasSelectedRadioButton(
				journey.applicationClassification
			);

			await this.clickContinue();
		}

		// What type of application is it?
		// What type of application is this pre-application advice for?
		await this.pageManager.applicationType.assertions.isPageDisplayed({
			variant: journey.variant,
			pageValidation
		});

		await this.pageManager.applicationType.actions.selectApplicationType(journey.applicationType);
		await this.pageManager.applicationType.assertions.hasSelectedRadioButton(journey.applicationType);
		await this.clickContinue();

		// First LPA
		// Which local planning authority is this application related to?
		// Which local planning authority is this pre-application advice related to?
		await this.pageManager.whichPlanningAuthority.assertions.isPageDisplayed({
			variant: journey.variant,
			whichPlanningAuthorityType: 'primary',
			pageValidation
		});

		answers.localPlanningAuthority =
			await this.pageManager.whichPlanningAuthority.WhichPlanningAuthorityListbox.actions.selectDropListOption(
				'autoRandom'
			);

		await this.pageManager.whichPlanningAuthority.assertions.hasPlanningAuthorityValue(answers.localPlanningAuthority);

		await this.clickContinue();

		// What are the LPA's contact details?
		await this.pageManager.lpaContactDetail.assertions.isPageDisplayed({
			localPlanningAuthorityContactDetailsType: 'primary',
			pageValidation
		});

		answers.lpaContactDetails =
			await this.pageManager.lpaContactDetail.contactDetails.actions.enterGeneratedContactDetails(
				journey.lpaContactDetails,
				{ role: 'lpa', number: 1 }
			);

		await this.pageManager.lpaContactDetail.contactDetails.assertions.hasContactDetailsValues(
			answers.lpaContactDetails
		);

		await this.clickContinue();

		// Secondary LPA
		// Does this application have a secondary local planning authority?
		// Does this pre-application advice have a secondary local planning authority?
		await this.pageManager.secondaryPlanningAuthority.assertions.isPageDisplayed({
			variant: journey.variant,
			pageValidation
		});

		await this.pageManager.secondaryPlanningAuthority.actions.selectSecondaryLPAOption(
			journey.hasSecondaryLocalPlanningAuthority
		);

		await this.pageManager.secondaryPlanningAuthority.assertions.hasSelectedRadioButton(
			journey.hasSecondaryLocalPlanningAuthority
		);

		await this.clickContinue();

		if (journey.hasSecondaryLocalPlanningAuthority === 'yes') {
			// Which secondary local planning authority is this application related to?
			// Which secondary local planning authority is this pre-application advice related to?
			await this.pageManager.whichPlanningAuthority.assertions.isPageDisplayed({
				variant: journey.variant,
				whichPlanningAuthorityType: 'secondary',
				pageValidation
			});

			answers.secondaryLocalPlanningAuthority =
				await this.pageManager.whichPlanningAuthority.secondaryLocalPlanningAuthorityListbox.actions.selectDropListOption(
					'autoRandom',
					{ excludedOptions: [answers.localPlanningAuthority] }
				);

			await this.pageManager.whichPlanningAuthority.assertions.hasPlanningAuthorityValue(
				answers.secondaryLocalPlanningAuthority,
				{
					whichPlanningAuthorityType: 'secondary'
				}
			);

			await this.clickContinue();

			// What are the secondary LPA's contact details?
			await this.pageManager.lpaContactDetail.assertions.isPageDisplayed({
				localPlanningAuthorityContactDetailsType: 'secondary',
				pageValidation
			});

			answers.secondaryLpaContactDetails =
				await this.pageManager.lpaContactDetail.secondaryContactDetails.actions.enterGeneratedContactDetails(
					journey.secondaryLpaContactDetails,
					{ role: 'secondarylpa', number: 1 }
				);

			await this.pageManager.lpaContactDetail.secondaryContactDetails.assertions.hasContactDetailsValues(
				answers.secondaryLpaContactDetails
			);

			await this.clickContinue();
		}

		// Is the applicant using an agent?
		await this.pageManager.applicantUsingAgent.assertions.isPageDisplayed({
			pageValidation
		});

		await this.pageManager.applicantUsingAgent.actions.selectApplicantUsingAgent(journey.hasAgent);
		await this.pageManager.applicantUsingAgent.assertions.hasSelectedRadioButton(journey.hasAgent);
		await this.clickContinue();

		if (journey.hasAgent === 'yes') {
			// What is the name of the agent organisation?
			await this.pageManager.agentOrganisationName.assertions.isPageDisplayed({
				pageValidation
			});

			answers.agentOrganisationName = await this.pageManager.agentOrganisationName.actions.enterAgentOrganisationName(
				journey.agentOrganisationName ?? generateOrganisationName(1)
			);

			await this.pageManager.agentOrganisationName.assertions.hasAgentOrganisationNameValue(
				answers.agentOrganisationName
			);

			await this.clickContinue();

			// What is the address of the agent organisation?
			await this.pageManager.agentOrganisationAddress.assertions.isPageDisplayed({
				pageValidation
			});

			answers.agentOrganisationAddress = await this.pageManager.agentOrganisationAddress.address.actions.enterAddress(
				journey.agentOrganisationAddress
			);

			await this.pageManager.agentOrganisationAddress.address.assertions.hasAddressValues(
				answers.agentOrganisationAddress
			);

			await this.clickContinue();

			// Check agent contact details - without details
			await this.pageManager.checkAgentContactDetails.assertions.isPageDisplayed({
				state: 'withoutDetails',
				pageValidation
			});

			const list = this.pageManager.checkAgentContactDetails;
			const form = this.pageManager.addAgentContactDetails;
			answers.agentContacts = [];
			for (const details of journey.agentContacts ?? [{}]) {
				await list.actions.clickAddDetails();
				await form.assertions.isPageDisplayed({ pageValidation });
				const contact = await form.contactDetails.actions.enterGeneratedContactDetails(details, {
					role: 'agent',
					number: answers.agentContacts.length + 1
				});
				await form.contactDetails.assertions.hasContactDetailsValues(contact);
				await this.clickContinue();
				answers.agentContacts.push(contact);
				await list.assertions.isPageDisplayed({ state: 'withDetails', pageValidation });
				await list.assertions.hasContacts(answers.agentContacts);
			}
			await this.clickContinue();
		}

		const type = this.pageManager.applicantType;
		await type.assertions.isPageDisplayed({ pageValidation });
		if (options.stopAt === 'applicantType') return this.toCapturedAnswers(answers);
		await type.actions.selectApplicantType(journey.applicantType);
		await type.assertions.hasSelectedRadioButton(journey.applicantType);
		answers.applicantType = journey.applicantType;
		await this.clickContinue();

		if (journey.applicantType === 'organisation')
			answers.applicantOrganisations = await this.addApplicantOrganisations(organisations, pageValidation);
		const optional = journey.hasAgent === 'yes';
		const list = this.pageManager.checkApplicantContactDetails;
		const form = this.pageManager.addApplicantContactDetails;
		await list.assertions.isPageDisplayed({ optional, state: 'withoutDetails', pageValidation });
		answers.applicantContacts = [];
		if (options.stopAt === 'applicantContacts') return this.toCapturedAnswers(answers);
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
				await this.clickContinue();
				answers.applicantContacts.push({ ...contact, organisationName });
				await list.assertions.isPageDisplayed({ optional, state: 'withDetails', pageValidation });
				await list.assertions.hasContacts(answers.applicantContacts, optional);
			}
		}
		await this.clickContinue();
		await this.pageManager.common.assertions.verifyPageTitle(SITE_ADDRESS.title);
		await this.pageManager.common.assertions.verifyPageURL(SITE_ADDRESS.url);

		const capturedAnswers = this.toCapturedAnswers(answers);

		// Check your answers
		// await this.pageManager.checkAnswers.assertions.isPageDisplayed({
		// 	expectedTitle: CHECK_YOUR_ANSWERS_TITLE,
		// 	pageValidation
		// });

		// if (options.validateCheckAnswers) {
		// 	await this.validateCheckAnswers(capturedAnswers);
		// }

		return capturedAnswers;
	}

	private async addApplicantOrganisations(
		inputs: readonly (ApplicantOrganisationInput & { name: string })[],
		pageValidation: PageValidation
	): Promise<ApplicantOrganisation[]> {
		const saved: ApplicantOrganisation[] = [];
		const list = this.pageManager.checkApplicantOrganisations;
		const namePage = this.pageManager.applicantOrganisationName;
		const addressPage = this.pageManager.applicantOrganisationAddress;
		await list.assertions.isPageDisplayed(saved, { pageValidation });
		for (const input of inputs) {
			await list.actions.clickAddDetails();
			await namePage.assertions.isPageDisplayed({ pageValidation });
			await namePage.actions.enterName(input.name);
			await this.clickContinue();
			await addressPage.assertions.isPageDisplayed({ pageValidation });
			const address = await addressPage.address.actions.enterAddress(input.address, input.address === undefined);
			await addressPage.address.assertions.hasAddressValues(address);
			await this.clickContinue();
			saved.push({ name: input.name, address });
			await list.assertions.isPageDisplayed(saved, { pageValidation });
		}
		await this.clickContinue();
		return saved;
	}

	private toCapturedAnswers(answers: Partial<CreateCaseCapturedAnswers>): CreateCaseCapturedAnswers {
		if (!answers.journeyName) {
			throw new Error('Create case answers missing journeyName');
		}

		if (!answers.applicationStage) {
			throw new Error('Create case answers missing applicationStage');
		}

		if (!answers.applicationType) {
			throw new Error('Create case answers missing applicationType');
		}

		if (!answers.localPlanningAuthority) {
			throw new Error('Create case answers missing localPlanningAuthority');
		}

		if (!answers.lpaContactDetails) {
			throw new Error('Create case answers missing lpaContactDetails');
		}

		if (!answers.hasSecondaryLocalPlanningAuthority) {
			throw new Error('Create case answers missing hasSecondaryLocalPlanningAuthority');
		}

		if (!answers.hasAgent) {
			throw new Error('Create case answers missing hasAgent');
		}

		return {
			journeyName: answers.journeyName,
			applicationStage: answers.applicationStage,
			adviceRequested: answers.adviceRequested,
			preApplicationReference: answers.preApplicationReference,
			applicationClassification: answers.applicationClassification,
			applicationType: answers.applicationType,
			localPlanningAuthority: answers.localPlanningAuthority,
			lpaContactDetails: answers.lpaContactDetails,
			hasSecondaryLocalPlanningAuthority: answers.hasSecondaryLocalPlanningAuthority,
			secondaryLocalPlanningAuthority: answers.secondaryLocalPlanningAuthority,
			secondaryLpaContactDetails: answers.secondaryLpaContactDetails,
			hasAgent: answers.hasAgent,
			agentOrganisationName: answers.agentOrganisationName,
			agentOrganisationAddress: answers.agentOrganisationAddress,
			applicantType: answers.applicantType,
			applicantOrganisations: answers.applicantOrganisations,
			applicantContacts: answers.applicantContacts,
			agentContacts: answers.agentContacts
		};
	}

	private async validateCheckAnswers(answers: CreateCaseCapturedAnswers): Promise<void> {
		await this.pageManager.checkAnswers.assertions.hasRowValues(
			CHECK_YOUR_ANSWERS_ROWS.applicationStage.key,
			answers.applicationStage,
			{
				actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.applicationStage.actionHrefContains
			}
		);

		if (answers.applicationClassification) {
			await this.pageManager.checkAnswers.assertions.hasRowValues(
				CHECK_YOUR_ANSWERS_ROWS.applicationClassification.key,
				answers.applicationClassification,
				{
					actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.applicationClassification.actionHrefContains
				}
			);
		}

		await this.pageManager.checkAnswers.assertions.hasRowValues(
			CHECK_YOUR_ANSWERS_ROWS.applicationType.key,
			answers.applicationType,
			{
				actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.applicationType.actionHrefContains
			}
		);

		await this.pageManager.checkAnswers.assertions.hasRowValues(
			CHECK_YOUR_ANSWERS_ROWS.localPlanningAuthority.key,
			answers.localPlanningAuthority,
			{
				actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.localPlanningAuthority.actionHrefContains
			}
		);

		await this.pageManager.checkAnswers.assertions.hasRowValues(
			CHECK_YOUR_ANSWERS_ROWS.lpaContactDetails.key,
			[
				answers.lpaContactDetails.firstName,
				answers.lpaContactDetails.lastName,
				answers.lpaContactDetails.email,
				answers.lpaContactDetails.telephoneNumber
			],
			{
				actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.lpaContactDetails.actionHrefContains
			}
		);

		await this.pageManager.checkAnswers.assertions.hasRowValues(
			CHECK_YOUR_ANSWERS_ROWS.hasSecondaryLocalPlanningAuthority.key,
			answers.hasSecondaryLocalPlanningAuthority,
			{
				actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.hasSecondaryLocalPlanningAuthority.actionHrefContains
			}
		);

		if (answers.secondaryLocalPlanningAuthority) {
			await this.pageManager.checkAnswers.assertions.hasRowValues(
				CHECK_YOUR_ANSWERS_ROWS.secondaryLocalPlanningAuthority.key,
				answers.secondaryLocalPlanningAuthority,
				{
					actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.secondaryLocalPlanningAuthority.actionHrefContains
				}
			);
		}

		if (answers.secondaryLpaContactDetails) {
			await this.pageManager.checkAnswers.assertions.hasRowValues(
				CHECK_YOUR_ANSWERS_ROWS.secondaryLpaContactDetails.key,
				[
					answers.secondaryLpaContactDetails.firstName,
					answers.secondaryLpaContactDetails.lastName,
					answers.secondaryLpaContactDetails.email,
					answers.secondaryLpaContactDetails.telephoneNumber
				],
				{
					actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.secondaryLpaContactDetails.actionHrefContains
				}
			);
		}

		await this.pageManager.checkAnswers.assertions.hasRowValues(
			CHECK_YOUR_ANSWERS_ROWS.hasAgent.key,
			answers.hasAgent,
			{
				actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.hasAgent.actionHrefContains
			}
		);

		if (answers.agentOrganisationName) {
			await this.pageManager.checkAnswers.assertions.hasRowValues(
				CHECK_YOUR_ANSWERS_ROWS.agentOrganisationName.key,
				answers.agentOrganisationName,
				{
					actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.agentOrganisationName.actionHrefContains
				}
			);
		}

		if (answers.agentOrganisationAddress) {
			await this.pageManager.checkAnswers.assertions.hasRowValues(
				CHECK_YOUR_ANSWERS_ROWS.agentOrganisationAddress.key,
				[
					answers.agentOrganisationAddress.line1,
					answers.agentOrganisationAddress.line2,
					answers.agentOrganisationAddress.town,
					answers.agentOrganisationAddress.county,
					answers.agentOrganisationAddress.postcode
				],
				{
					actionHrefContains: CHECK_YOUR_ANSWERS_ROWS.agentOrganisationAddress.actionHrefContains
				}
			);
		}
	}

	private async clickContinue(): Promise<void> {
		await this.pageManager.common.actions.clickActionButton('continue');
	}
}
