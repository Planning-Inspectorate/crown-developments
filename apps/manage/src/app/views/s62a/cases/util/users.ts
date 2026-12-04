import type { UserMap } from '@pins/crowndev-lib/util/entra-groups.ts';

/**
 * Takes a userMap and creates a sorted array of users
 * and prepends an empty option for legacy radio questions that require it.
 */
export function getAndSortLegacyUsers(userMap: UserMap) {
	return [
		{ text: '', value: '' },
		...[...userMap.entries()]
			.sort((a, b) => a[1].localeCompare(b[1]))
			.map(([idpUserId, displayName]) => ({
				text: displayName || idpUserId,
				value: idpUserId
			}))
	];
}
