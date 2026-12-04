import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getAndSortLegacyUsers } from './users.ts';

describe('getAndSortLegacyUsers', () => {
	it('should return only the empty option when userMap is empty', () => {
		const result = getAndSortLegacyUsers(new Map());
		assert.deepStrictEqual(result, [{ text: '', value: '' }]);
	});

	it('should prepend an empty option and sort users alphabetically by display name', () => {
		const userMap = new Map([
			['user-3', 'Charlie'],
			['user-1', 'Alice'],
			['user-2', 'Bob']
		]);

		const result = getAndSortLegacyUsers(userMap);

		assert.deepStrictEqual(result, [
			{ text: '', value: '' },
			{ text: 'Alice', value: 'user-1' },
			{ text: 'Bob', value: 'user-2' },
			{ text: 'Charlie', value: 'user-3' }
		]);
	});

	it('should fall back to user ID as text when display name is empty', () => {
		const userMap = new Map([
			['user-2', 'Bob'],
			['user-1', '']
		]);

		const result = getAndSortLegacyUsers(userMap);

		assert.deepStrictEqual(result, [
			{ text: '', value: '' },
			{ text: 'user-1', value: 'user-1' },
			{ text: 'Bob', value: 'user-2' }
		]);
	});
});
