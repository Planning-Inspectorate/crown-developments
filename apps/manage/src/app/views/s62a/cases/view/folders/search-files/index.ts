import type { ManageService } from '#service';
import { asyncHandler } from '@planning-inspectorate/core/util';
import { Router as createRouter } from 'express';
import { buildFileSearchView } from './controller.ts';
import { validateIdFormat } from '@pins/crowndev-lib/util/string.ts';

export function createRoutes(service: ManageService) {
	const router = createRouter({ mergeParams: true });

	const viewFileSearch = buildFileSearchView(service);

	// Gets the view for the "file searching" page
	router.get('/', validateIdFormat, asyncHandler(viewFileSearch));

	return router;
}
