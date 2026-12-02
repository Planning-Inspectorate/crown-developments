import type { ManageService } from '#service';
import { notFoundHandler } from '@pins/crowndev-lib/middleware/errors.ts';
import type { AsyncRequestHandler } from '@planning-inspectorate/core/util';
import { wrapPrismaError } from '@planning-inspectorate/core/util';
import { getStringParams } from '@pins/crowndev-lib/util/params.ts';
import { createFoldersViewModel } from '../view-model.ts';
import { stringToKebab } from '@pins/crowndev-lib/util/string.ts';
import { buildBreadcrumbItems, getFolderPath } from '../../../util/folders.ts';
import { createPaginationParams, getPaginationParams } from '@pins/crowndev-lib/views/pagination/pagination-utils.ts';
import { PREVIEW_MIME_TYPES } from '@pins/crowndev-lib/documents/preview.ts';
import { createDocumentsViewModel } from './view-model.ts';
import { popSessionData } from '@pins/crowndev-lib/util/session.ts';
import { BannerBuilder } from '@pins/crowndev-lib/views/banner/banner-builder.ts';

export function buildViewCaseFolder(service: ManageService): AsyncRequestHandler {
	const { db, logger } = service;
	return async (req, res) => {
		const { id, folderId } = getStringParams(req.params, ['id', 'folderId']);

		const { pageSize, skipSize } = getPaginationParams(req);

		let caseRow,
			currentFolder,
			subFolders,
			parentFolder,
			allFolders,
			totalDocCount = 0,
			paginatedDocs;

		try {
			const [folderData, allFoldersData, paginatedDocuments, totalDocumentCount] = await Promise.all([
				db.folder.findUnique({
					where: { id: folderId },
					include: {
						S62aCase: { select: { reference: true } },
						ChildFolders: { where: { s62aCaseId: id, deletedAt: null } },
						ParentFolder: { select: { id: true, displayName: true } }
					}
				}),
				db.folder.findMany({
					where: { s62aCaseId: id, deletedAt: null },
					select: {
						id: true,
						displayName: true,
						parentFolderId: true
					}
				}),
				db.document.findMany({
					where: {
						s62aCaseId: id,
						folderId: folderId,
						deletedAt: null
					},
					skip: skipSize,
					take: pageSize,
					include: {
						Folder: true,
						DocumentCategory: true
					},
					orderBy: { uploadedDate: 'desc' }
				}),
				db.document.count({
					where: {
						s62aCaseId: id,
						folderId: folderId,
						deletedAt: null
					}
				})
			]);

			if (!folderData) throw new Error('Folder not found');

			const { S62aCase, ChildFolders, ParentFolder, ...restOfFolder } = folderData;

			caseRow = S62aCase;
			currentFolder = restOfFolder;
			subFolders = ChildFolders;
			parentFolder = ParentFolder;
			allFolders = allFoldersData;
			totalDocCount = totalDocumentCount || 0;
			paginatedDocs = paginatedDocuments;
		} catch (error) {
			wrapPrismaError({
				error,
				logger,
				message: 'fetching folders',
				logParams: {}
			});
		}

		if (!caseRow || !currentFolder || !paginatedDocs) {
			return notFoundHandler(req, res);
		}

		const errorSummary = popSessionData(req, id, 'filesErrors', false, 'folder');
		const filesDeleted = popSessionData(req, id, 'filesDeleted', false, 'folder');
		const filesPublished = popSessionData(req, id, 'filesPublished', false, 'folder');
		const filesUnpublished = popSessionData(req, id, 'filesUnpublished', false, 'folder');
		const createdFolderName = popSessionData(req, id, 'createdFolderName', false, 'folder');
		const filesMoved = popSessionData(req, folderId, 'filesMoved', false, 'folder');
		const folderRenamed = popSessionData(req, folderId, 'renamed', false, 'folder');
		const deletedFolderName = popSessionData(req, id, 'deleted', false, 'folder');
		const renamedFileName = popSessionData(req, folderId, 'renamedFileName', false, 'folder');

		const banner = getBannerMessages(
			filesDeleted,
			filesPublished,
			filesUnpublished,
			id,
			errorSummary,
			createdFolderName,
			filesMoved,
			folderRenamed,
			deletedFolderName,
			renamedFileName
		);

		const paginationParams = createPaginationParams(req, totalDocCount);

		const documentsViewModel = paginatedDocs
			? createDocumentsViewModel(service, paginatedDocs, PREVIEW_MIME_TYPES)
			: [];

		const folderPath = getFolderPath(allFolders || [], folderId);
		const breadcrumbItems = buildBreadcrumbItems(id, folderPath);

		const subFoldersViewModel = subFolders ? createFoldersViewModel(subFolders) : [];
		const baseFoldersUrl = `/s62a/cases/${id}/case-folders`;

		return res.render('views/s62a/cases/view/folders/util/shared-folder-view.njk', {
			reference: caseRow?.reference,
			folderName: currentFolder?.displayName,
			backLinkUrl: parentFolder
				? baseFoldersUrl + `/${parentFolder.id}/${stringToKebab(parentFolder.displayName)}`
				: baseFoldersUrl,
			baseFoldersUrl: baseFoldersUrl,
			subFolders: subFoldersViewModel,
			currentUrl: req.originalUrl,
			currentPath: req.originalUrl.split('?')[0],
			breadcrumbItems,
			paginationParams,
			documents: documentsViewModel,
			baseUrl: req.baseUrl,
			errorSummary,
			caseId: id,
			banner
		});
	};
}

