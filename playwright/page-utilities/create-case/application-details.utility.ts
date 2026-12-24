import { randomInt } from 'node:crypto';
import { test } from '@playwright/test';
import {
	APPLICATION_STAGE,
	APPLICATION_TYPE,
	ADVICE_REQUESTED,
	APPLICATION_CLASSIFICATION
} from '../../page-strings/create-case.strings.ts';
import type { PageManager } from '../../page-objects/page-manager.index.ts';
import type { CreateCaseJourney } from '../../types/create-case-journey.type.ts';
import type { CreateCaseCapturedAnswers } from '../../types/create-case-answers.type.ts';
import type { PageValidation } from '../../types/page-options.type.ts';

export async function completeApplicationDetails(
	manager: PageManager,
	journey: CreateCaseJourney,
	pageValidation: PageValidation
): Promise<
	Pick<
		CreateCaseCapturedAnswers,
		'applicationStage' | 'applicationType' | 'adviceRequested' | 'preApplicationReference' | 'applicationClassification'
	>
> {
	const next = () => manager.common.actions.clickActionButton('continue');

	let adviceRequested: string | undefined;
	let preApplicationReference: string | undefined;
	let applicationClassification: string | undefined;
	// Is this a pre-application or an application?
	await manager.preApplicationOrApplication.assertions.isPageDisplayed({
		pageValidation
	});

	await manager.preApplicationOrApplication.actions.selectApplicationStage(journey.variant);
	await manager.preApplicationOrApplication.assertions.hasSelectedRadioButton(journey.variant);
	await next();

	// Has pre-application advice been requested for this case?
	if (journey.variant === 'application') {
		adviceRequested = ADVICE_REQUESTED.options[journey.adviceRequested];

		await manager.adviceRequested.assertions.isPageDisplayed({
			pageValidation
		});

		await manager.adviceRequested.actions.selectAdviceRequested(journey.adviceRequested);
		await manager.adviceRequested.assertions.hasSelectedRadioButton(journey.adviceRequested);
		await next();

		// What is the pre-application reference?
		if (journey.adviceRequested === 'pins') {
			await manager.preApplicationReference.assertions.isPageDisplayed({
				variant: 'pins',
				pageValidation
			});

			const referencePage = manager.preApplicationReference;
			const list = referencePage.preApplicationReferenceListbox;
			if (journey.preApplicationReference !== undefined) {
				// An explicit reference must be available. Never substitute another case.
				preApplicationReference = await list.actions.selectDropListOption('specific', journey.preApplicationReference);
			} else {
				// Read-only journeys can still exercise the dropdown using existing data.
				test.skip(
					!(await referencePage.hasEligiblePinsReferences()),
					'No eligible PINS pre-application is available to link in this environment.'
				);
				preApplicationReference = await list.actions.selectDropListOption('autoRandom', { searchText: 's' });
			}

			await manager.preApplicationReference.assertions.hasReferenceValue(preApplicationReference, {
				variant: 'pins'
			});

			await next();
		} else if (journey.adviceRequested === 'council') {
			await manager.preApplicationReference.assertions.isPageDisplayed({
				variant: 'council',
				pageValidation
			});

			preApplicationReference = journey.preApplicationReference ?? `REF-${randomInt(100000, 1000000)}`;

			await manager.preApplicationReference.actions.enterReference(preApplicationReference);
			await manager.preApplicationReference.assertions.hasReferenceValue(preApplicationReference, {
				variant: 'council'
			});

			await next();
		}

		applicationClassification = APPLICATION_CLASSIFICATION.options[journey.applicationClassification];

		await manager.applicationClassification.assertions.isPageDisplayed({
			pageValidation
		});
		await manager.applicationClassification.actions.selectApplicationClassification(journey.applicationClassification);
		await manager.applicationClassification.assertions.hasSelectedRadioButton(journey.applicationClassification);

		await next();
	}

	// What type of application is it?
	// What type of application is this pre-application advice for?
	await manager.applicationType.assertions.isPageDisplayed({
		variant: journey.variant,
		pageValidation
	});

	await manager.applicationType.actions.selectApplicationType(journey.applicationType);
	await manager.applicationType.assertions.hasSelectedRadioButton(journey.applicationType);
	await next();

	return {
		applicationStage: APPLICATION_STAGE.options[journey.variant],
		applicationType: APPLICATION_TYPE.options[journey.applicationType],
		adviceRequested,
		preApplicationReference,
		applicationClassification
	};
}
