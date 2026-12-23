import { expect, test } from '@playwright/test';
import { PageManager } from '../page-objects/page-manager.index.ts';
import { applicationCreateCaseJourneys } from '../fixtures/application-journeys.ts';
import { preApplicationCreateCaseJourneys } from '../fixtures/pre-application-journeys.ts';
import { CreateCaseUtility, type CreateCaseJourneyName } from '../page-utilities/create-case/create-case.utility.ts';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';
import { type CreateCaseJourney } from '../types/create-case-journey.type.ts';

const allJourneys: readonly CreateCaseJourney[] = [
	...preApplicationCreateCaseJourneys,
	...applicationCreateCaseJourneys
];

// Start each journey with a fresh session.
test.use({ storageState: undefined });

// Leave empty to run all journeys. JOURNEY_NAMES takes precedence.
const LOCAL_RUN_JOURNEYS: CreateCaseJourneyName[] = [
	// 'Pre-application > Planning permission > No secondary LPA > No agent'
];

if (process.env.CI && LOCAL_RUN_JOURNEYS.length > 0) {
	throw new Error('Clear LOCAL_RUN_JOURNEYS before running in CI.');
}

const environmentNames = (process.env.JOURNEY_NAMES ?? '')
	.split(',')
	.map((name) => name.trim())
	.filter(Boolean);

const selectedNames = new Set<string>(environmentNames.length ? environmentNames : LOCAL_RUN_JOURNEYS);

const unknownNames = [...selectedNames].filter((name) => !allJourneys.some((journey) => journey.name === name));

if (unknownNames.length) {
	throw new Error(`Unknown journey name(s): ${unknownNames.join(', ')}`);
}

const journeysToRun = allJourneys.filter((journey) => !selectedNames.size || selectedNames.has(journey.name));

if (!journeysToRun.length) {
	throw new Error('No create case journeys matched the current filters.');
}

test.beforeEach(async ({ page }) => {
	test.setTimeout(120_000);

	const pageManager = new PageManager(page);

	await pageManager.common.actions.clearBrowserState();
	await msLogin(page);
});

test.describe('S62A > Create case', () => {
	for (const [variant, title, tag] of [
		['application', 'Application', '@application'],
		['preApplication', 'Pre-application', '@pre-application']
	] as const) {
		test.describe(title, { tag }, () => {
			for (const journey of journeysToRun.filter((item) => item.variant === variant)) {
				const tags = journey.tags.map((value) => '@' + value);

				tags.push('@' + journey.applicantType);

				if (journey.adviceRequested === 'pins') {
					tags.push('@pins-advice');
				}

				if (journey.applicantType === 'organisation') {
					tags.push('@applicant-organisations');
				}

				test(journey.name, { tag: tags }, async ({ page }) => {
					const answers = await new CreateCaseUtility(page).createCase(journey, {
						fullValidation: true,
						validateCheckAnswers: false
					});

					expect(answers.site?.expectedSubmission).toBeDefined();
					expect(answers.applicantType).toBe(journey.applicantType);

					if (journey.applicantType === 'organisation') {
						const names = answers.applicantOrganisations?.map((o) => o.name) ?? [];

						expect(names).toHaveLength(journey.applicantOrganisations.length);

						expect(answers.applicantContacts?.map((c) => c.organisationName)).toEqual(
							journey.applicantOrganisations.flatMap((o, i) => (o.contacts ?? [{}]).map(() => o.name ?? names[i]))
						);
					} else {
						expect(answers.applicantContacts).toHaveLength(journey.applicantContacts?.length ?? 1);
					}

					expect(answers.localPlanningAuthority).toBeTruthy();

					if (journey.hasSecondaryLocalPlanningAuthority === 'yes') {
						expect(answers.secondaryLocalPlanningAuthority).toBeTruthy();

						expect(answers.secondaryLocalPlanningAuthority).not.toBe(answers.localPlanningAuthority);
					}
				});
			}
		});
	}
});
