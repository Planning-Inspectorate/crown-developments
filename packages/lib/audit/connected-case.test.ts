import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CONNECTED_CASE_REFERENCE, toConnectedCaseEntries, withConnectedCaseSuffix } from './connected-case.ts';

describe('connected case audit entries', () => {
	describe('toConnectedCaseEntries', () => {
		it('should copy the entries onto the connected case, with the reference of the case the change was made from', () => {
			const entries = [
				{
					caseId: 'case-1',
					userId: 'user-1',
					action: 'FIELD_UPDATED',
					metadata: { fieldName: 'Description', oldValue: 'Old', newValue: 'New' }
				},
				{ caseId: 'case-1', userId: 'user-1', action: 'FOLDER_CREATED' }
			];

			const result = toConnectedCaseEntries(entries, 'case-2', 'S62A/2026/0000001');

			assert.deepStrictEqual(result, [
				{
					caseId: 'case-2',
					userId: 'user-1',
					action: 'FIELD_UPDATED',
					metadata: {
						fieldName: 'Description',
						oldValue: 'Old',
						newValue: 'New',
						[CONNECTED_CASE_REFERENCE]: 'S62A/2026/0000001'
					}
				},
				{
					caseId: 'case-2',
					userId: 'user-1',
					action: 'FOLDER_CREATED',
					metadata: { [CONNECTED_CASE_REFERENCE]: 'S62A/2026/0000001' }
				}
			]);
		});

		it("should not change the case's own entries", () => {
			const entries = [{ caseId: 'case-1', userId: 'user-1', action: 'FIELD_UPDATED', metadata: { fieldName: 'A' } }];

			toConnectedCaseEntries(entries, 'case-2', 'S62A/2026/0000001');

			assert.deepStrictEqual(entries, [
				{ caseId: 'case-1', userId: 'user-1', action: 'FIELD_UPDATED', metadata: { fieldName: 'A' } }
			]);
		});
	});

	describe('withConnectedCaseSuffix', () => {
		const metadata = { [CONNECTED_CASE_REFERENCE]: 'S62A/2026/0000001/LBC' };

		it('should add the case the change was made from to the end of the details', () => {
			assert.strictEqual(
				withConnectedCaseSuffix('Description was updated from "Old" to "New"', metadata),
				'Description was updated from "Old" to "New" via connected case (S62A/2026/0000001/LBC)'
			);
		});

		it('should keep a closing full stop at the end', () => {
			assert.strictEqual(
				withConnectedCaseSuffix('Bob was added to applicant contact(s).', metadata),
				'Bob was added to applicant contact(s) via connected case (S62A/2026/0000001/LBC).'
			);
		});

		it('should leave the details as they are when the entry was not recorded on a connected case', () => {
			assert.strictEqual(
				withConnectedCaseSuffix('Description was updated', { fieldName: 'x' }),
				'Description was updated'
			);
			assert.strictEqual(withConnectedCaseSuffix('Description was updated', null), 'Description was updated');
			assert.strictEqual(withConnectedCaseSuffix('Description was updated', undefined), 'Description was updated');
		});
	});
});
