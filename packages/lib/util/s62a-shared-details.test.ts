import { describe, it } from 'node:test';
import assert from 'node:assert';
import { flattenSharedDetails } from './s62a-shared-details.ts';

describe('flattenSharedDetails', () => {
	const s62aCase = {
		id: 'case-1',
		reference: 'S62A/2026/0000001',
		SharedDetails: {
			id: 'shared-details-1',
			description: 'Shared description',
			S62aSharedDates: { decisionDate: new Date('2026-05-01T00:00:00Z') }
		}
	};

	it('puts the shared details alongside the case fields', () => {
		const result = flattenSharedDetails(s62aCase);

		assert.strictEqual(result.reference, 'S62A/2026/0000001');
		assert.strictEqual(result.description, 'Shared description');
		assert.deepStrictEqual(result.S62aSharedDates, { decisionDate: new Date('2026-05-01T00:00:00Z') });
		assert.strictEqual('SharedDetails' in result, false);
	});

	it("keeps the case's id rather than the shared details' id", () => {
		const result = flattenSharedDetails(s62aCase);

		assert.strictEqual(result.id, 'case-1');
	});

	it('does not change the case passed in', () => {
		flattenSharedDetails(s62aCase);

		assert.strictEqual(s62aCase.SharedDetails.id, 'shared-details-1');
		assert.strictEqual(s62aCase.id, 'case-1');
	});
});
