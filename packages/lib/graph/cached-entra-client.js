import { Client } from '@microsoft/microsoft-graph-client';
import { EntraClient } from './entra.js';
import { isValidUuidFormat } from '../util/uuid.ts';

const CACHE_PREFIX = 'entra-group__';
const USER_CACHE_PREFIX = 'entra-user__';

export const UNKNOWN_USER = 'Unknown user';
export const REMOVED_USER = 'Removed user';

/**
 * @typedef {import('../util/map-cache.js').MapCache} MapCache
 */

/**
 * @param {boolean} authEnabled
 * @param {MapCache} cache
 * @returns {import('./types.js').InitEntraClient}
 */
export function buildInitEntraClient(authEnabled, cache) {
	return (session) => {
		if (!authEnabled) {
			return null;
		}
		const accessToken = session.account?.accessToken;

		const client = Client.initWithMiddleware({
			authProvider: {
				getAccessToken() {
					return accessToken;
				}
			}
		});
		const entraClient = new EntraClient(client);
		return new CachedEntraClient(entraClient, cache);
	};
}

/**
 * Wraps the EntraClient with a cache
 */
export class CachedEntraClient {
	/** @type {EntraClient} */
	#client;
	/** @type {MapCache} */
	#cache;

	/**
	 *
	 * @param {EntraClient} client
	 * @param {MapCache} cache
	 */
	constructor(client, cache) {
		this.#client = client;
		this.#cache = cache;
	}

	/**
	 * Fetch all group members - direct and indirect - of an Entra group, up to a maximum of 5000
	 *
	 * @param {string} groupId
	 * @returns {Promise<import('./types.js').GroupMember[]>}
	 */
	async listAllGroupMembers(groupId) {
		const key = CACHE_PREFIX + groupId;
		let members = this.#cache.get(key);
		if (members) {
			return members;
		}
		members = await this.#client.listAllGroupMembers(groupId);
		this.#cache.set(key, members);
		return members;
	}

	/**
	 * @param {string[]} userIds
	 * @returns {Promise<{ id: string, displayName: string }[]>}
	 */
	async listUsersByIds(userIds) {
		const uniqueIds = [...new Set(userIds)];
		const users = [];
		const misses = [];

		for (const id of uniqueIds) {
			const key = USER_CACHE_PREFIX + id;
			const cached = this.#cache.get(key);
			if (cached === undefined) {
				// Not in cache or expired - need to fetch
				misses.push(id);
			} else if (cached === null) {
				// Cached 404 - return placeholder
				users.push({ id, displayName: isValidUuidFormat(id) ? REMOVED_USER : UNKNOWN_USER });
			} else {
				// Found in cache
				users.push(cached);
			}
		}

		if (misses.length) {
			const { users: fetched, notFoundIds, failedIds } = await this.#client.listUsersByIds(misses);

			for (const user of fetched) {
				this.#cache.set(USER_CACHE_PREFIX + user.id, user);
				users.push(user);
			}

			for (const id of notFoundIds) {
				// Graph confirmed this user doesn't exist - safe to negative-cache
				this.#cache.set(USER_CACHE_PREFIX + id, null);
				users.push({ id, displayName: isValidUuidFormat(id) ? REMOVED_USER : UNKNOWN_USER });
			}

			for (const id of failedIds) {
				// Transient/auth/rate-limit failure - do NOT cache (so it's retried later),
				// and don't claim the user was "removed" based on an inconclusive result
				users.push({ id, displayName: UNKNOWN_USER });
			}

			// IDs skipped entirely before even reaching Graph (e.g. invalid UUID format)
			const handledIds = new Set([...fetched.map((u) => u.id), ...notFoundIds, ...failedIds]);
			for (const id of misses) {
				if (!handledIds.has(id)) {
					users.push({ id, displayName: UNKNOWN_USER });
				}
			}
		}
		return users;
	}
}
