import { isDeepStrictEqual } from 'node:util';
import type { ManageService } from '#service';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import {
	crownDevelopmentOdwInclude,
	mapCrownDevelopmentToOdwSchema,
	type CrownDevelopmentOdwPayload
} from './mappers/crown-development.mapper.ts';

type PublisherService = Pick<ManageService, 'db' | 'logger' | 'odwPublisher'>;

export async function captureCrownDevelopmentCases(
	{ db, logger }: Pick<PublisherService, 'db' | 'logger'>,
	where: Prisma.CrownDevelopmentWhereInput
): Promise<Map<string, CrownDevelopmentOdwPayload> | undefined> {
	try {
		const cases = await db.crownDevelopment.findMany({ where, include: crownDevelopmentOdwInclude });
		return new Map(cases.map((caseData) => [caseData.id, caseData]));
	} catch (error) {
		logger.error({ error }, 'Failed to capture Crown Development state before update');
		return undefined;
	}
}

function comparablePayload(caseData: CrownDevelopmentOdwPayload) {
	return { ...mapCrownDevelopmentToOdwSchema(caseData), updatedDate: null };
}

export async function publishCrownDevelopmentUpdates(
	{ db, logger, odwPublisher }: PublisherService,
	caseIds: Iterable<string>,
	previous?: ReadonlyMap<string, CrownDevelopmentOdwPayload>
): Promise<void> {
	for (const id of new Set(caseIds)) {
		try {
			const caseData = await db.crownDevelopment.findUnique({
				where: { id },
				include: crownDevelopmentOdwInclude
			});
			if (!caseData) {
				throw new Error(`Crown Development case ${id} not found`);
			}
			const before = previous?.get(id);
			if (before && isDeepStrictEqual(comparablePayload(before), comparablePayload(caseData))) {
				continue;
			}
			await odwPublisher.publish('crown-development', caseData, 'update');
		} catch (error) {
			logger.error({ error, id }, 'Failed to publish Crown Development update');
		}
	}
}
