import type { ManageService } from '#service';
import { getStringParams } from '@pins/crowndev-lib/util/params.ts';
import { popSessionData } from '@pins/crowndev-lib/util/session.ts';
import { notFoundHandler } from '@planning-inspectorate/core/middleware';
import type { AsyncRequestHandler, AsyncRequestHandlerWithBody } from '@planning-inspectorate/core/util';
import { addSessionData, wrapPrismaError } from '@planning-inspectorate/core/util';
import { recordS62aFileAudit } from '../../../../audit/files.ts';
import { FILE_AUDIT_ACTIONS } from '@pins/crowndev-lib/audit/files.ts';
import { isValidRedirectUri } from '@pins/crowndev-lib/util/uri.ts';

/**
 * Controller to render the Rename File view (get)
 */
export function buildRenameFileView(service: ManageService): AsyncRequestHandler {
	const { db } = service;
	return async (req, res, next) => {
		const { id: s62aCaseId, folderId, fileId } = getStringParams(req.params, ['id', 'folderId', 'fileId']);

		let file;

		try {
			file = await db.document.findUnique({
				select: {
					fileName: true
				},
				where: {
					id: fileId,
					s62aCaseId,
					folderId,
					deletedAt: null
				}
			});
		} catch (error) {
			if (next) next(error);
		}

		if (!file) return notFoundHandler(req, res);

		const errorSummary = popSessionData(req, s62aCaseId, 'renameFileErrors', null, 'files');
		const erroredFileName = popSessionData(req, s62aCaseId, 'erroredFileName', null, 'files');

		const returnUrl = req.baseUrl.replace(/\/[^/]+\/rename-file\/?$/, '');
		const [fileName, fileExtension] = file.fileName.split(/(?=\.[^.]+$)/);

		return res.render('views/s62a/cases/view/folders/folder/rename-file/view.njk', {
			backLinkUrl: isValidRedirectUri(returnUrl) ? returnUrl : '/',
			errorSummary,
			currentFileName: erroredFileName ?? fileName,
			fileExtension
		});
	};
}

/**
 * Controller to handle the file renaming logic (post)
 */
export function buildRenameFile(service: ManageService): AsyncRequestHandlerWithBody<{ fileName: string }> {
	const { db, logger } = service;

	return async (req, res) => {
		const { id: s62aCaseId, folderId, fileId } = getStringParams(req.params, ['id', 'folderId', 'fileId']);

		try {
			const fileName = String(req.body.fileName).trim();

			// Fetch old name before renaming
			const existingFile = await db.document.findUnique({
				where: {
					id: fileId,
					s62aCaseId,
					folderId,
					deletedAt: null
				},
				select: { fileName: true }
			});

			if (!existingFile) {
				throw new Error('File not found');
			}

			const fileExtension = existingFile.fileName.split('.').pop();
			if (!fileExtension) {
				throw new Error('No file extension');
			}

			const newFileName = fileName.concat(`.${fileExtension}`);

			const returnUrl = req.baseUrl.replace(/\/[^/]+\/rename-file\/?$/, '');

			const validReturnUrl = isValidRedirectUri(returnUrl) ? returnUrl : '/';

			if (existingFile.fileName === newFileName) {
				// If the new name is the same as the old name, redirect without making changes
				return res.redirect(validReturnUrl);
			}

			await renameFileRecord(db, {
				name: newFileName,
				fileId
			});

			await recordS62aFileAudit(service, req, s62aCaseId, [newFileName], FILE_AUDIT_ACTIONS.renamed, {
				oldFileName: existingFile.fileName,
				fileName: newFileName
			});

			addSessionData(req, folderId, { renamedFileName: newFileName }, 'folder');

			return res.redirect(validReturnUrl);
		} catch (error) {
			wrapPrismaError({
				error,
				logger,
				message: 'renaming file',
				logParams: {}
			});
		}
	};
}

/**
 * Saves file rename to Db
 */
export async function renameFileRecord(
	db: ManageService['db'],
	params: {
		name: string;
		fileId: string;
	}
) {
	await db.document.update({
		where: {
			id: params.fileId
		},
		data: {
			fileName: params.name
		}
	});
}
