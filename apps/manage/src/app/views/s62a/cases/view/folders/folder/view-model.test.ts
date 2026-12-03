import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createDocumentsViewModel, type DocumentWithJoins } from './view-model.ts';

type MockDocumentOverrides = Omit<Partial<DocumentWithJoins>, 'Folder' | 'DocumentCategory'> & {
	Folder?: Partial<DocumentWithJoins['Folder']>;
	DocumentCategory?: Partial<NonNullable<DocumentWithJoins['DocumentCategory']>> | null;
};

describe('createDocumentsViewModel', () => {
	const mockPreviewMimeTypes = ['application/pdf', 'image/jpeg'];
	const mockServiceLive = { isS62APortalLive: true } as any;
	const mockServiceNotLive = { isS62APortalLive: false } as any;

	const createMockDoc = (overrides: MockDocumentOverrides = {}): DocumentWithJoins => {
		return {
			id: 'doc-123',
			fileName: 'site-plan.pdf',
			size: BigInt(1048576),
			mimeType: 'application/pdf',
			uploadedDate: new Date('2024-05-10T10:00:00Z'),
			s62aCaseId: 'case-123',
			folderId: 'folder-1',
			Folder: {
				id: 'folder-1',
				displayName: 'Planning Documents'
			},
			DocumentCategory: null,
			...overrides
		} as unknown as DocumentWithJoins;
	};

	it('returns an empty array when given no documents', () => {
		const result = createDocumentsViewModel(mockServiceLive, [], mockPreviewMimeTypes);
		assert.deepStrictEqual(result, []);
	});

	it('maps document properties correctly to the view model (Unpublished default)', () => {
		const docs = [createMockDoc()];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		assert.strictEqual(result.length, 1);
		const vm = result[0];

		assert.strictEqual(vm.id, 'doc-123');
		assert.strictEqual(vm.fileName, 'site-plan.pdf');
		assert.strictEqual(vm.fileType, 'PDF');
		assert.strictEqual(vm.sizeSort, 1048576);
		assert.strictEqual(vm.date, '10 May 2024');
		assert.strictEqual(vm.dateSort, new Date('2024-05-10T10:00:00Z').getTime());
		assert.strictEqual(
			vm.downloadHref,
			'/s62a/cases/case-123/case-folders/folder-1/planning-documents/download/doc-123'
		);
		assert.strictEqual(vm.caseId, 'case-123');
		assert.strictEqual(vm.folder.id, 'folder-1');

		assert.strictEqual(vm.folder.displayName, 'planning-documents');
		assert.strictEqual(typeof vm.size, 'string');

		assert.strictEqual(vm.tags?.length, 1);
		assert.strictEqual(vm.tags?.[0].text, 'Unpublished');
		assert.strictEqual(vm.tags?.[0].classes, 'govuk-tag--grey');

		assert.strictEqual(vm.actions.length, 4);

		assert.strictEqual(vm.actions[0].text, 'Delete');
		assert.strictEqual(
			vm.actions[0].href,
			'/s62a/cases/case-123/case-folders/folder-1/planning-documents/delete/doc-123'
		);
		assert.strictEqual(vm.actions[0].attributes?.['data-cy'], 'delete-file-doc-123');
		assert.strictEqual(vm.actions[1].text, 'Download');
		assert.strictEqual(
			vm.actions[1].href,
			'/s62a/cases/case-123/case-folders/folder-1/planning-documents/download/doc-123'
		);
		assert.strictEqual(vm.actions[1].attributes?.['data-cy'], 'download-file-doc-123');

		assert.strictEqual(vm.actions[2].text, 'Rename');
		assert.strictEqual(
			vm.actions[2].href,
			'/s62a/cases/case-123/case-folders/folder-1/planning-documents/doc-123/rename-file'
		);
		assert.strictEqual(vm.actions[2].attributes?.['data-cy'], 'rename-file-doc-123');

		assert.strictEqual(vm.actions[3].text, 'Publish');
		assert.strictEqual(
			vm.actions[3].href,
			'/s62a/cases/case-123/case-folders/folder-1/planning-documents/publish/doc-123'
		);
		assert.strictEqual(vm.actions[3].attributes?.['data-cy'], 'publish-file-doc-123');
	});

	it('sets tags and actions correctly for a published document without a category', () => {
		const docs = [createMockDoc({ publishDate: new Date('2024-05-15T10:00:00Z') })];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		const vm = result[0];

		assert.strictEqual(vm.tags?.length, 1);
		assert.strictEqual(vm.tags?.[0].text, 'Published');
		assert.strictEqual(vm.tags?.[0].classes, 'govuk-tag--green');

		assert.strictEqual(vm.actions.length, 4);
		assert.strictEqual(vm.actions[3].text, 'Unpublish');
		assert.strictEqual(
			vm.actions[3].href,
			'/s62a/cases/case-123/case-folders/folder-1/planning-documents/unpublish/doc-123'
		);
		assert.strictEqual(vm.actions[3].attributes?.['data-cy'], 'unpublish-file-doc-123');
	});

	it('includes the document category tag when a document is published and has a category', () => {
		const docs = [
			createMockDoc({
				publishDate: new Date('2024-05-15T10:00:00Z'),
				DocumentCategory: { displayName: 'Application Forms' }
			})
		];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		const vm = result[0];

		assert.deepStrictEqual(vm.tags, [
			{ text: 'Published', classes: 'govuk-tag--green' },
			{ text: 'Application Forms', classes: 'govuk-tag' }
		]);
	});

	it('does not include the document category tag when a document is unpublished', () => {
		const docs = [
			createMockDoc({
				DocumentCategory: { displayName: 'Application Forms' }
			})
		];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		const vm = result[0];

		assert.deepStrictEqual(vm.tags, [{ text: 'Unpublished', classes: 'govuk-tag--grey' }]);
	});

	it('does not include the document category tag when category displayName is empty', () => {
		const docs = [
			createMockDoc({
				publishDate: new Date('2024-05-15T10:00:00Z'),
				DocumentCategory: { displayName: '' }
			})
		];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		const vm = result[0];

		assert.deepStrictEqual(vm.tags, [{ text: 'Published', classes: 'govuk-tag--green' }]);
	});

	it('does not include publish/unpublish actions when the S62A portal is not live', () => {
		const docs = [createMockDoc({ publishDate: new Date('2024-05-15T10:00:00Z') })];
		const result = createDocumentsViewModel(mockServiceNotLive, docs, mockPreviewMimeTypes);

		const vm = result[0];

		assert.strictEqual(vm.actions.length, 3);
		assert.strictEqual(vm.actions[0].text, 'Delete');
		assert.strictEqual(vm.actions[1].text, 'Download');
		assert.strictEqual(vm.actions[2].text, 'Rename');
	});

	it('returns search actions when isSearchMode is true', () => {
		const docs = [createMockDoc({ publishDate: new Date('2024-05-15T10:00:00Z') })];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes, true);

		const vm = result[0];

		assert.strictEqual(vm.tags?.length, 1);
		assert.strictEqual(vm.tags?.[0].text, 'Published');
		assert.strictEqual(vm.tags?.[0].classes, 'govuk-tag--green');

		assert.strictEqual(vm.actions.length, 2);

		assert.strictEqual(vm.actions[0].text, 'View folder');
		assert.strictEqual(vm.actions[0].href, '/s62a/cases/case-123/case-folders/folder-1/planning-documents');
		assert.strictEqual(vm.actions[0].attributes?.['data-cy'], 'view-folder-doc-123');

		assert.strictEqual(vm.actions[1].text, 'Download');
		assert.strictEqual(
			vm.actions[1].href,
			'/s62a/cases/case-123/case-folders/folder-1/planning-documents/download/doc-123'
		);
		assert.strictEqual(vm.actions[1].attributes?.['data-cy'], 'download-file-doc-123');
	});

	it('returns the same search actions when isSearchMode is true and the S62A portal is not live', () => {
		const docs = [createMockDoc()];
		const result = createDocumentsViewModel(mockServiceNotLive, docs, mockPreviewMimeTypes, true);

		const vm = result[0];

		assert.strictEqual(vm.actions.length, 2);
		assert.strictEqual(vm.actions[0].text, 'View folder');
		assert.strictEqual(vm.actions[1].text, 'Download');
	});

	it('returns folder actions when isSearchMode is explicitly false', () => {
		const docs = [createMockDoc()];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes, false);

		const vm = result[0];

		assert.strictEqual(vm.actions.length, 4);
		assert.strictEqual(vm.actions[0].text, 'Delete');
		assert.strictEqual(vm.actions[1].text, 'Download');
		assert.strictEqual(vm.actions[2].text, 'Rename');
		assert.strictEqual(vm.actions[3].text, 'Publish');
	});

	it('sets isPreview to true when mimeType is in the preview list', () => {
		const docs = [createMockDoc({ mimeType: 'image/jpeg' })];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		assert.strictEqual(result[0].isPreview, true);
	});

	it('sets isPreview to false when mimeType is NOT in the preview list', () => {
		const docs = [createMockDoc({ mimeType: 'application/vnd.ms-excel' })];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		assert.strictEqual(result[0].isPreview, false);
	});

	it('handles file names with multiple dots correctly', () => {
		const docs = [createMockDoc({ fileName: 'my.complex.archive.file.DOCX' })];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		assert.strictEqual(result[0].fileType, 'DOCX');
	});

	it('handles file names with no extension gracefully', () => {
		const docs = [createMockDoc({ fileName: 'readme-file' })];
		const result = createDocumentsViewModel(mockServiceLive, docs, mockPreviewMimeTypes);

		assert.strictEqual(result[0].fileType, 'README-FILE');
	});
});
