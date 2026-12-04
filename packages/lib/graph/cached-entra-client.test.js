import { describe, it, mock } from 'node:test';
import { buildInitEntraClient, CachedEntraClient, UNKNOWN_USER } from './cached-entra-client.js';
import assert from 'node:assert';

describe('cached-entra-client', () => {
	describe('buildInitEntraClient', () => {
		it('should return null if auth not enabled', () => {
			const initEntraClient = buildInitEntraClient(false, {});
			assert.strictEqual(initEntraClient({}), null);
		});
		it('should return a client if auth enabled', () => {
			const initEntraClient = buildInitEntraClient(true, {});
			let client;
			assert.doesNotThrow(() => {
				client = initEntraClient({
					account: { accessToken: 'token-1' }
				});
			});
			assert.notStrictEqual(client, null);
			assert.strictEqual(typeof client.listAllGroupMembers === 'function', true);
			assert.strictEqual(typeof client.listUsersByIds === 'function', true);
		});
	});

	describe('CachedEntraClient', () => {
		describe('listAllGroupMembers', () => {
			it('should return cached entry if present', async () => {
				const cacheMock = {
					get: mock.fn(() => [1, 2, 3])
				};
				const clientMock = {};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const members = await cacheClient.listAllGroupMembers('group-1');
				assert.strictEqual(cacheMock.get.mock.callCount(), 1);
				assert.deepStrictEqual(members, [1, 2, 3]);
			});
			it('should fetch new value if no cache value', async () => {
				const cacheMock = {
					get: mock.fn(),
					set: mock.fn()
				};
				const clientMock = {
					listAllGroupMembers: mock.fn(() => [5, 6, 7])
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const members = await cacheClient.listAllGroupMembers('group-1');
				assert.deepStrictEqual(members, [5, 6, 7]);
				assert.strictEqual(clientMock.listAllGroupMembers.mock.callCount(), 1);
				assert.strictEqual(cacheMock.get.mock.callCount(), 1);
				assert.strictEqual(cacheMock.set.mock.callCount(), 1);
			});
		});

		describe('listUsersByIds', () => {
			it('should return empty array without calling client for empty input', async () => {
				const cacheMock = {
					get: mock.fn(),
					set: mock.fn()
				};
				const clientMock = {
					listUsersByIds: mock.fn()
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const users = await cacheClient.listUsersByIds([]);

				assert.deepStrictEqual(users, []);
				assert.strictEqual(cacheMock.get.mock.callCount(), 0);
				assert.strictEqual(clientMock.listUsersByIds.mock.callCount(), 0);
			});

			it('should deduplicate user IDs before checking cache or fetching', async () => {
				const user1 = { id: 'user-1', displayName: 'Alice' };
				const cacheMock = {
					get: mock.fn(),
					set: mock.fn()
				};
				const clientMock = {
					listUsersByIds: mock.fn(async () => ({
						users: [user1],
						notFoundIds: [],
						failedIds: []
					}))
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const users = await cacheClient.listUsersByIds(['user-1', 'user-1', 'user-1']);

				assert.deepStrictEqual(users, [user1]);
				assert.strictEqual(cacheMock.get.mock.callCount(), 1);
				assert.strictEqual(clientMock.listUsersByIds.mock.callCount(), 1);
				assert.deepStrictEqual(clientMock.listUsersByIds.mock.calls[0].arguments, [['user-1']]);
			});

			it('should return cached users and cached 404 placeholders without calling client', async () => {
				const cachedUser = { id: 'user-1', displayName: 'Alice' };
				const cacheStore = new Map([
					['entra-user__user-1', cachedUser],
					['entra-user__user-2', null]
				]);
				const cacheMock = {
					get: mock.fn((key) => cacheStore.get(key)),
					set: mock.fn()
				};
				const clientMock = {
					listUsersByIds: mock.fn()
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const users = await cacheClient.listUsersByIds(['user-1', 'user-2']);

				assert.deepStrictEqual(users, [cachedUser, { id: 'user-2', displayName: UNKNOWN_USER }]);
				assert.strictEqual(clientMock.listUsersByIds.mock.callCount(), 0);
				assert.strictEqual(cacheMock.set.mock.callCount(), 0);
			});

			it('should only fetch cache misses and cache fetched users', async () => {
				const cachedUser = { id: 'user-1', displayName: 'Alice' };
				const fetchedUser = { id: 'user-2', displayName: 'Bob' };
				const cacheStore = new Map([['entra-user__user-1', cachedUser]]);
				const cacheMock = {
					get: mock.fn((key) => cacheStore.get(key)),
					set: mock.fn()
				};
				const clientMock = {
					listUsersByIds: mock.fn(async () => ({
						users: [fetchedUser],
						notFoundIds: [],
						failedIds: []
					}))
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const users = await cacheClient.listUsersByIds(['user-1', 'user-2']);

				assert.deepStrictEqual(users, [cachedUser, fetchedUser]);
				assert.strictEqual(clientMock.listUsersByIds.mock.callCount(), 1);
				assert.deepStrictEqual(clientMock.listUsersByIds.mock.calls[0].arguments, [['user-2']]);
				assert.strictEqual(cacheMock.set.mock.callCount(), 1);
				assert.deepStrictEqual(cacheMock.set.mock.calls[0].arguments, ['entra-user__user-2', fetchedUser]);
			});

			it('should negative-cache notFoundIds as null and return placeholders', async () => {
				const cacheMock = {
					get: mock.fn(),
					set: mock.fn()
				};
				const clientMock = {
					listUsersByIds: mock.fn(async () => ({
						users: [],
						notFoundIds: ['user-404'],
						failedIds: []
					}))
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const users = await cacheClient.listUsersByIds(['user-404']);

				assert.deepStrictEqual(users, [{ id: 'user-404', displayName: UNKNOWN_USER }]);
				assert.strictEqual(cacheMock.set.mock.callCount(), 1);
				assert.deepStrictEqual(cacheMock.set.mock.calls[0].arguments, ['entra-user__user-404', null]);
			});

			it('should not cache failedIds and return placeholders', async () => {
				const cacheMock = {
					get: mock.fn(),
					set: mock.fn()
				};
				const clientMock = {
					listUsersByIds: mock.fn(async () => ({
						users: [],
						notFoundIds: [],
						failedIds: ['user-500']
					}))
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const users = await cacheClient.listUsersByIds(['user-500']);

				assert.deepStrictEqual(users, [{ id: 'user-500', displayName: UNKNOWN_USER }]);
				assert.strictEqual(cacheMock.set.mock.callCount(), 0);
			});

			it('should not cache skipped/unhandled IDs and return placeholders', async () => {
				const cacheMock = {
					get: mock.fn(),
					set: mock.fn()
				};
				const clientMock = {
					listUsersByIds: mock.fn(async () => ({
						users: [],
						notFoundIds: [],
						failedIds: []
					}))
				};
				const cacheClient = new CachedEntraClient(clientMock, cacheMock);
				const users = await cacheClient.listUsersByIds(['not-a-valid-uuid']);

				assert.deepStrictEqual(users, [{ id: 'not-a-valid-uuid', displayName: UNKNOWN_USER }]);
				assert.strictEqual(cacheMock.set.mock.callCount(), 0);
			});
		});
	});
});
