import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { publishRepresentationEvents } from './representation-events.ts';

describe('publishRepresentationEvents', () => {
	const representation = {
		applicationId: 'case-1',
		Application: { reference: 'CROWN/2025/0000001' },
		SubmittedByContact: {
			Address: {
				id: 'address-1',
				line1: '1 Test Street',
				line2: null,
				townCity: 'Test Town',
				county: null,
				postcode: 'TE1 1ST'
			}
		}
	};

	it('should publish an update before creating a new contact address', async () => {
		const publisher = { publish: mock.fn() };

		await publishRepresentationEvents(publisher, representation, 'update');

		assert.deepStrictEqual(
			publisher.publish.mock.calls.map(({ arguments: [key, payload, eventType] }) => [key, payload, eventType]),
			[
				['written-representation', representation, 'update'],
				[
					'address',
					{
						address: representation.SubmittedByContact.Address,
						caseId: 'case-1',
						caseReference: 'CROWN/2025/0000001',
						caseType: 'Crown Development Application',
						addressType: 'contact'
					},
					'create'
				]
			]
		);
	});

	it('should not publish an address when its ID has not changed', async () => {
		const publisher = { publish: mock.fn() };

		await publishRepresentationEvents(publisher, representation, 'update', 'address-1');

		assert.deepStrictEqual(
			publisher.publish.mock.calls.map(({ arguments: [key, , eventType] }) => [key, eventType]),
			[['written-representation', 'update']]
		);
	});

	it('should not publish an address when the representation has no contact address', async () => {
		const publisher = { publish: mock.fn() };

		await publishRepresentationEvents(
			publisher,
			{ ...representation, SubmittedByContact: { Address: null } },
			'update'
		);

		assert.deepStrictEqual(
			publisher.publish.mock.calls.map(({ arguments: [key, , eventType] }) => [key, eventType]),
			[['written-representation', 'update']]
		);
	});
});
