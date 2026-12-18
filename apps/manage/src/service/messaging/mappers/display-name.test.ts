import { describe, it } from 'node:test';
import assert from 'node:assert';
import { formatIdToDisplayName, formatNullableIdToDisplayName } from './display-name.ts';

const VALUES = [
	{ id: 'first', displayName: 'First' },
	{ id: 'second', displayName: 'Second' }
] as const;

describe('display-name', () => {
	describe('formatIdToDisplayName', () => {
		for (const { id, displayName } of VALUES) {
			it(`should map "${id}" to "${displayName}"`, () => {
				assert.strictEqual(formatIdToDisplayName(id, VALUES, 'someId'), displayName);
			});
		}

		it('should throw for an unknown id, naming the field', () => {
			assert.throws(() => formatIdToDisplayName('bogus', VALUES, 'someId'), {
				message: 'Unknown someId: bogus'
			});
		});

		it('should throw for an empty list', () => {
			assert.throws(() => formatIdToDisplayName('first', [], 'someId'), {
				message: 'Unknown someId: first'
			});
		});

		it('should match ids exactly', () => {
			assert.throws(() => formatIdToDisplayName('FIRST', VALUES, 'someId'), {
				message: 'Unknown someId: FIRST'
			});
		});
	});

	describe('formatNullableIdToDisplayName', () => {
		it('should map null to null', () => {
			assert.strictEqual(formatNullableIdToDisplayName(null, VALUES, 'someId'), null);
		});

		for (const { id, displayName } of VALUES) {
			it(`should map "${id}" to "${displayName}"`, () => {
				assert.strictEqual(formatNullableIdToDisplayName(id, VALUES, 'someId'), displayName);
			});
		}

		it('should throw for an unknown id, naming the field', () => {
			assert.throws(() => formatNullableIdToDisplayName('bogus', VALUES, 'someId'), {
				message: 'Unknown someId: bogus'
			});
		});
	});
});
