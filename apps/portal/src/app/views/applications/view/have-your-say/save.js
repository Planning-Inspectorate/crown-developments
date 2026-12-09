import { isValidUuidFormat } from '@pins/crowndev-lib/util/uuid.ts';
import { notFoundHandler } from '@pins/crowndev-lib/middleware/errors.ts';
import { crownDevelopmentToViewModel } from '../view-model.ts';
import { fetchPublishedApplication } from '@pins/crowndev-lib/util/applications.ts';
import { formatDateForDisplay } from '@planning-inspectorate/dynamic-forms';
import { addSessionData, clearSessionData, readSessionData } from '@pins/crowndev-lib/util/session.ts';
import { uniqueReference } from '@pins/crowndev-lib/util/random-reference.js';
import { JOURNEY_ID } from './journey.js';
import { REPRESENTATION_SUBMITTED_FOR_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { saveRepresentation } from '@pins/crowndev-lib/forms/representations/save.js';
import { nameToViewModel } from '@pins/crowndev-lib/util/name.js';
import {
	deleteRepresentationAttachmentsFolder,
	moveAttachmentsToCaseFolder
} from '@pins/crowndev-lib/util/handle-attachments.js';
import { loadPublishedApplicationOr404 } from '../../../util/application-util.ts';
import { getStringParam } from '@pins/crowndev-lib/util/params.ts';
import { createContactAddressEvent, publishAddressCreates } from '@pins/crowndev-lib/odw/address-events.ts';

/**
 * @param {import('#service').PortalService} service
 * @param {function} [uniqueReferenceFn] - optional function used for testing
 * @param {function} [moveAttachmentsFn] - optional function used for testing
 * @param {function} [deleteRepresentationFolderFn] - optional function used for testing
 * @returns {import('express').Handler}
 */
export function buildSaveHaveYourSayController(
	service,
	uniqueReferenceFn = uniqueReference,
	moveAttachmentsFn = moveAttachmentsToCaseFolder,
	deleteRepresentationFolderFn = deleteRepresentationAttachmentsFolder
) {
	return async (req, res) => {
		const crownDevelopment = await loadPublishedApplicationOr404(req, res, service.db);

		if (!crownDevelopment) {
			return; // 404 already handled
		}

		await saveRepresentation(
			{
				service,
				journeyId: JOURNEY_ID,
				checkYourAnswersUrl: `/applications/${req.params.applicationId}/have-your-say/check-your-answers`,
				successUrl: `/applications/${req.params.applicationId}/have-your-say/success`,
				uniqueReferenceFn,
				notificationFn: sendAcknowledgementOfRepresentationNotification,
				moveAttachmentsFn,
				deleteRepresentationFolderFn,
				applicationReference: crownDevelopment.reference,
				afterSaveFn: async (_service, representation, id, applicationReference) => {
					const event = createContactAddressEvent(
						representation?.SubmittedByContact?.Address,
						id,
						applicationReference
					);
					if (event && service.odwPublisher) {
						await publishAddressCreates(service.odwPublisher, [event]);
					}
				}
			},
			req,
			res
		);
	};
}

/**
 * @param {import('#service').PortalService} service
 * @param {Record<string, unknown> | null} answers
 * @param {string} id - crown development application id
 * @param {string} representationReference
 */
export async function sendAcknowledgementOfRepresentationNotification(service, answers, id, representationReference) {
	const { logger, notifyClient } = service;
	if (notifyClient === null) {
		logger.warn(
			'Gov Notify is not enabled, to use Gov Notify functionality setup Gov Notify environment variables. See README'
		);
	} else {
		try {
			const notificationData = await populateNotificationData(id, service, answers, representationReference);
			await notifyClient.sendAcknowledgementOfRepresentation(notificationData.email, notificationData.personalisation);
		} catch (error) {
			logger.error(
				{ error, representationReference },
				`error dispatching Acknowledgement of representation email notification`
			);
			throw new Error('Error encountered during email notification dispatch', { cause: error });
		}
	}
}

/**
 * @param {string} id - crown development application id
 * @param {import('#service').PortalService} service
 * @param {Record<string, unknown> | null} answers
 * @param {string} reference - representation reference
 * @returns {{email: string, personalisation: SendAcknowledgementOfRepresentationPersonalisation}} notificationData
 */
export async function populateNotificationData(id, service, answers, reference) {
	const { db } = service;
	const crownDevelopment = await fetchPublishedApplication({
		id,
		db,
		args: {
			where: { id },
			include: { SiteAddress: true }
		}
	});

	const crownDevelopmentFields = crownDevelopmentToViewModel(crownDevelopment, service.contactEmail);

	const isMyself = answers.submittedForId === REPRESENTATION_SUBMITTED_FOR_ID.MYSELF;
	const getField = (myselfField, submitterField) => (isMyself ? myselfField : submitterField);

	const email = getField(answers.myselfEmail, answers.submitterEmail);
	const addressee = getField(
		nameToViewModel(answers.myselfFirstName, answers.myselfLastName),
		nameToViewModel(answers.submitterFirstName, answers.submitterLastName)
	);

	const siteAddress =
		crownDevelopmentFields.siteAddress ??
		'Easting: ' +
			crownDevelopmentFields.siteCoordinates?.easting +
			', Northing: ' +
			crownDevelopmentFields.siteCoordinates?.northing;

	const personalisation = {
		reference: crownDevelopment.reference,
		addressee,
		applicationDescription: crownDevelopmentFields.description,
		siteAddress: siteAddress,
		submittedDate: formatDateForDisplay(new Date()),
		representationReferenceNo: reference
	};

	return { email, personalisation };
}

/**
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {import('express').Handler}
 */
export async function viewHaveYourSaySuccessPage(req, res) {
	const id = getStringParam(req.params, 'applicationId');

	if (!isValidUuidFormat(id)) {
		return notFoundHandler(req, res);
	}

	const representationReference = readSessionData(
		req,
		id,
		'representationReference',
		'reference not found',
		'representations'
	);
	const representationSubmitted = readSessionData(req, id, 'representationSubmitted', false, 'representations');

	if (!representationSubmitted && !representationReference) {
		const error = [
			{
				text: 'Something went wrong, please try submitting again',
				url: '#'
			}
		];
		addSessionData(req, id, { representationError: { text: error } });
		res.redirect(`/applications/${id}/have-your-say/check-your-answers`);
		return;
	}

	clearSessionData(req, id, ['representationReference', 'representationSubmitted'], 'representations');

	res.render('views/applications/view/have-your-say/success.njk', {
		title: 'Written representation submitted',
		bodyText: `Your reference number <br><strong>${representationReference}</strong>`,
		successBackLinkUrl: `/applications/${id}/application-information`,
		successBackLinkText: 'Back to the application information page'
	});
}
