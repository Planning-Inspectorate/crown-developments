import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPreviewableMimeType, PREVIEW_MIME_TYPES } from './preview.ts';

describe('preview', () => {
	describe('isPreviewableMimeType', () => {
		for (const mimeType of ['image/png', 'image/jpeg', 'application/pdf', 'image/gif', 'image/bmp']) {
			it(`should return true for ${mimeType}`, () => {
				assert.strictEqual(isPreviewableMimeType(mimeType), true);
			});
		}
		for (const mimeType of [
			'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'text/plain',
			'image/tiff',
			'application/zip'
		]) {
			it(`should return false for ${mimeType}`, () => {
				assert.strictEqual(isPreviewableMimeType(mimeType), false);
			});
		}
		it('should return false for a missing mime type', () => {
			assert.strictEqual(isPreviewableMimeType(null), false);
			assert.strictEqual(isPreviewableMimeType(undefined), false);
			assert.strictEqual(isPreviewableMimeType(''), false);
		});
	});

	it('should not allow the list to be changed', () => {
		assert.throws(() => (PREVIEW_MIME_TYPES as string[]).push('text/plain'));
	});
});
