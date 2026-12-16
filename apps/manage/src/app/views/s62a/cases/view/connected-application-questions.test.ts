import { describe, it } from 'node:test';
import assert from 'node:assert';
import { BOOLEAN_OPTIONS } from '@planning-inspectorate/dynamic-forms';
import type { EntraGroupMembers } from '@pins/crowndev-lib/util/entra-groups.ts';
import { APPLICATION_SUB_TYPE_ID, APPLICATION_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { PRE_APPLICATION_OR_APPLICATION_ID } from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { getQuestions } from './questions.ts';
import type { S62aCaseViewModel } from './view-model.ts';

type SummaryRow = { key: string; value: string; action?: { href: string } };
type QuestionLike = {
	formatAnswerForSummary: (sectionSegment: string, journey: unknown, answer: unknown) => SummaryRow[];
};

const groupMembers = new Proxy({}, { get: () => [] }) as unknown as EntraGroupMembers;

const connectedCase = (subTypeId: string, connectedApplicationId: string, connectedApplication: string) =>
	({
		id: 'case-1',
		reference: 'S62A/2026/0000001',
		typeId: APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT,
		subTypeId,
		connectedApplicationId,
		connectedApplication,
		applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
	}) as S62aCaseViewModel;

const summaryRow = (answers: S62aCaseViewModel, questionName: string): SummaryRow => {
	const questions = getQuestions(answers, { groupMembers, userMap: new Map() }) as unknown as Record<
		string,
		QuestionLike
	>;
	const question = questions[questionName];
	assert.ok(question, `${questionName} question should exist`);
	const journey = {
		response: { answers },
		getCurrentQuestionUrl: (section: string, fieldName: string) => `/s62a/cases/case-1/${section}/${fieldName}`
	};
	const fieldName = (question as unknown as { fieldName: string }).fieldName;
	const [row] = question.formatAnswerForSummary('overview', journey, answers[fieldName as keyof S62aCaseViewModel]);
	return row;
};

describe('connected application questions', () => {
	const planningCase = connectedCase(APPLICATION_SUB_TYPE_ID.PLANNING_PERMISSION, 'case-2', 'S62A/2026/0000001/LBC');
	const lbcCase = connectedCase(APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT, 'case-1', 'S62A/2026/0000001');

	for (const [name, answers, subTypeLabel] of [
		['planning permission', planningCase, 'Planning permission'],
		['LBC', lbcCase, 'Listed building consent (LBC)']
	] as const) {
		describe(`on the ${name} case`, () => {
			it('should show the sub type by its name, not its id', () => {
				const row = summaryRow(answers, 'applicationSubType');
				assert.strictEqual(row.key, 'Application subtype');
				assert.strictEqual(row.value, subTypeLabel);
			});

			it('should link to the other case as the connected application, opening in a new tab', () => {
				const row = summaryRow(answers, 'connectedApplication');
				assert.strictEqual(row.key, 'Connected application');
				assert.match(row.value, new RegExp(`href="/s62a/cases/${answers.connectedApplicationId}"`));
				assert.match(row.value, /target="_blank"/);
				assert.match(row.value, /S62A\/<wbr>?2026/);
			});

			it('should have no Edit link on the application type, sub type or connected application', () => {
				for (const questionName of ['applicationType', 'applicationSubType', 'connectedApplication']) {
					assert.strictEqual(summaryRow(answers, questionName).action, undefined, questionName);
				}
			});
		});
	}

	describe('fee amount', () => {
		it("should show 'N/A' with no action on the LBC case", () => {
			const row = summaryRow({ ...lbcCase, hasApplicationFee: BOOLEAN_OPTIONS.NO }, 'hasApplicationFee');
			assert.strictEqual(row.key, 'Fee amount');
			assert.strictEqual(row.value, 'N/A');
			assert.strictEqual(row.action, undefined);
		});

		it("should show 'N/A' on the LBC case even if a fee amount is stored", () => {
			const row = summaryRow(
				{ ...lbcCase, hasApplicationFee: BOOLEAN_OPTIONS.NO, applicationFee: 1000 },
				'hasApplicationFee'
			);
			assert.strictEqual(row.value, 'N/A');
		});

		it('should still be editable on the planning permission case', () => {
			const row = summaryRow(
				{ ...planningCase, hasApplicationFee: BOOLEAN_OPTIONS.YES, applicationFee: 1000 },
				'hasApplicationFee'
			);
			assert.strictEqual(row.value, '£1,000.00');
			assert.ok(row.action?.href);
		});

		it('should still be editable on a case that is not connected', () => {
			const row = summaryRow(
				{
					...planningCase,
					typeId: APPLICATION_TYPE_ID.PLANNING_PERMISSION,
					subTypeId: null,
					connectedApplicationId: undefined,
					connectedApplication: undefined,
					hasApplicationFee: BOOLEAN_OPTIONS.NO
				},
				'hasApplicationFee'
			);
			assert.strictEqual(row.value, 'N/A');
			assert.ok(row.action?.href);
		});
	});
});
