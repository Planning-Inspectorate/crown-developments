import { expect, test, type Page } from '@playwright/test';
import { PageManager } from '../../page-objects/page-manager.index.ts';
import { CHECK_ANSWERS } from '../../page-strings/create-case.strings.ts';
import type { CreateCaseJourney } from '../../types/create-case-journey.type.ts';
import type { CheckYourAnswersAction } from '../../types/component-types/check-answers.type.ts';
import { CreateCaseUtility } from './create-case.utility.ts';
import { checkAnswers, expectedSummaryRows } from './check-answers.utility.ts';

export async function startAnswerEdits(page: Page, journey: CreateCaseJourney) {
	const manager = new PageManager(page);
	const answers = await new CreateCaseUtility(page).createCase(journey, {
		fullValidation: false,
		validateCheckAnswers: true
	});
	if (!answers.site) throw new Error('Expected a completed site section');
	const site = answers.site;
	let route = journey;
	const verify = () => checkAnswers(manager, route, answers, true);
	const question = async (path: string) => {
		await expect(page).toHaveURL((url) => url.pathname === path);
		await expect(page.locator('main h1')).toBeVisible();
	};
	const open = async (id: keyof typeof CHECK_ANSWERS.rows, action: CheckYourAnswersAction) => {
		const { key, question: slug } = CHECK_ANSWERS.rows[id];
		await test.step(action + ' ' + key, async () => {
			await manager.checkAnswers.actions.clickCheckYourAnswersAction(key, action, {
				actionHrefContains: CHECK_ANSWERS.questions + slug
			});
			await question(CHECK_ANSWERS.questions + slug);
		});
	};
	// Only advance from a known question, never from the final submission page.
	const next = async (id: keyof typeof CHECK_ANSWERS.rows) => {
		await question(CHECK_ANSWERS.questions + CHECK_ANSWERS.rows[id].question);
		await manager.common.actions.clickActionButton('continue');
	};
	// The service follows the remaining questions after an edit. Leave their saved inputs untouched.
	const finish = async (id: keyof typeof CHECK_ANSWERS.rows, updatedRoute: CreateCaseJourney = route) => {
		route = updatedRoute;
		const rows = expectedSummaryRows(route, answers);
		const first = rows.findIndex((r) => r.key === CHECK_ANSWERS.rows[id].key);
		if (first < 0) throw new Error('Question missing from updated route: ' + id);
		await test.step('Continue from ' + rows[first].key + ' and verify the entire summary', async () => {
			for (const row of rows.slice(first)) {
				await question(row.path);
				await manager.common.actions.clickActionButton('continue');
			}
			await verify();
		});
	};
	const clearApplicantContact = async () => {
		const contacts = answers.applicantContacts;
		if (route.hasAgent !== 'yes' || contacts?.length !== 1) throw new Error('Expected one optional applicant contact');
		await open('applicantContacts', 'Change');
		const list = manager.checkApplicantContactDetails;
		await list.checkDetails.actions.clickAction('remove', 1);
		const main = page.getByRole('main');
		await expect(main).toContainText(contacts[0].email);
		await main.getByRole('button', { name: 'Remove applicant contact', exact: true }).click();
		await list.assertions.isPageDisplayed({ optional: true, state: 'withoutDetails' });
		answers.applicantContacts = [];
		await finish('applicantContacts');
	};
	return { manager, answers, site, open, next, finish, verify, clearApplicantContact };
}
