import { Router as createRouter } from 'express';
import type { ManageService } from '#service';
import { buildViewCaseFolder } from './controller.ts';
import { validateIdFormat } from '@pins/crowndev-lib/util/string.ts';
import { asyncHandler } from '@planning-inspectorate/core/util';
import { createRoutes as createUploadRoutes } from './upload/index.ts';
import { createRoutes as createDownloadRoutes } from './download/index.ts';
import { createRoutes as createDeleteRoutes } from './delete/index.ts';
import { createRoutes as createPublishRoutes } from './publish/index.ts';
import { createRoutes as createUnpublishRoutes } from './unpublish/index.ts';
import { createRoutes as createCreateFolderRoutes } from '../create/index.ts';
import { createRoutes as createRenameFolderRoutes } from './rename-folder/index.ts';
import { createRoutes as createMoveFileRoutes } from './move-file/index.ts';
import { createRoutes as createDeleteFolderRoutes } from './delete-folder/index.ts';
import { createRoutes as createRenameFileRoutes } from './rename-file/index.ts';

export function createRoutes(service: ManageService) {
	const router = createRouter({ mergeParams: true });

	const uploadRoutes = createUploadRoutes(service);
	const downloadRoutes = createDownloadRoutes(service);
	const deleteRoutes = createDeleteRoutes(service);
	const publishRoutes = createPublishRoutes(service);
	const unpublishRoutes = createUnpublishRoutes(service);
	const createFolderRoutes = createCreateFolderRoutes(service);
	const renameFolderRoutes = createRenameFolderRoutes(service);
	const moveFileRoutes = createMoveFileRoutes(service);
	const deleteFolderRoutes = createDeleteFolderRoutes(service);
	const renameFileRoutes = createRenameFileRoutes(service);

	const viewCaseFolder = buildViewCaseFolder(service);

	// Gets the "individual folder page"
	router.get('/', validateIdFormat, asyncHandler(viewCaseFolder));

	// Mounts the upload routes
	router.use('/upload', uploadRoutes);

	// Mounts the download routes
	router.use('/download', downloadRoutes);

	// Mounts the delete routes
	router.use('/delete', deleteRoutes);

	// Mounts the "folder creation" routes
	router.use('/create-folder', createFolderRoutes);

	// Mounts the "folder renaming" routes
	router.use('/rename-folder', renameFolderRoutes);

	// Mounts "move files" routes
	router.use('/move-files', moveFileRoutes);

	// Mounts the "folder deletion" routes
	router.use('/delete-folder', deleteFolderRoutes);

	// Mounts "rename file" routes
	router.use('/:fileId/rename-file', renameFileRoutes);

	// Guards publish routes if portal not live,
	// when unpublish routes are merged they will be guarded too.
	if (service.isS62APortalLive) {
		// Mounts the publish routes
		router.use('/publish', publishRoutes);
		// Mounts the unpublish routes
		router.use('/unpublish', unpublishRoutes);
	}

	return router;
}
