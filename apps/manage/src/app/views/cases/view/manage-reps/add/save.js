import { uniqueReference } from '@pins/crowndev-lib/util/random-reference.js';
import { notFoundHandler } from '@pins/crowndev-lib/middleware/errors.ts';
import { isValidUuidFormat } from '@pins/crowndev-lib/util/uuid.ts';
import { JOURNEY_ID } from './journey.js';
import { addSessionData, clearSessionData, readSessionData } from '@pins/crowndev-lib/util/session.ts';
import { saveRepresentation } from '@pins/crowndev-lib/forms/representations/save.js';
import {
	deleteRepresentationAttachmentsFolder,
	moveAttachmentsToCaseFolder
} from '@pins/crowndev-lib/util/handle-attachments.js';
import { getStringParam } from '@pins/crowndev-lib/util/params.ts';
import { createContactAddressEvent, publishAddressCreates } from '@pins/crowndev-lib/odw/address-events.ts';

/**
 * Render add representation success page
 *
 * @returns {import('express').Handler}
 */
export async function viewAddRepresentationSuccessPage(req, res) {
	const id = getStringParam(req.params, 'id');

	if (!isValidUuidFormat(id)) {
		return notFoundHandler(req, res);
	}

	const representationReference = readSessionData(req, id, 'representationReference', '', 'representations');
	const representationSubmitted = readSessionData(req, id, 'representationSubmitted', false, 'representations');

	if (!representationSubmitted || !representationReference) {
		const error = [
			{
				text: 'Something went wrong, please try submitting again',
				url: '#'
			}
		];
		addSessionData(req, id, { representationError: { text: error } });
		res.redirect(`/cases/${id}/manage-representations/add-representation/check-your-answers`);
		return;
	}

	clearSessionData(req, id, ['representationReference', 'representationSubmitted'], 'representations');

	res.render('views/cases/view/manage-reps/add/success.njk', {
		title: 'Representation added',
		bodyText: `Representation reference <br><strong>${representationReference}</strong>`,
		successBackLinkUrl: `/cases/${id}/manage-representations`,
		successBackLinkText: 'Go back to overview'
	});
}

/**
 * @param {import('#service').ManageService} service
 * @param {function} [uniqueReferenceFn] - optional function used for testing
 * @param {function} [moveAttachmentsFn] - optional function to move attachments to case folder for testing
 * @param {function} [deleteRepresentationFolderFn] - optional function to delete representation folder for testing
 * @returns {import('express').Handler}
 */
export function buildSaveRepresentationController(
	service,
	uniqueReferenceFn = uniqueReference,
	moveAttachmentsFn = moveAttachmentsToCaseFolder,
	deleteRepresentationFolderFn = deleteRepresentationAttachmentsFolder
) {
	return async (req, res) => {
		const id = getStringParam(req.params, 'id');
		const applicationReference = await getApplicationReference(service.db, req, res);
		if (!applicationReference) {
			return; // notFoundHandler will have been called in getApplicationReference
		}
		const { db, logger, notifyClient, getSharePointDrive, odwPublisher } = service;
		const sharePointDrive = getSharePointDrive(req.session);
		await saveRepresentation(
			{
				service: { db, logger, sharePointDrive, notifyClient },
				journeyId: JOURNEY_ID,
				checkYourAnswersUrl: `/cases/${req.params.id}/manage-representations/add-representation/check-your-answers`,
				successUrl: `/cases/${req.params.id}/manage-representations/add-representation/success`,
				applicationReference,
				uniqueReferenceFn,
				moveAttachmentsFn,
				deleteRepresentationFolderFn, // not used in this context
				afterSaveFn: async (_service, representation) => {
					const event = createContactAddressEvent(
						representation?.SubmittedByContact?.Address,
						id,
						applicationReference
					);
					if (event && odwPublisher) {
						await publishAddressCreates(odwPublisher, [event]);
					}
				}
			},
			req,
			res
		);
	};
}

export async function getApplicationReference(db, req, res) {
	const idKey = 'id' in req.params ? 'id' : 'applicationId';
	const id = getStringParam(req.params, idKey);

	if (!isValidUuidFormat(id)) {
		return notFoundHandler(req, res);
	}
	const crownDevelopment = await db.crownDevelopment.findUnique({
		where: {
			id
		},
		select: {
			reference: true
		}
	});
	if (!crownDevelopment) {
		return notFoundHandler(req, res);
	}

	return crownDevelopment.reference;
}
