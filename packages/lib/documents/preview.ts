/**
 * Mime types that can be "previewed", i.e. viewed in the browser.
 * Other files are downloaded instead.
 */
export const PREVIEW_MIME_TYPES: readonly string[] = Object.freeze([
	'image/png',
	'image/jpeg',
	'application/pdf',
	'image/gif',
	'image/bmp'
]);

/**
 * Whether a file with this mime type can be viewed in the browser
 */
export function isPreviewableMimeType(mimeType: string | null | undefined): boolean {
	return typeof mimeType === 'string' && PREVIEW_MIME_TYPES.includes(mimeType);
}
