import type { GroupMember, AuthSession, InitEntraClient } from '@pins/crowndev-lib/graph/types.js';
import type { BaseLogger } from 'pino';
import { REMOVED_USER, UNKNOWN_USER } from '../graph/cached-entra-client.js';
import { isValidUuidFormat } from './uuid.ts';

export interface RequiredEntraGroupIds {
	caseOfficers: string;
	inspectors: string;
	s62aInspectors: string;
	s62aReaders: string;
	s62aPlanningOfficers: string;
}

export type EntraGroupIds = RequiredEntraGroupIds & Record<string, string>;

export type EntraGroupMembers = Record<string, GroupMember[]>;

export interface GetEntraGroupMembersOptions {
	logger: BaseLogger;
	initClient: InitEntraClient;
	session: AuthSession;
	groupIds: EntraGroupIds;
}

export interface GetNonEntraGroupUsersOptions {
	logger: BaseLogger;
	initClient: InitEntraClient;
	session: AuthSession;
	userIds: string[];
}

export interface UserDetails {
	id: string;
	displayName: string;
}

export type UserMap = Map<string, string>;

/**
 * Get the members of the Entra groups, using the provided client initializer and group IDs.
 * If no client can be initialized, returns empty arrays.
 */
export async function getEntraGroupMembers({
	logger,
	initClient,
	session,
	groupIds
}: {
	logger: BaseLogger;
	initClient: InitEntraClient;
	session: AuthSession;
	groupIds: EntraGroupIds;
}): Promise<EntraGroupMembers> {
	const members: EntraGroupMembers = {
		caseOfficers: [],
		inspectors: [],
		s62aInspectors: [],
		s62aReaders: [],
		s62aAssessors: [],
		s62aPlanningOfficers: []
	};
	const client = initClient(session);
	if (!client) {
		logger.warn('skipping entra group members, no Entra client');
		return members;
	}
	const [caseOfficers, inspectors, s62aInspectors, readers, planningOfficers] = await Promise.all([
		client.listAllGroupMembers(groupIds.caseOfficers),
		client.listAllGroupMembers(groupIds.inspectors),
		client.listAllGroupMembers(groupIds.s62aInspectors),
		client.listAllGroupMembers(groupIds.s62aReaders),
		client.listAllGroupMembers(groupIds.s62aPlanningOfficers)
	]);
	members.caseOfficers = caseOfficers;
	members.inspectors = inspectors;
	members.s62aInspectors = s62aInspectors;
	members.s62aReaders = readers;
	members.s62aPlanningOfficers = planningOfficers;
	members.s62aAssessors = [...new Map([...s62aInspectors, ...readers].map((member) => [member.id, member])).values()];
	const totalMembers = new Set(
		Object.values(members)
			.flat()
			.map((member) => member.id)
	).size;
	logger.info({ totalMembers }, 'got group members');

	return members;
}

/**
 * Gets user details for a list of user IDs, used to find users that are not in any of the Entra groups.
 */
export async function getNonEntraGroupUsers({
	logger,
	initClient,
	session,
	userIds
}: GetNonEntraGroupUsersOptions): Promise<UserDetails[] | null> {
	const client = initClient(session);
	if (!client) {
		logger.warn('skipping inactive user lookup, no Entra client');
		return null;
	}
	if (!userIds.length) {
		return [];
	}

	try {
		const users = await client.listUsersByIds(userIds);
		logger.info({ count: users.length }, 'fetched inactive users from graph');
		return users;
	} catch (error) {
		logger.error({ error }, 'failed to fetch inactive users from graph');
		return null;
	}
}

export async function buildUserDisplayNameMap(
	groupMembers: EntraGroupMembers,
	missingUserIds: string[],
	opts: {
		logger: BaseLogger;
		initClient: InitEntraClient;
		session: AuthSession;
	}
): Promise<Map<string, string>> {
	const allUsers = [
		...groupMembers.caseOfficers,
		...groupMembers.inspectors,
		...groupMembers.s62aInspectors,
		...groupMembers.s62aReaders,
		...groupMembers.s62aPlanningOfficers
	];

	const userMap = new Map(allUsers.map((member) => [member.id, member.displayName]));
	const unresolvedIds = [...new Set(missingUserIds)].filter((id) => !userMap.has(id));

	if (!unresolvedIds.length) {
		return userMap;
	}

	const lookupResult = await getNonEntraGroupUsers({
		logger: opts.logger,
		initClient: opts.initClient,
		session: opts.session,
		userIds: unresolvedIds
	});

	if (lookupResult === null) {
		// Lookup could not be attempted or failed (no client / Graph error).
		// Fall back to UNKNOWN_USER to avoid false "removed" reports.
		for (const id of unresolvedIds) {
			userMap.set(id, UNKNOWN_USER);
		}
		return userMap;
	}

	for (const user of lookupResult) {
		userMap.set(user.id, user.displayName);
	}

	// Lookup succeeded - any IDs still unresolved here were confirmed
	// not found by Entra, so a valid-format UUID is genuinely removed.
	for (const id of unresolvedIds) {
		if (userMap.has(id)) continue;
		userMap.set(id, isValidUuidFormat(id) ? REMOVED_USER : UNKNOWN_USER);
	}
	return userMap;
}

/**
 * Gets a user's display name from the user map, with a fallback
 * return REMOVED_USER for valid UUIDs that aren't found,
 *  or UNKNOWN_USER for invalid/missing IDs.
 */
export function getUserDisplayName(
	userMap: UserMap,
	userId: string | null | undefined,
	fallback = UNKNOWN_USER
): string {
	if (!userId || !isValidUuidFormat(userId)) {
		return fallback;
	}
	return userMap.get(userId) ?? REMOVED_USER;
}
