import { addSessionData, clearSessionData } from '../../util/session.ts';
import { viewModelToRepresentationCreateInput } from './view-model.js';
import { clearDataFromSession } from '@planning-inspectorate/dynamic-forms';
import { wrapPrismaError } from '@planning-inspectorate/core/util';
import { uniqueReference } from '../../util/random-reference.js';
import {
	REPRESENTATION_STATUS_ID,
	REPRESENTATION_SUBMITTED_FOR_ID
} from '@pins/crowndev-database/src/seed/data-static.ts';
import { deleteRepresentationAttachmentsFolder, moveAttachmentsToCaseFolder } from '../../util/handle-attachments.js';
import { getSubmittedForId } from '../../util/questions.ts';
import { getAnswers } from '../../util/answers.ts';
import { getStringParam } from '../../util/params.ts';
import { representationOdwInclude } from '../../odw/representation-include.ts';

/**
 * Save representation to the database
 *
 * @param {Object} opts
 * @param {import('#service').PortalService | import('#service').ManageService} opts.service
 * @param {string} opts.journeyId
 * @param {string} opts.checkYourAnswersUrl
 * @param {string} opts.successUrl
 * @param {string} opts.applicationReference - reference of the application
 * @param {function} [opts.uniqueReferenceFn] - optional function used for testing
 * @param {function} [opts.moveAttachmentsFn] - optional function to move attachments to case folder for testing
 * @param {function} [opts.deleteRepresentationFolderFn] - optional function to delete representation folder for testing
 * @param {function} [opts.notificationFn] - optional function to send a notification after saving
 * @param {(representation: import('../../odw/representation-include.ts').RepresentationOdwPayload, id: string, applicationReference: string) => Promise<void>} [opts.afterSaveFn] - called after the representation transaction commits
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function saveRepresentation(
	{
		service,
		journeyId,
		checkYourAnswersUrl,
		successUrl,
		applicationReference,
		uniqueReferenceFn = uniqueReference,
		moveAttachmentsFn = moveAttachmentsToCaseFolder,
		deleteRepresentationFolderFn = deleteRepresentationAttachmentsFolder,
		notificationFn = null,
		afterSaveFn = null
	},
	req,
	res
) {
	const { db, logger, appName } = service;

	const idKey = 'id' in req.params ? 'id' : 'applicationId';
	const id = getStringParam(req.params, idKey);

	const sessionReqParam = req.params.applicationId ? 'applicationId' : 'id';
	const answers = getAnswers(res);
	const journey = res.locals.journey;
	if (!journey.isComplete()) {
		const error = [
			{
				text: 'Please complete all sections before submitting',
				url: '#'
			}
		];
		addSessionData(req, id, { representationError: { text: error } });
		res.redirect(checkYourAnswersUrl);
		return;
	}

	let representationReference = '';
	const submittedForId = getSubmittedForId(answers);
	const prefix = submittedForId === REPRESENTATION_SUBMITTED_FOR_ID.MYSELF ? 'myself' : 'submitter';
	const representationAttachments = answers[`${prefix}Attachments`];
	const hasAttachments = answers[`${prefix}ContainsAttachments`] === 'yes';

	if (hasAttachments && (!representationAttachments || representationAttachments.length === 0)) {
		throw new Error('No representation attachments found in answers');
	}

	let savedRepresentation;
	try {
		savedRepresentation = await db.$transaction(async ($tx) => {
			representationReference = await uniqueReferenceFn($tx);
			const data = viewModelToRepresentationCreateInput(answers, representationReference, id);
			if (hasAttachments) {
				data.Attachments = {
					createMany: {
						data: representationAttachments.map((attachment) => ({
							itemId: attachment.itemId,
							fileName: attachment.fileName,
							statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW
						}))
					}
				};
			}
			logger.info({ representationReference }, 'adding a new representation');
			const representationResponse = await $tx.representation.create({
				data,
				...(afterSaveFn && { include: representationOdwInclude })
			});
			logger.info({ representationReference }, 'added a new representation');
			return representationResponse;
		});
	} catch (error) {
		wrapPrismaError({
			error,
			logger,
			message: 'adding a new representation',
			logParams: { id }
		});
	}
	if (afterSaveFn) {
		await afterSaveFn(savedRepresentation, id, applicationReference);
	}

	if (hasAttachments) {
		await moveAttachmentsFn({
			service,
			applicationReference,
			representationReference,
			representationAttachments
		});
	}

	if (notificationFn) {
		await notificationFn(service, answers, id, representationReference);
	}

	try {
		await deleteRepresentationFolderFn(
			{
				service,
				applicationReference,
				representationReference,
				appName
			},
			req,
			res
		);
	} catch (error) {
		logger.warn(
			{ error, applicationReference, representationReference },
			'Failed to delete temporary representation attachments folder'
		);
	}
	clearSessionData(req, id, [submittedForId], 'files');
	clearDataFromSession({ req, journeyId, reqParam: sessionReqParam });
	addSessionData(req, id, { representationReference, representationSubmitted: true }, 'representations');

	res.redirect(successUrl);
}
