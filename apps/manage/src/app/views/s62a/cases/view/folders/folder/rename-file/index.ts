import type { ManageService } from '#service';
import { asyncHandler } from '@planning-inspectorate/core/util';
import { Router as createRouter } from 'express';
import { buildRenameFile, buildRenameFileView } from './controller.ts';
import { buildValidateFileRename } from '../../util/file-validation.ts';
import { validateIdFormat } from '@pins/crowndev-lib/util/string.ts';

export function createRoutes(service: ManageService) {
	const router = createRouter({ mergeParams: true });

	const viewRenameFile = buildRenameFileView(service);
	const renameFile = buildRenameFile(service);
	const validateFileName = buildValidateFileRename(service);

	router
		.route('/')
		.get(validateIdFormat, asyncHandler(viewRenameFile)) // Gets the "rename file" view
		.post(validateIdFormat, validateFileName, asyncHandler(renameFile)); // Posts to rename the file

	return router;
}
