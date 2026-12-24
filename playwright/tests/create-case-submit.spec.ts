import { expect, test, type Page } from '@playwright/test';
import { PageManager } from '../page-objects/page-manager.index.ts';
import { CreateCaseUtility } from '../page-utilities/create-case/create-case.utility.ts';
import {
	getSimpleJourney,
	getRandomSubmissionJourney,
	getSubmissionReplay
} from '../page-utilities/journey-selector.utility.ts';
import { generateAutomationDescription } from '../page-utilities/generate.utility.ts';
import { msLogin } from '../page-utilities/microsoft-login.utility.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';

const submissionEnabled = process.env.SUBMIT_CASES === 'true';
const replay = submissionEnabled ? getSubmissionReplay(process.env.JOURNEY_NAMES) : undefined;

test.use({ storageState: undefined });
// Retrying a delayed confirmation could create a duplicate case.
test.describe.configure({ mode: 'default', retries: 0, timeout: 180_000 });

test.describe('S62A > Accept & Submit', { tag: ['@submit', '@full-regression'] }, () => {
	test.skip(!submissionEnabled, 'Set SUBMIT_CASES=true only for intentional test case creation.');

	test.beforeEach(async ({ page, baseURL }) => {
		if (!baseURL) throw new Error('A test base URL is required');
		const origin = new URL(baseURL).origin;
		await msLogin(page);
		await expect(page).toHaveURL((url) => url.origin === origin && url.pathname === '/s62a/cases');
	});

	// A named replay replaces the entire submission suite with one selected fixture.
	if (replay) {
		const routeTag = replay.variant === 'application' ? '@application' : '@pre-application';
		test('Replay > ' + replay.name, { tag: ['@random-submission', routeTag] }, async ({ page }) => {
			await submitAndVerify(page, replay);
		});
		return;
	}

	test.describe('Fixed journeys', { tag: '@regression' }, () => {
		test('Standard application', { tag: ['@application', '@smoke'] }, async ({ page }) => {
			const journey = getSimpleJourney('application');
			await submitAndVerify(page, journey);
		});

		test('Standard pre-application', { tag: ['@pre-application', '@smoke'] }, async ({ page }) => {
			const journey = getSimpleJourney('preApplication');
			await submitAndVerify(page, journey);
		});

		test(
			'Connected application creates two linked cases',
			{ tag: ['@application', '@connected-application'] },
			async ({ page }) => {
				const base = getSimpleJourney('application');
				if (base.variant !== 'application') throw new Error('Connected cases require an application');
				await submitAndVerify(page, {
					...base,
					name: 'Connected application > Planning permission and listed building consent',
					applicationType: 'planningPermissionAndListedBuildingConsent'
				});
			}
		);
	});

	test.describe('Linked journeys', { tag: '@regression' }, () => {
		test(
			'PINS advice links an application to its own pre-application',
			{ tag: ['@application', '@pins-advice', '@linked-pre-application'] },
			async ({ page }) => {
				const base = getSimpleJourney('application');
				if (base.variant !== 'application' || base.applicantType !== 'individual')
					throw new Error('Expected an individual application fixture');
				const pre = await test.step('Create a pre-application and capture its reference', () =>
					submitAndVerify(page, getSimpleJourney('preApplication')));
				const original = pre.cases[0];
				const applicant = pre.answers.applicantContacts?.[0];
				if (!applicant || !pre.answers.site) throw new Error('Missing pre-application applicant or site details');

				const application = await test.step('Submit an application using the exact PINS reference', () =>
					submitAndVerify(page, {
						...base,
						name: 'Application > PINS advice > ' + original.reference,
						adviceRequested: 'pins',
						preApplicationReference: original.reference,
						localPlanningAuthority: pre.answers.localPlanningAuthority,
						lpaContactDetails: pre.answers.lpaContactDetails,
						applicantContacts: [applicant],
						site: pre.answers.site
					}));
				expect(application.answers.preApplicationReference).toBe(original.reference);
				const saved = application.cases[0];
				expect(saved.detailsPath).not.toBe(original.detailsPath);
				await test.step('Verify the saved application links back to the original pre-application', async () => {
					const manager = new PageManager(page);
					await manager.cases.actions.clickReference(saved.reference);
					const tab = page.getByRole('link', { name: 'Pre-application', exact: true });
					const tabPath = saved.detailsPath + '/pre-application';
					await expect(tab).toHaveAttribute('href', tabPath);
					await tab.click();
					await expect(page).toHaveURL((url) => url.pathname === tabPath);
					const link = page.getByRole('main').getByRole('link', { name: original.reference, exact: true });
					await expect(link).toBeVisible();
					await expect(link).toHaveAttribute('href', original.detailsPath);
				});
			}
		);
	});

	test.describe('Random journeys', { tag: '@random-submission' }, () => {
		test('Random application', { tag: '@application' }, async ({ page }) => {
			const journey = getRandomSubmissionJourney('application');
			await submitAndVerify(page, journey);
		});

		test('Random pre-application', { tag: '@pre-application' }, async ({ page }) => {
			const journey = getRandomSubmissionJourney('preApplication');
			await submitAndVerify(page, journey);
		});
	});
});

// Return the saved references and captured inputs for dependent steps in the same test.
async function submitAndVerify(page: Page, selected: CreateCaseJourney) {
	const testInfo = test.info();
	const journey: CreateCaseJourney = {
		...selected,
		site: { ...selected.site, description: generateAutomationDescription(testInfo.title, selected.name) }
	};
	testInfo.annotations.push({ type: 'journey', description: journey.name });
	console.log('Selected submission journey: ' + journey.name);
	await testInfo.attach('Selected journey - ' + journey.name, { body: journey.name, contentType: 'text/plain' });
	const { answers, cases } = await new CreateCaseUtility(page).createAndSubmitCase(journey);
	await testInfo.attach('Created cases - ' + journey.name, {
		body: JSON.stringify(cases, null, 2),
		contentType: 'application/json'
	});
	const manager = new PageManager(page);
	await manager.caseCreated.actions.returnToCaseList();
	await manager.cases.assertions.isPageDisplayed();
	for (const { reference, detailsPath } of cases) {
		await test.step('Find ' + reference + ' in All cases', async () => {
			await manager.cases.actions.searchCases(reference);
			await manager.cases.assertions.isReferenceDisplayed(reference);
			await expect(page.getByRole('table').getByRole('link', { name: reference, exact: true })).toHaveAttribute(
				'href',
				detailsPath
			);
		});
	}
	return { answers, cases };
}
