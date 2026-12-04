import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { type PREVIEW_MIME_TYPES } from '@pins/crowndev-lib/documents/preview.ts';
import { formatInTimeZone } from 'date-fns-tz';
import { stringToKebab } from '@pins/crowndev-lib/util/string.ts';
import { formatBytes } from '@pins/crowndev-lib/util/file.ts';
import type { ManageService } from '#service';

export interface DocumentViewModel {
	id: string;
	fileName: string;
	fileType: string;
	size: string;
	sizeSort: number;
	date: string;
	dateSort: number;
	downloadHref: string;
	caseId: string;
	folder: {
		id: string;
		displayName: string;
	};
	isPreview: boolean;
	actions: Array<{
		text: string;
		href: string;
		classes?: string;
		attributes?: Record<string, string>;
	}>;
	tags: Array<{
		text: string;
		classes: string;
	}>;
}

export type DocumentWithJoins = Prisma.DocumentGetPayload<{
	include: {
		Folder: true;
		DocumentCategory: true;
	};
}>;

export function createDocumentsViewModel(
	service: ManageService,
	documents: DocumentWithJoins[],
	previewMimeTypes: typeof PREVIEW_MIME_TYPES,
	isSearchMode = false
): DocumentViewModel[] {
	return documents.map((doc) => {
		const dateObj = new Date(doc.uploadedDate);
		const sizeNum = Number(doc.size);

		const caseId = doc.s62aCaseId;
		const folderId = doc.folderId;
		const folderDisplayName = stringToKebab(doc.Folder.displayName);
		const docId = doc.id;

		const baseHref = `/s62a/cases/${caseId}/case-folders/${folderId}/${folderDisplayName}`;

		const downloadHref = `${baseHref}/download/${docId}`;
		const deleteHref = `${baseHref}/delete/${docId}`;
		const publishHref = `${baseHref}/publish/${docId}`;
		const unpublishHref = `${baseHref}/unpublish/${docId}`;
		const renameHref = `${baseHref}/${docId}/rename-file`;
		const viewFolderHref = baseHref;

		const tags = [
			{
				text: doc.publishDate ? 'Published' : 'Unpublished',
				classes: doc.publishDate ? 'govuk-tag--green' : 'govuk-tag--grey'
			}
		];

		if (doc.publishDate && doc.DocumentCategory?.displayName) {
			tags.push({ text: doc.DocumentCategory.displayName, classes: 'govuk-tag' });
		}

		const folderActions = [
			{
				text: 'Delete',
				href: deleteHref,
				attributes: { 'data-cy': `delete-file-${docId}` }
			},
			{
				text: 'Download',
				href: downloadHref,
				attributes: { 'data-cy': `download-file-${docId}` }
			},
			{
				text: 'Rename',
				href: renameHref,
				attributes: { 'data-cy': `rename-file-${docId}` }
			}
		];

		const searchActions = [
			{
				text: 'View folder',
				href: viewFolderHref,
				attributes: { 'data-cy': `view-folder-${docId}` }
			},
			{
				text: 'Download',
				href: downloadHref,
				attributes: { 'data-cy': `download-file-${docId}` }
			}
		];

		// We only show the publish/unpublish action if the portal is live
		if (service.isS62APortalLive) {
			const isPublished = Boolean(doc.publishDate);

			folderActions.push({
				text: isPublished ? 'Unpublish' : 'Publish',
				href: isPublished ? unpublishHref : publishHref,
				attributes: { 'data-cy': `${isPublished ? 'unpublish' : 'publish'}-file-${docId}` }
			});
		}

		return {
			id: docId,
			fileName: doc.fileName,
			fileType: getFileExtension(doc.fileName),
			size: formatBytes(sizeNum),
			sizeSort: sizeNum,
			date: formatInTimeZone(doc.uploadedDate, 'Europe/London', 'dd MMM yyyy'),
			dateSort: dateObj.getTime(),
			downloadHref,
			isPreview: previewMimeTypes.includes(doc.mimeType),
			caseId: caseId,
			folder: {
				id: folderId,
				displayName: folderDisplayName
			},
			tags,
			actions: isSearchMode ? searchActions : folderActions
		};
	});
}

function getFileExtension(fileName: string): string {
	return fileName.split('.').pop()?.toUpperCase() || '';
}
