import type { Prisma, PrismaClient } from '@pins/crowndev-database/src/client/client.ts';
import { isConnectedLbcCase, mergeSharedFieldsFromParent, splitUpdateForConnectedCase } from './linked-case-fields.ts';
import { S62A_VIEW_SELECT_INCLUDE } from '../view/constants.ts';
import type { S62aCaseDbModel } from '../view/view-model.ts';

type S62aCaseDb = Pick<PrismaClient, 's62aCase'>;

/**
 * Loads a case for the case details page.
 *
 * For the LBC case of a connected application, the shared fields are stored on its parent
 * (the planning permission case), so they're read from there.
 */
export async function findS62aCaseForView(db: S62aCaseDb, id: string): Promise<S62aCaseDbModel | null> {
	const s62aCase = await db.s62aCase.findUnique({
		include: S62A_VIEW_SELECT_INCLUDE,
		where: { id }
	});

	if (!s62aCase || !isConnectedLbcCase(s62aCase) || !s62aCase.linkedParentId) {
		return s62aCase;
	}

	const parentCase = await db.s62aCase.findUnique({
		include: S62A_VIEW_SELECT_INCLUDE,
		where: { id: s62aCase.linkedParentId }
	});

	if (!parentCase) {
		throw new Error(`Connected application parent case ${s62aCase.linkedParentId} not found for case ${id}`);
	}

	return mergeSharedFieldsFromParent(s62aCase, parentCase);
}

/**
 * Saves an update to a case.
 *
 * For the LBC case of a connected application, changes to shared fields are written to its
 * parent (the planning permission case), where they're stored, and the rest to the LBC case.
 * Both cases get a new updated date when they change.
 */
export async function writeS62aCaseUpdate(
	tx: Pick<Prisma.TransactionClient, 's62aCase'>,
	s62aCase: { id: string; linkedParentId?: string | null },
	updateInput: Prisma.S62aCaseUpdateInput,
	updatedDate: Date = new Date()
): Promise<void> {
	if (!isConnectedLbcCase(s62aCase) || !s62aCase.linkedParentId) {
		await tx.s62aCase.update({
			where: { id: s62aCase.id },
			data: { ...updateInput, updatedDate }
		});
		return;
	}

	const { own, shared } = splitUpdateForConnectedCase(updateInput);

	// The LBC case is the one being edited, so it's always marked as updated
	await tx.s62aCase.update({
		where: { id: s62aCase.id },
		data: { ...own, updatedDate }
	});

	if (Object.keys(shared).length > 0) {
		await tx.s62aCase.update({
			where: { id: s62aCase.linkedParentId },
			data: { ...shared, updatedDate }
		});
	}
}
