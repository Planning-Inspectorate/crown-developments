import { describe, it, mock } from 'node:test';
import {
	getEntraGroupMembers,
	getNonEntraGroupUsers,
	buildUserDisplayNameMap,
	getUserDisplayName
} from './entra-groups.ts';
import { UNKNOWN_USER } from '../graph/cached-entra-client.js';
import { mockLogger } from '@planning-inspectorate/core/testing';
import assert from 'node:assert';

describe('entra-groups', () => {
	describe('getEntraGroupMembers', () => {
		it('should return empty if no client', async () => {
			const logger = mockLogger();
			const members = await getEntraGroupMembers({
				logger,
				initClient: () => null,
				session: {},
				groupIds: {}
			});
			assert.strictEqual(members.caseOfficers.length, 0);
			assert.strictEqual(members.inspectors.length, 0);
			assert.strictEqual(logger.warn.mock.callCount(), 1);
		});
		it('should call client if available', async () => {
			const logger = mockLogger();
			const mockClient = {
				listAllGroupMembers: mock.fn(() => [1, 2, 3])
			};
			const members = await getEntraGroupMembers({
				logger,
				initClient: () => mockClient,
				session: {},
				groupIds: {}
			});
			assert.strictEqual(members.caseOfficers.length, 3);
			assert.strictEqual(members.inspectors.length, 3);
			assert.strictEqual(logger.info.mock.callCount(), 1);
		});
		it('should populate members with correct data based on groupId passed', async () => {
			const logger = mockLogger();
			const groupIds = {
				caseOfficers: 'co-group',
				inspectors: 'insp-group',
				s62aInspectors: 's62a-insp-group',
				s62aReaders: 's62a-readers-group',
				s62aPlanningOfficers: 's62a-po-group'
			};
			const byGroup = {
				'co-group': [{ id: '1', displayName: 'Case Officer 1' }],
				'insp-group': [{ id: '2', displayName: 'Inspector 2' }],
				's62a-insp-group': [{ id: '3', displayName: 'S62A Inspector 3' }],
				's62a-readers-group': [{ id: '4', displayName: 'Reader 4' }],
				's62a-po-group': [{ id: '5', displayName: 'Planning Officer 5' }]
			};
			const mockClient = {
				listAllGroupMembers: mock.fn((groupId) => byGroup[groupId] ?? [])
			};
			const members = await getEntraGroupMembers({
				logger,
				initClient: () => mockClient,
				session: {},
				groupIds
			});

			assert.strictEqual(mockClient.listAllGroupMembers.mock.callCount(), 5);
			const calledWith = mockClient.listAllGroupMembers.mock.calls.map((c) => c.arguments[0]);
			assert.deepStrictEqual(calledWith, [
				'co-group',
				'insp-group',
				's62a-insp-group',
				's62a-readers-group',
				's62a-po-group'
			]);
			assert.deepStrictEqual(members.caseOfficers, [{ id: '1', displayName: 'Case Officer 1' }]);
			assert.deepStrictEqual(members.inspectors, [{ id: '2', displayName: 'Inspector 2' }]);
			assert.deepStrictEqual(members.s62aInspectors, [{ id: '3', displayName: 'S62A Inspector 3' }]);
			assert.deepStrictEqual(members.s62aReaders, [{ id: '4', displayName: 'Reader 4' }]);
			assert.deepStrictEqual(members.s62aPlanningOfficers, [{ id: '5', displayName: 'Planning Officer 5' }]);
			// Assessors are a combination of s62aInspectors and s62aReaders
			assert.deepStrictEqual(members.s62aAssessors, [
				{ id: '3', displayName: 'S62A Inspector 3' },
				{ id: '4', displayName: 'Reader 4' }
			]);
		});
		it('should dedup assessor group where user is in both readers and inspector groups', async () => {
			const logger = mockLogger();
			const groupIds = {
				s62aInspectors: 's62a-insp-group',
				s62aReaders: 's62a-readers-group'
			};
			const byGroup = {
				's62a-insp-group': [
					{ id: '3', displayName: 'S62A Inspector 3' },
					{ id: 'shared', displayName: 'Dup' }
				],
				's62a-readers-group': [
					{ id: '4', displayName: 'Reader 4' },
					{ id: 'shared', displayName: 'Dup' }
				]
			};
			const mockClient = {
				listAllGroupMembers: mock.fn((groupId) => byGroup[groupId] ?? [])
			};
			const members = await getEntraGroupMembers({
				logger,
				initClient: () => mockClient,
				session: {},
				groupIds
			});
			assert.strictEqual(members.s62aAssessors.length, 3);
			assert.deepStrictEqual(members.s62aAssessors, [
				{ id: '3', displayName: 'S62A Inspector 3' },
				{ id: 'shared', displayName: 'Dup' },
				{ id: '4', displayName: 'Reader 4' }
			]);
		});
	});

	describe('getNonEntraGroupUsers', () => {
		it('should return null and warn if no client', async () => {
			const logger = mockLogger();
			const result = await getNonEntraGroupUsers({
				logger,
				initClient: () => null,
				session: {},
				userIds: ['user-1']
			});
			assert.strictEqual(result, null);
			assert.strictEqual(logger.warn.mock.callCount(), 1);
		});

		it('should return empty array without calling client when userIds is empty', async () => {
			const logger = mockLogger();
			const mockClient = {
				listUsersByIds: mock.fn()
			};
			const result = await getNonEntraGroupUsers({
				logger,
				initClient: () => mockClient,
				session: {},
				userIds: []
			});
			assert.deepStrictEqual(result, []);
			assert.strictEqual(mockClient.listUsersByIds.mock.callCount(), 0);
			assert.strictEqual(logger.info.mock.callCount(), 0);
		});

		it('should fetch and return users when client succeeds', async () => {
			const logger = mockLogger();
			const expectedUsers = [{ id: 'user-1', displayName: 'Inactive User (Inactive)' }];
			const mockClient = {
				listUsersByIds: mock.fn(async () => expectedUsers)
			};
			const result = await getNonEntraGroupUsers({
				logger,
				initClient: () => mockClient,
				session: {},
				userIds: ['user-1']
			});
			assert.deepStrictEqual(result, expectedUsers);
			assert.strictEqual(mockClient.listUsersByIds.mock.callCount(), 1);
			assert.deepStrictEqual(mockClient.listUsersByIds.mock.calls[0].arguments, [['user-1']]);
			assert.strictEqual(logger.info.mock.callCount(), 1);
		});

		it('should log error and return null if client throws', async () => {
			const logger = mockLogger();
			const mockClient = {
				listUsersByIds: mock.fn(async () => {
					throw new Error('Graph failure');
				})
			};
			const result = await getNonEntraGroupUsers({
				logger,
				initClient: () => mockClient,
				session: {},
				userIds: ['user-1']
			});
			assert.strictEqual(result, null);
			assert.strictEqual(logger.error.mock.callCount(), 1);
		});
	});

	describe('buildUserDisplayNameMap', () => {
		const emptyGroupMembers = (overrides = {}) => ({
			caseOfficers: [],
			inspectors: [],
			s62aInspectors: [],
			s62aReaders: [],
			s62aPlanningOfficers: [],
			...overrides
		});

		it('should map all group members without calling client when all IDs are already resolved', async () => {
			const logger = mockLogger();
			const initClient = mock.fn();
			const groupMembers = emptyGroupMembers({
				caseOfficers: [{ id: '1', displayName: 'Case Officer 1' }],
				inspectors: [{ id: '2', displayName: 'Inspector 2' }],
				s62aInspectors: [{ id: '3', displayName: 'S62A Inspector 3' }],
				s62aReaders: [{ id: '4', displayName: 'Reader 4' }],
				s62aPlanningOfficers: [{ id: '5', displayName: 'Planning Officer 5' }]
			});

			const userMap = await buildUserDisplayNameMap(groupMembers, ['1', '3', '5'], {
				logger,
				initClient,
				session: {}
			});

			assert.strictEqual(initClient.mock.callCount(), 0);
			assert.deepStrictEqual(
				[...userMap.entries()],
				[
					['1', 'Case Officer 1'],
					['2', 'Inspector 2'],
					['3', 'S62A Inspector 3'],
					['4', 'Reader 4'],
					['5', 'Planning Officer 5']
				]
			);
		});

		it('should deduplicate unresolved IDs, look them up, and fall back to UNKNOWN_USER for unreturned IDs', async () => {
			const logger = mockLogger();
			const mockClient = {
				listUsersByIds: mock.fn(async () => [{ id: 'inactive-1', displayName: 'Former User (Inactive)' }])
			};
			const groupMembers = emptyGroupMembers({
				caseOfficers: [{ id: 'active-1', displayName: 'Active User' }]
			});

			const userMap = await buildUserDisplayNameMap(
				groupMembers,
				['active-1', 'inactive-1', 'inactive-1', 'removed-1'],
				{
					logger,
					initClient: () => mockClient,
					session: {}
				}
			);

			assert.strictEqual(mockClient.listUsersByIds.mock.callCount(), 1);
			assert.deepStrictEqual(mockClient.listUsersByIds.mock.calls[0].arguments, [['inactive-1', 'removed-1']]);
			assert.strictEqual(userMap.get('active-1'), 'Active User');
			assert.strictEqual(userMap.get('inactive-1'), 'Former User (Inactive)');
			assert.strictEqual(userMap.get('removed-1'), UNKNOWN_USER);
		});

		it('should fall back to UNKNOWN_USER for unresolved IDs when lookup fails or no client exists', async () => {
			const logger = mockLogger();
			const groupMembers = emptyGroupMembers({
				inspectors: [{ id: 'active-1', displayName: 'Active Inspector' }]
			});

			const userMap = await buildUserDisplayNameMap(groupMembers, ['active-1', 'missing-1', 'missing-2'], {
				logger,
				initClient: () => null,
				session: {}
			});

			assert.strictEqual(userMap.get('active-1'), 'Active Inspector');
			assert.strictEqual(userMap.get('missing-1'), UNKNOWN_USER);
			assert.strictEqual(userMap.get('missing-2'), UNKNOWN_USER);
		});
	});

	describe('getUserDisplayName', () => {
		const userMap = new Map([['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Alice Smith']]);

		it('should return mapped display name when user ID is present', () => {
			assert.strictEqual(getUserDisplayName(userMap, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'Alice Smith');
		});

		it('should return fallback with user ID when user ID is not in map', () => {
			assert.strictEqual(getUserDisplayName(userMap, 'user-2'), UNKNOWN_USER);
			assert.strictEqual(getUserDisplayName(userMap, 'user-2', 'Unassigned'), 'Unassigned');
		});

		it('should return bare fallback when user ID is null, undefined, or empty', () => {
			assert.strictEqual(getUserDisplayName(userMap, null), UNKNOWN_USER);
			assert.strictEqual(getUserDisplayName(userMap, undefined), UNKNOWN_USER);
			assert.strictEqual(getUserDisplayName(userMap, ''), UNKNOWN_USER);
			assert.strictEqual(getUserDisplayName(userMap, null, 'Unassigned'), 'Unassigned');
		});
	});
});