/**
 * Builds out the various banners we will need on the case details page
 */
function getBannerMessages(
	filesDeleted: number | boolean | undefined,
	filesPublished: number | boolean | undefined,
	filesUnpublished: number | boolean | undefined,
	caseId: string,
	errorSummary?: { text: string }[] | boolean,
	createdFolderName?: string | false,
	filesMoved?: number | boolean,
	folderRenamed?: boolean,
	deletedFolderName?: string | false,
	renamedFileName?: string | false
) {
	if (errorSummary) {
		return null;
	}

	const bannerBuilder = new BannerBuilder();

	if (typeof filesPublished === 'number') {
		const titleText = `${filesPublished === 1 ? 'File' : 'Files'} published`;

		const combinedHtml = `
			<h3 class="govuk-notification-banner__heading">${titleText}</h3>
			<p class="govuk-body">
				To view or change published files, view the 
				<a class="govuk-notification-banner__link" href="/s62a/cases/${caseId}/case-folders/published-documents">published files page</a>.
			</p>
		`;

		bannerBuilder.addSuccessTrustedHtml(combinedHtml);
		return bannerBuilder.build();
	}

	if (typeof filesDeleted === 'number') {
		bannerBuilder.addSuccessText(`${filesDeleted} selected file${filesDeleted === 1 ? '' : 's'} deleted`);
		return bannerBuilder.build();
	}

	if (typeof filesUnpublished === 'number') {
		bannerBuilder.addSuccessText(
			`${filesUnpublished} selected ${filesUnpublished === 1 ? 'file' : 'files'} unpublished`
		);
	}

	if (typeof createdFolderName === 'string') {
		bannerBuilder.addSuccessText(`${createdFolderName} folder created`);
	}

	if (typeof filesMoved === 'number') {
		bannerBuilder.addSuccessText(`${filesMoved} selected ${filesMoved === 1 ? 'file' : 'files'} moved`);
	}

	if (folderRenamed) {
		bannerBuilder.addSuccessText('Folder renamed');
	}

	if (typeof deletedFolderName === 'string') {
		bannerBuilder.addSuccessText(`${deletedFolderName} folder deleted`);
	}

	if (typeof renamedFileName === 'string') {
		bannerBuilder.addSuccessText(`File renamed to ${renamedFileName}`);
	}

	return bannerBuilder.build();
}
