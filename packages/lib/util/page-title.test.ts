import { describe, it } from 'node:test';
import assert from 'node:assert';
import { buildTabTitle, SEARCH_RESULTS_TITLE } from './page-title.ts';

describe('page-title', () => {
	describe('buildTabTitle', () => {
		it('should join parts with an en dash separator', () => {
			assert.strictEqual(buildTabTitle('Documents', 'S62A/2026/0000030'), 'Documents – S62A/2026/0000030');
		});
		it('should skip empty, whitespace, false, null and undefined parts', () => {
			assert.strictEqual(
				buildTabTitle(false, '', '  ', null, undefined, 'Documents', 'S62A/2026/0000030'),
				'Documents – S62A/2026/0000030'
			);
		});
		it('should trim parts', () => {
			assert.strictEqual(
				buildTabTitle(' Charlotte Morphet ', 'S62A/2026/0000030'),
				'Charlotte Morphet – S62A/2026/0000030'
			);
		});
		it('should include the search results prefix when provided', () => {
			assert.strictEqual(
				buildTabTitle(true && SEARCH_RESULTS_TITLE, 'All applications'),
				'Search results – All applications'
			);
		});
		it('should return an empty string when there are no parts', () => {
			assert.strictEqual(buildTabTitle(), '');
		});
	});
});
