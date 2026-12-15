import { addYears, isAfter, isValid } from 'date-fns';
import type { Prisma, PrismaClient } from '@pins/crowndev-database/src/client/client.ts';

/**
 * Application status for clarity and readability
 */
export const APPLICATION_PUBLISH_STATUS = {
	ACTIVE: 'active',
	WITHDRAWN: 'withdrawn',
	EXPIRED: 'expired'
} as const;

export type ApplicationPublishStatus = (typeof APPLICATION_PUBLISH_STATUS)[keyof typeof APPLICATION_PUBLISH_STATUS];

/**
 * Is the application expired?
 */
export function isExpired(status: ApplicationPublishStatus | undefined) {
	return status === APPLICATION_PUBLISH_STATUS.EXPIRED;
}

/**
 * Is the application withdrawn or expired?
 */
export function isWithdrawnOrExpired(status: ApplicationPublishStatus | undefined) {
	return status === APPLICATION_PUBLISH_STATUS.WITHDRAWN || status === APPLICATION_PUBLISH_STATUS.EXPIRED;
}

/**
 * Determine application status based on withdrawnDate and expiry
 */
export function getApplicationStatus(withdrawnDate: Date | null | undefined): ApplicationPublishStatus {
	const now = new Date();
	if (!withdrawnDate || !isValid(withdrawnDate)) {
		return APPLICATION_PUBLISH_STATUS.ACTIVE;
	}
	if (isAfter(withdrawnDate, now)) {
		return APPLICATION_PUBLISH_STATUS.ACTIVE;
	}
	const expired = isAfter(now, addYears(withdrawnDate, 1));
	return expired ? APPLICATION_PUBLISH_STATUS.EXPIRED : APPLICATION_PUBLISH_STATUS.WITHDRAWN;
}

/**
 * Fetch a published application by ID, ensuring it has a publishDate in the past and including withdrawnDate for status checks.
 */
export async function fetchPublishedApplication({
	db,
	id,
	args = {}
}: {
	db: PrismaClient;
	id: string;
	args?: Partial<Prisma.CrownDevelopmentFindUniqueArgs>;
}) {
	const normalisedArgs: Prisma.CrownDevelopmentFindUniqueArgs = {
		...args,
		where: args.where ?? { id }
	};
	normalisedArgs.where.id = id;
	const now = new Date();
	normalisedArgs.where.publishDate = { lte: now };

	if (normalisedArgs.select) {
		normalisedArgs.select = { ...normalisedArgs.select, withdrawnDate: true };
	}
	return db.crownDevelopment.findUnique(normalisedArgs);
}

export async function fetchPublishedS62aApplication({
	db,
	id,
	args = {}
}: {
	db: PrismaClient;
	id: string;
	args?: Partial<Prisma.S62aCaseFindUniqueArgs>;
}) {
	const normalisedArgs: Prisma.S62aCaseFindUniqueArgs = {
		...args,
		where: args.where ?? { id }
	};

	normalisedArgs.where.id = id;
	const now = new Date();

	normalisedArgs.where.S62aDates = {
		...(normalisedArgs.where.S62aDates || {}),
		publishDate: { lte: now }
	} as Prisma.S62aDatesWhereInput;

	// Exclude cases already published on the legacy GOV.UK service. The flag is nullable, so null is
	// matched explicitly: `NOT: { publishedToLegacyGovUk: true }` would also drop the null rows.
	// Appended to AND so any caller-supplied AND or OR is kept rather than overwritten.
	const existingAnd = normalisedArgs.where.AND ?? [];
	normalisedArgs.where.AND = [
		...(Array.isArray(existingAnd) ? existingAnd : [existingAnd]),
		{ OR: [{ publishedToLegacyGovUk: false }, { publishedToLegacyGovUk: null }] }
	];

	// The withdrawn date is needed for the application status. It's in the shared details' S62aSharedDates.
	if (normalisedArgs.select) {
		const existingSharedDetails = normalisedArgs.select.SharedDetails;
		const existingSharedDetailsSelect = typeof existingSharedDetails === 'object' ? existingSharedDetails.select : {};
		const existingSharedDates = existingSharedDetailsSelect?.S62aSharedDates;
		const existingSharedDatesSelect = typeof existingSharedDates === 'object' ? existingSharedDates.select : {};

		normalisedArgs.select = {
			...normalisedArgs.select,
			SharedDetails: {
				select: {
					...existingSharedDetailsSelect,
					// `true` already selects every date, including the withdrawn date
					S62aSharedDates:
						existingSharedDates === true ? true : { select: { ...existingSharedDatesSelect, withdrawnDate: true } }
				}
			}
		};
	} else {
		const existingSharedDetails = normalisedArgs.include?.SharedDetails;
		const existingSharedDetailsInclude = typeof existingSharedDetails === 'object' ? existingSharedDetails.include : {};

		normalisedArgs.include = {
			...normalisedArgs.include,
			S62aDates: true,
			SharedDetails: {
				include: {
					...existingSharedDetailsInclude,
					S62aSharedDates: true
				}
			}
		};
	}

	return db.s62aCase.findUnique(normalisedArgs);
}
