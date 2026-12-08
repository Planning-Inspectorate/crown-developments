import assert from 'node:assert/strict';
import { beforeEach, describe, it, mock } from 'node:test';
import { REPRESENTATION_SUBMITTED_FOR_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { representationOdwInclude } from '../../odw/representation-include.ts';
import { saveRepresentation } from './save.js';

describe('saveRepresentation afterSaveFn', () => {
	let req;
	let res;
	let service;
	let options;
	let transaction;
	let representationCreate;
	let redirect;

	const id = 'application-123';
	const applicationReference = 'CROWN/2025/0000001';
	const representationReference = 'AAAAA-BBBBB';
	const createdRepresentation = {
		id: 'representation-123',
		SubmittedByContact: {
			Address: { id: 'address-123' }
		}
	};

	beforeEach(() => {
		redirect = mock.fn();
		representationCreate = mock.fn(async () => createdRepresentation);
		const tx = { representation: { create: representationCreate } };
		transaction = mock.fn(async (callback) => callback(tx));
		service = {
			db: { $transaction: transaction },
			logger: { info: mock.fn() },
			appName: 'test'
		};
		options = {
			service,
			journeyId: 'journey-123',
			checkYourAnswersUrl: '/check-your-answers',
			successUrl: '/success',
			applicationReference,
			uniqueReferenceFn: mock.fn(async () => representationReference),
			deleteRepresentationFolderFn: mock.fn()
		};
		req = { params: { id }, session: {} };
		res = {
			locals: {
				journey: { isComplete: () => true },
				journeyResponse: {
					answers: {
						submittedForId: REPRESENTATION_SUBMITTED_FOR_ID.MYSELF,
						myselfContainsAttachments: 'no'
					}
				}
			},
			redirect
		};
	});

	it('should call and await afterSaveFn with the saved representation and context', async () => {
		const events = [];
		const afterSaveFn = mock.fn(async (...args) => {
			events.push('afterSave:start');
			await Promise.resolve();
			events.push('afterSave:complete');
			assert.deepStrictEqual(args, [createdRepresentation, id, applicationReference]);
		});
		const notificationFn = mock.fn(async () => events.push('notification'));

		await saveRepresentation({ ...options, afterSaveFn, notificationFn }, req, res);

		assert.strictEqual(afterSaveFn.mock.callCount(), 1);
		assert.deepStrictEqual(representationCreate.mock.calls[0].arguments[0].include, representationOdwInclude);
		assert.deepStrictEqual(events, ['afterSave:start', 'afterSave:complete', 'notification']);
		assert.strictEqual(redirect.mock.calls[0].arguments[0], '/success');
	});

	it('should not call afterSaveFn when the journey is incomplete', async () => {
		const afterSaveFn = mock.fn();
		res.locals.journey.isComplete = () => false;

		await saveRepresentation({ ...options, afterSaveFn }, req, res);

		assert.strictEqual(afterSaveFn.mock.callCount(), 0);
		assert.strictEqual(transaction.mock.callCount(), 0);
	});

	it('should not call afterSaveFn when saving the representation fails', async () => {
		const afterSaveFn = mock.fn();
		representationCreate.mock.mockImplementationOnce(async () => {
			throw new Error('Database connection failed');
		});

		await assert.rejects(() => saveRepresentation({ ...options, afterSaveFn }, req, res));

		assert.strictEqual(afterSaveFn.mock.callCount(), 0);
		assert.strictEqual(redirect.mock.callCount(), 0);
	});
});
