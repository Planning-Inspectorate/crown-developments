import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { findS62aCaseForView, writeS62aCaseUpdate } from './connected-application.ts';
import { S62A_VIEW_SELECT_INCLUDE } from '../view/constants.ts';

type FindUniqueArgs = { where: { id: string }; include: unknown };

const mockDb = (records: Record<string, Record<string, unknown>>) => {
	const findUnique = mock.fn(async ({ where }: FindUniqueArgs) => records[where.id] ?? null);
	return { db: { s62aCase: { findUnique } } as never, findUnique };
};

describe('connected application', () => {
	describe('findS62aCaseForView', () => {
		const parentCase = {
			id: 'parent-id',
			reference: 'S62A/2026/0000001',
			description: 'Shared description',
			lpaId: 'lpa-1',
			lpaReference: 'LPA/PP',
			linkedParentId: null,
			ParentCase: null,
			ChildCases: [{ id: 'lbc-id', reference: 'S62A/2026/0000001/LBC' }]
		};
		const lbcCase = {
			id: 'lbc-id',
			reference: 'S62A/2026/0000001/LBC',
			description: null,
			lpaId: null,
			lpaReference: 'LPA/LBC',
			linkedParentId: 'parent-id',
			ParentCase: { id: 'parent-id', reference: 'S62A/2026/0000001' },
			ChildCases: []
		};

		it('should return null when the case does not exist', async () => {
			const { db, findUnique } = mockDb({});
			assert.strictEqual(await findS62aCaseForView(db, 'missing-id'), null);
			assert.strictEqual(findUnique.mock.callCount(), 1);
		});

		it('should load a case that is not connected with the view include', async () => {
			const record = { id: 'case-id', description: 'Description', linkedParentId: null };
			const { db, findUnique } = mockDb({ 'case-id': record });
			assert.deepStrictEqual(await findS62aCaseForView(db, 'case-id'), record);
			assert.strictEqual(findUnique.mock.callCount(), 1);
			assert.deepStrictEqual(findUnique.mock.calls[0].arguments[0], {
				include: S62A_VIEW_SELECT_INCLUDE,
				where: { id: 'case-id' }
			});
		});

		it('should not load anything else for the planning permission case', async () => {
			const { db, findUnique } = mockDb({ 'parent-id': parentCase, 'lbc-id': lbcCase });
			assert.deepStrictEqual(await findS62aCaseForView(db, 'parent-id'), parentCase);
			assert.strictEqual(findUnique.mock.callCount(), 1);
		});

		it('should read the shared fields of an LBC case from its parent', async () => {
			const { db, findUnique } = mockDb({ 'parent-id': parentCase, 'lbc-id': lbcCase });
			const result = (await findS62aCaseForView(db, 'lbc-id')) as unknown as Record<string, unknown>;

			assert.strictEqual(findUnique.mock.callCount(), 2);
			assert.deepStrictEqual(findUnique.mock.calls[1].arguments[0], {
				include: S62A_VIEW_SELECT_INCLUDE,
				where: { id: 'parent-id' }
			});
			assert.strictEqual(result.id, 'lbc-id');
			assert.strictEqual(result.reference, 'S62A/2026/0000001/LBC');
			assert.strictEqual(result.description, 'Shared description');
			assert.strictEqual(result.lpaId, 'lpa-1');
			assert.strictEqual(result.lpaReference, 'LPA/LBC');
			assert.deepStrictEqual(result.ParentCase, { id: 'parent-id', reference: 'S62A/2026/0000001' });
		});

		it('should throw when the parent of an LBC case is missing', async () => {
			const { db } = mockDb({ 'lbc-id': lbcCase });
			await assert.rejects(
				() => findS62aCaseForView(db, 'lbc-id'),
				/Connected application parent case parent-id not found for case lbc-id/
			);
		});
	});

	describe('writeS62aCaseUpdate', () => {
		const updatedDate = new Date('2026-12-04T10:00:00Z');

		const mockTx = () => {
			const update = mock.fn(async (args: Prisma.S62aCaseUpdateArgs) => args);
			return { tx: { s62aCase: { update } } as never, update };
		};
		const updateArgs = (update: ReturnType<typeof mockTx>['update']) =>
			update.mock.calls.map((call) => call.arguments[0]);

		it('should save every field to a case that is not connected', async () => {
			const { tx, update } = mockTx();
			await writeS62aCaseUpdate(
				tx,
				{ id: 'case-id', linkedParentId: null },
				{ description: 'New description', lpaReference: 'LPA/1' },
				updatedDate
			);
			assert.deepStrictEqual(updateArgs(update), [
				{ where: { id: 'case-id' }, data: { description: 'New description', lpaReference: 'LPA/1', updatedDate } }
			]);
		});

		it('should save every field to the planning permission case', async () => {
			const { tx, update } = mockTx();
			await writeS62aCaseUpdate(tx, { id: 'parent-id' }, { description: 'New description' }, updatedDate);
			assert.deepStrictEqual(updateArgs(update), [
				{ where: { id: 'parent-id' }, data: { description: 'New description', updatedDate } }
			]);
		});

		it('should save shared fields of an LBC case to its parent, and the rest to the LBC case', async () => {
			const { tx, update } = mockTx();
			await writeS62aCaseUpdate(
				tx,
				{ id: 'lbc-id', linkedParentId: 'parent-id' },
				{ description: 'New description', lpaReference: 'LPA/LBC' },
				updatedDate
			);
			assert.deepStrictEqual(updateArgs(update), [
				{ where: { id: 'lbc-id' }, data: { lpaReference: 'LPA/LBC', updatedDate } },
				{ where: { id: 'parent-id' }, data: { description: 'New description', updatedDate } }
			]);
		});

		it('should only mark the LBC case as updated when only shared fields change', async () => {
			const { tx, update } = mockTx();
			await writeS62aCaseUpdate(
				tx,
				{ id: 'lbc-id', linkedParentId: 'parent-id' },
				{ description: 'New description' },
				updatedDate
			);
			assert.deepStrictEqual(updateArgs(update), [
				{ where: { id: 'lbc-id' }, data: { updatedDate } },
				{ where: { id: 'parent-id' }, data: { description: 'New description', updatedDate } }
			]);
		});

		it('should not touch the parent when only the LBC case own fields change', async () => {
			const { tx, update } = mockTx();
			await writeS62aCaseUpdate(
				tx,
				{ id: 'lbc-id', linkedParentId: 'parent-id' },
				{ lpaReference: 'LPA/LBC' },
				updatedDate
			);
			assert.deepStrictEqual(updateArgs(update), [
				{ where: { id: 'lbc-id' }, data: { lpaReference: 'LPA/LBC', updatedDate } }
			]);
		});

		it('should default the updated date to now', async () => {
			const { tx, update } = mockTx();
			await writeS62aCaseUpdate(tx, { id: 'case-id' }, { lpaReference: 'LPA/1' });
			assert.ok(updateArgs(update)[0].data.updatedDate instanceof Date);
		});
	});
});
