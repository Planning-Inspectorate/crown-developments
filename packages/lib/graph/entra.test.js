import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { EntraClient, ODATA } from './entra.js';

describe('EntraClient', () => {
	describe('listAllGroupMembers', () => {
		const mockClient = () => {
			return {
				api() {
					return this;
				},
				select() {
					return this;
				},
				top() {
					return this;
				},
				skipToken: mock.fn(() => this),
				get: mock.fn(() => ({ value: [] }))
			};
		};

		it('should call get and return members', async () => {
			const client = mockClient();
			client.get.mock.mockImplementation(() => {
				return {
					value: [{ id: '1', displayName: 'Name', [ODATA.TYPE]: ODATA.USER_TYPE }]
				};
			});
			const entra = new EntraClient(client);
			const members = await entra.listAllGroupMembers('group-1');
			assert.strictEqual(client.get.mock.callCount(), 1);
			assert.strictEqual(members.length, 1);
		});

		it('should return only users not groups', async () => {
			const client = mockClient();
			client.get.mock.mockImplementation(() => {
				return {
					value: [
						{ id: '1', displayName: 'Name 1', [ODATA.TYPE]: ODATA.USER_TYPE },
						{ id: '2', displayName: 'Name 2', [ODATA.TYPE]: ODATA.GROUP_TYPE },
						{ id: '3', displayName: 'Name 3', [ODATA.TYPE]: ODATA.GROUP_TYPE }
					]
				};
			});
			const entra = new EntraClient(client);
			const members = await entra.listAllGroupMembers('group-1');
			assert.strictEqual(client.get.mock.callCount(), 1);
			assert.strictEqual(members.length, 1);
		});

		it('should call get until all members are fetched', async () => {
			const client = mockClient();
			const membersList = Array.from({ length: 20 }, (v, i) => {
				return { id: i, displayName: `Name ${i + 1}`, [ODATA.TYPE]: ODATA.USER_TYPE };
			});
			let index = 0;
			const perPage = 2;

			client.get.mock.mockImplementation(() => {
				const end = (index + 1) * perPage >= membersList.length;
				const value = membersList.slice(index, index + perPage);
				index++;
				return {
					[ODATA.NEXT_LINK]: end ? undefined : `https://example.com?$skipToken=token-${index}`,
					[ODATA.TYPE]: ODATA.USER_TYPE,
					value
				};
			});
			const entra = new EntraClient(client);
			const members = await entra.listAllGroupMembers('group-1');
			assert.strictEqual(client.get.mock.callCount(), 10);
			assert.strictEqual(client.skipToken.mock.callCount(), 9);
			assert.strictEqual(members.length, 20);
		});

		it('should call get a maximum of 10 times', async () => {
			const client = mockClient();
			client.get.mock.mockImplementation(() => {
				return {
					[ODATA.NEXT_LINK]: 'https://example.com?$skipToken=token-1',
					value: [{ id: '1', displayName: 'Name', [ODATA.TYPE]: ODATA.USER_TYPE }]
				};
			});
			const entra = new EntraClient(client);
			await entra.listAllGroupMembers('group-1');
			assert.strictEqual(client.get.mock.callCount(), 10);
		});
	});
	describe('extractSkipToken', () => {
		const tests = [
			{
				name: 'empty',
				link: '',
				token: undefined
			},
			{
				name: 'no params',
				link: 'https://example.com',
				token: undefined
			},
			{
				name: 'lowercase',
				link: 'https://example.com/?$skiptoken=some-token-here',
				token: 'some-token-here'
			},
			{
				name: 'title case',
				link: 'https://example.com/?$skipToken=some-token-here',
				token: 'some-token-here'
			}
		];

		for (const test of tests) {
			it(`should handle ${test.name}`, () => {
				const token = EntraClient.extractSkipToken(test.link);
				assert.strictEqual(token, test.token);
			});
		}
	});
	describe('addUsersAsGuests', () => {
		const mockClient = () => {
			return {
				api() {
					return this;
				},
				filter() {
					return this;
				},
				select() {
					return this;
				},
				get: mock.fn(() => ({ value: [] })),
				post: mock.fn(() => ({ value: [] }))
			};
		};
		it('should skip existing users and not return an inviteRedeemUrl for them', async () => {
			const client = mockClient();
			client.get.mock.mockImplementation(() => {
				return {
					value: [{ id: '123', email: 'user.one@mail.com' }]
				};
			});
			const entra = new EntraClient(client);
			const results = await entra.addUsersAsGuests(['user.one@mail.com'], 'http://www.test.com');
			assert.strictEqual(client.get.mock.callCount(), 1);
			assert.strictEqual(results.length, 1);
			assert.strictEqual(results[0].email, 'user.one@mail.com');
			assert.strictEqual(results[0].inviteRedeemUrl, null);
		});
		it('should invite users that do not exist in Entra and return an inviteRedeemUrl for them', async () => {
			const client = mockClient();
			client.post.mock.mockImplementation(() => {
				return {
					inviteRedeemUrl: 'http://www.test.com/redeem',
					invitedUserEmailAddress: 'user.one@mail.com'
				};
			});
			const entra = new EntraClient(client);
			const results = await entra.addUsersAsGuests(['user.one@mail.com'], 'http://www.test.com');
			assert.strictEqual(client.get.mock.callCount(), 1);
			assert.strictEqual(results.length, 1);
			assert.strictEqual(results[0].email, 'user.one@mail.com');
			assert.strictEqual(results[0].inviteRedeemUrl, 'http://www.test.com/redeem');
		});
		it('should be able to handle an array of mixed existing and non existing users', async () => {
			const client = mockClient();
			client.get.mock.mockImplementationOnce(() => {
				return {
					value: [{ id: '123', email: 'user.one@mail.com' }]
				};
			});
			client.post.mock.mockImplementation(() => {
				return {
					inviteRedeemUrl: 'http://www.test.com/redeem',
					invitedUserEmailAddress: 'user.two@mail.com'
				};
			});
			const entra = new EntraClient(client);
			const results = await entra.addUsersAsGuests(['user.one@mail.com', 'user.two@mail.com'], 'http://www.test.com');
			assert.strictEqual(client.get.mock.callCount(), 2);
			assert.strictEqual(results.length, 2);
			assert.strictEqual(results[0].email, 'user.one@mail.com');
			assert.strictEqual(results[0].inviteRedeemUrl, null);
			assert.strictEqual(results[1].email, 'user.two@mail.com');
			assert.strictEqual(results[1].inviteRedeemUrl, 'http://www.test.com/redeem');
		});
	});
	describe('listUsersByIds', () => {
		const makeUuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

		const mockClient = () => {
			const client = {
				api: mock.fn(() => client),
				post: mock.fn(async () => ({ responses: [] }))
			};
			return client;
		};

		it('should return empty results without calling Graph when given empty or invalid IDs', async () => {
			const client = mockClient();
			const entra = new EntraClient(client);

			const emptyResult = await entra.listUsersByIds([]);
			const invalidResult = await entra.listUsersByIds(['not-a-uuid', '', '12345']);

			assert.deepStrictEqual(emptyResult, { users: [], notFoundIds: [], failedIds: [] });
			assert.deepStrictEqual(invalidResult, { users: [], notFoundIds: [], failedIds: [] });
			assert.strictEqual(client.api.mock.callCount(), 0);
			assert.strictEqual(client.post.mock.callCount(), 0);
		});

		it('should deduplicate valid UUIDs, filter invalid ones, and append (Inactive) to displayName', async () => {
			const id1 = makeUuid(1);
			const id2 = makeUuid(2);
			const client = mockClient();
			client.post.mock.mockImplementation(async () => ({
				responses: [
					{ id: '1', status: 200, body: { id: id1, displayName: 'Alice Smith' } },
					{ id: '2', status: 200, body: { id: id2, displayName: '' } }
				]
			}));

			const entra = new EntraClient(client);
			const result = await entra.listUsersByIds([id1, 'bad-id', id1, id2]);

			assert.strictEqual(client.api.mock.callCount(), 1);
			assert.deepStrictEqual(client.api.mock.calls[0].arguments, ['/$batch']);
			assert.deepStrictEqual(client.post.mock.calls[0].arguments, [
				{
					requests: [
						{ id: '1', method: 'GET', url: `/users/${id1}?$select=id,displayName` },
						{ id: '2', method: 'GET', url: `/users/${id2}?$select=id,displayName` }
					]
				}
			]);
			assert.deepStrictEqual(result, {
				users: [
					{ id: id1, displayName: 'Alice Smith (Inactive)' },
					{ id: id2, displayName: `${id2} (Inactive)` }
				],
				notFoundIds: [],
				failedIds: []
			});
		});

		it('should distinguish 200, 404, and non-404 error statuses by request id', async () => {
			const idOk = makeUuid(1);
			const idNotFound = makeUuid(2);
			const idRateLimited = makeUuid(3);
			const idServerError = makeUuid(4);
			const idMissingBody = makeUuid(5);

			const client = mockClient();
			client.post.mock.mockImplementation(async () => ({
				responses: [
					// Intentionally out of order to verify mapping by batch request id
					{ id: '4', status: 500, body: { error: { message: 'Internal error' } } },
					{ id: '2', status: 404 },
					{ id: '1', status: 200, body: { id: idOk, displayName: 'Bob' } },
					{ id: '3', status: 429 },
					{ id: '5', status: 200, body: {} },
					{ id: '999', status: 200, body: { id: makeUuid(999), displayName: 'Unknown req' } }
				]
			}));

			const entra = new EntraClient(client);
			const result = await entra.listUsersByIds([idOk, idNotFound, idRateLimited, idServerError, idMissingBody]);

			assert.deepStrictEqual(result, {
				users: [{ id: idOk, displayName: 'Bob (Inactive)' }],
				notFoundIds: [idNotFound],
				failedIds: [idServerError, idRateLimited, idMissingBody]
			});
		});

		it('should chunk requests into batches of at most 20', async () => {
			const ids = Array.from({ length: 25 }, (_, i) => makeUuid(i + 1));
			const client = mockClient();
			client.post.mock.mockImplementation(async ({ requests }) => ({
				responses: requests.map((req) => {
					const userId = req.url.match(/\/users\/([^?]+)/)[1];
					return {
						id: req.id,
						status: 200,
						body: { id: userId, displayName: `User ${userId.slice(-2)}` }
					};
				})
			}));

			const entra = new EntraClient(client);
			const result = await entra.listUsersByIds(ids);

			assert.strictEqual(client.post.mock.callCount(), 2);
			assert.strictEqual(client.post.mock.calls[0].arguments[0].requests.length, 20);
			assert.strictEqual(client.post.mock.calls[1].arguments[0].requests.length, 5);
			assert.strictEqual(result.users.length, 25);
			assert.deepStrictEqual(result.notFoundIds, []);
			assert.deepStrictEqual(result.failedIds, []);
		});

		it('should handle missing responses array in batch response', async () => {
			const id1 = makeUuid(1);
			const client = mockClient();
			client.post.mock.mockImplementation(async () => ({}));

			const entra = new EntraClient(client);
			const result = await entra.listUsersByIds([id1]);

			assert.deepStrictEqual(result, { users: [], notFoundIds: [], failedIds: [] });
		});
	});
});
