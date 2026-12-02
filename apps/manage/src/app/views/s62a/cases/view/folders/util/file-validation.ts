import type { ManageService } from '#service';
import { getStringParams } from '@pins/crowndev-lib/util/params.ts';
import { sanitisePath } from '@pins/crowndev-lib/util/string.ts';
import { addSessionData } from '@planning-inspectorate/core/util';
import type { Request, RequestHandler, Response } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import { FILE_NAME_MAX_LENGTH, FILE_NAMES_REGEX } from '../folder/upload/upload-utils.ts';
import { checkFileNameConflict, getExistingFileNamesInFolder } from '../../../util/folders.ts';

/**
 * Validates that a file being renamed has a valid name.
 */
export function buildValidateFileRename(
	service: ManageService,
	setSessionData: typeof addSessionData = addSessionData
): RequestHandler<ParamsDictionary, unknown, { fileName: string }> {
	const { db } = service;

	return async (req, res, next) => {
		const {
			id: s62aCaseId,
			folderId,
			folderName,
			fileId
		} = getStringParams(req.params, ['id', 'folderId', 'folderName', 'fileId']);
		const fileName = sanitisePath(req.body.fileName);
		// Rebuild return URL for security
		const returnUrl = `/s62a/cases/${s62aCaseId}/case-folders/${folderId}/${encodeURIComponent(folderName)}/${fileId}/rename-file`;

		const existingFile = await db.document.findUnique({
			where: { id: fileId, s62aCaseId, folderId, deletedAt: null },
			select: { fileName: true }
		});
		const fileExtension = existingFile?.fileName.split('.').pop();

		const syntaxError = getFileSyntaxError(fileName, fileExtension);
		if (syntaxError) {
			return handleFileValidationError(req, res, setSessionData, s62aCaseId, fileName, syntaxError, returnUrl);
		}

		const duplicateError = await getDuplicateFileNameError(db, folderId, fileId, fileName, fileExtension);
		if (duplicateError) {
			return handleFileValidationError(req, res, setSessionData, s62aCaseId, fileName, duplicateError, returnUrl);
		}

		next();
	};
}

/**
 * Handles file validation errors by storing them in session (under the
 * 'files' section, read back by the rename-file view) and redirecting.
 */
export function handleFileValidationError(
	req: Request,
	res: Response,
	setSessionData: typeof addSessionData,
	s62aCaseId: string,
	fileName: string,
	error: { text: string; href: string },
	returnUrl: string
): void {
	setSessionData(
		req,
		s62aCaseId,
		{
			renameFileErrors: [error],
			erroredFileName: fileName
		},
		'files'
	);

	// returnUrl is rebuilt from the route's own params (e.g.
	// /cases/{caseId}/case-folders/{folderId}/{folderName}/{fileId}/rename-file),
	// so it's always a known, local path and never based on request-controlled URL data.
	res.redirect(returnUrl);
}

/**
 * Checks for basic syntax errors in a file name.
 */
export function getFileSyntaxError(fileName: string, fileExtension?: string) {
	if (!fileName) {
		return {
			text: 'File name is required',
			href: '#fileName'
		};
	}

	if (!FILE_NAMES_REGEX.test(fileName)) {
		return {
			text: `File name can only include letters, numbers, spaces, dots, hyphens, underscores, brackets, ampersands and single apostrophes.`,
			href: '#fileName'
		};
	}

	// The extension isn't user-editable but still counts towards the overall file name length limit
	const fullFileNameLength = fileExtension ? fileName.length + 1 + fileExtension.length : fileName.length;
	if (fullFileNameLength > FILE_NAME_MAX_LENGTH) {
		return {
			text: `File name must be ${FILE_NAME_MAX_LENGTH} characters or less including the file type`,
			href: '#fileName'
		};
	}

	return null;
}

/**
 * Checks that renaming a file would not result in a duplicate file name (including
 * extension) within the same folder. Files with the same name are fine so long as
 * they are in different folders.
 */
export async function getDuplicateFileNameError(
	db: ManageService['db'],
	folderId: string,
	fileId: string,
	fileName: string,
	fileExtension?: string
) {
	const fullFileName = fileExtension ? `${fileName}.${fileExtension}` : fileName;
	const existingFileNames = await getExistingFileNamesInFolder(db, folderId, fileId);
	const error = checkFileNameConflict(fullFileName, new Set(existingFileNames));

	if (error) {
		return {
			text: 'A file with that name already exists in this folder',
			href: '#fileName'
		};
	}

	return null;
}
