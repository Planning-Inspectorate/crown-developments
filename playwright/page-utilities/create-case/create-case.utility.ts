import { checkAnswers } from './check-answers.utility.ts';
import type { Page } from '@playwright/test';
import { completeApplicationDetails } from './application-details.utility.ts';
import { completeLpaDetails } from './lpa-details.utility.ts';
import { completeAgentDetails } from './agent-details.utility.ts';
import { completeApplicantDetails, prepareApplicantDetails } from './applicant-details.utility.ts';
import { completeSiteDetails } from './site-details.utility.ts';
import { DETAIL_LIMITS } from '../../page-components/check-details.component.ts';
import { CHECK_ANSWERS, SITE_ADDRESS } from '../../page-strings/create-case.strings.ts';
import type { CreateCaseJourney, CreateCaseUtilityOptions } from '../../types/create-case-journey.type.ts';
import type { CreateCaseCapturedAnswers } from '../../types/create-case-answers.type.ts';
import type { PageValidation } from '../../types/page-options.type.ts';
import { applicationCreateCaseJourneys } from '../../fixtures/application-journeys.ts';
import { preApplicationCreateCaseJourneys } from '../../fixtures/pre-application-journeys.ts';

import { PageManager } from '../../page-objects/page-manager.index.ts';
export type CreateCaseJourneyName =
	(typeof preApplicationCreateCaseJourneys)[number]['name'] | (typeof applicationCreateCaseJourneys)[number]['name'];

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

	// Explicit write path. Ordinary journeys and edit tests stop at Check your answers.
	public async createAndSubmitCase(journey: CreateCaseJourney) {
		if (journey.adviceRequested === 'pins' && !journey.preApplicationReference?.trim()) {
			throw new Error('PINS submission requires an explicit pre-application reference.');
		}
		const answers = await this.createCase(journey, { fullValidation: true, validateCheckAnswers: true });
		const manager = this.pageManager;
		await manager.checkAnswers.actions.submit(CHECK_ANSWERS.submit);
		const cases = await manager.caseCreated.assertions.captureCreatedCases(journey);
		return { answers, cases };
	}

	public async createCase(
		journey: CreateCaseJourney,
		options: CreateCaseUtilityOptions = {}
	): Promise<CreateCaseCapturedAnswers> {
		const { fullValidation = true, validateCheckAnswers = fullValidation } = options;

		if ((journey.agentContacts?.length ?? 0) > DETAIL_LIMITS.agentContacts) throw new Error('Too many agent contacts');

		const { stopAt } = options;
		const prepared = prepareApplicantDetails(journey, stopAt);
		const pageValidation: PageValidation = fullValidation ? 'fullValidation' : 'basicValidation';
		const manager = this.pageManager;
		await manager.cases.assertions.isPageDisplayed();
		await manager.header.actions.clickHeaderLink('createNewCase');

		const application = await completeApplicationDetails(manager, journey, pageValidation);
		const authorities = await completeLpaDetails(manager, journey, pageValidation);
		const agent = await completeAgentDetails(manager, journey, pageValidation);
		const applicant = await completeApplicantDetails(manager, journey, pageValidation, prepared, stopAt);
		const answers: CreateCaseCapturedAnswers = {
			journeyName: journey.name,
			...application,
			...authorities,
			...agent,
			...applicant
		};
		for (const key of [
			'journeyName',
			'applicationStage',
			'applicationType',
			'localPlanningAuthority',
			'lpaContactDetails',
			'hasSecondaryLocalPlanningAuthority',
			'hasAgent'
		] as const) {
			if (!answers[key]) throw new Error('Create case answers missing ' + key);
		}
		if (stopAt === 'applicantType' || stopAt === 'applicantContacts') return answers;
		await manager.common.assertions.verifyPageTitle(SITE_ADDRESS.title);
		await manager.common.assertions.verifyPageURL(SITE_ADDRESS.url);
		if (stopAt === 'siteAddress') return answers;
		answers.site = await completeSiteDetails(manager, journey.variant, journey.site, pageValidation);
		await checkAnswers(manager, journey, answers, validateCheckAnswers);
		return answers;
	}
}
