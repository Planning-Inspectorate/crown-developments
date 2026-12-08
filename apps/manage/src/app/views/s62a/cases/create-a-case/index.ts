import { Router as createRouter } from 'express';
import {
	question,
	buildSave,
	redirectToUnansweredQuestion,
	validate,
	validationErrorHandler,
	saveDataToSession,
	buildGetJourneyResponseFromSession,
	list
} from '@planning-inspectorate/dynamic-forms';
import { JOURNEY_ID } from './journey.ts';
import { asyncHandler } from '@planning-inspectorate/core/util';
import { buildSaveController, buildSuccessController } from './save.ts';
import type { ManageService } from '#service';
import { removeApplicantContactsWhenOrganisationRemoved } from '@pins/crowndev-lib/util/session.ts';
import { buildGetJourneyMiddleware } from './controller.ts';
import { getCheckYourAnswersWarning } from './connected-application.ts';
import { getAnswers } from '@pins/crowndev-lib/util/answers.ts';
import type { S62aCreateCaseAnswers } from './s62a-case-mapper.ts';

export function createRoutes(service: ManageService) {
	const router = createRouter({ mergeParams: true });

	const getQuestionJourney = asyncHandler(buildGetJourneyMiddleware(service, true));
	const getCheckJourney = asyncHandler(buildGetJourneyMiddleware(service, false));

	const getJourneyResponse = buildGetJourneyResponseFromSession(JOURNEY_ID);

	const saveController = buildSaveController(service);

	const successController = buildSuccessController();

	router.get('/', getJourneyResponse, getQuestionJourney, redirectToUnansweredQuestion());

	router.get(
		'/:section/:question{/:manageListAction/:manageListItemId/:manageListQuestion}',
		getJourneyResponse,
		getQuestionJourney,
		question
	);

	router.post(
		'/:section/:question{/:manageListAction/:manageListItemId/:manageListQuestion}',
		getJourneyResponse,
		getQuestionJourney,
		validate,
		validationErrorHandler,
		removeApplicantContactsWhenOrganisationRemoved(JOURNEY_ID),
		buildSave(saveDataToSession)
	);

	router.get('/check-your-answers', getJourneyResponse, getCheckJourney, (req, res) =>
		list(req, res, '', {
			summaryWarningMessage: getCheckYourAnswersWarning(getAnswers<S62aCreateCaseAnswers>(res))
		})
	);

	router.post('/check-your-answers', getJourneyResponse, getCheckJourney, asyncHandler(saveController));

	router.get('/success', asyncHandler(successController));

	return router;
}
