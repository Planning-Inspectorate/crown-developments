import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { collectNewCrownAddressEvents, createContactAddressEvent, publishAddressCreates } from './address-events.ts';
import type { AddressOdwInput } from './mappers/address.mapper.ts';

const address = (id: string) => ({
	id,
	line1: `${id} street`,
	line2: null,
	townCity: 'Exampleton',
	county: null,
	postcode: 'AB1 2CD'
});

describe('address-events', () => {
	it('should create a Crown contact address event for a representation submitter', () => {
		const event = createContactAddressEvent(address('new-contact'), 'case-1', 'CROWN/2026/0000001');

		assert.deepStrictEqual(event, {
			address: address('new-contact'),
			caseId: 'case-1',
			caseReference: 'CROWN/2026/0000001',
			caseType: 'Crown Development Application',
			addressType: 'contact'
		});
		assert.strictEqual(createContactAddressEvent(undefined, 'case-1', 'CROWN/2026/0000001'), undefined);
	});

	it('should collect only newly persisted Crown site, organisation and contact addresses', () => {
		const existing = {
			id: 'case-1',
			reference: 'CROWN/2026/0000001',
			SiteAddress: address('old-site'),
			siteEasting: null,
			siteNorthing: null,
			Organisations: [
				{
					Organisation: {
						Address: address('old-organisation'),
						OrganisationToContact: [{ Contact: { Address: address('old-contact') } }]
					}
				}
			]
		};
		const updated = {
			...existing,
			SiteAddress: address('new-site'),
			Organisations: [
				...existing.Organisations,
				{
					Organisation: {
						Address: address('new-organisation'),
						OrganisationToContact: [{ Contact: { Address: address('new-contact') } }]
					}
				}
			]
		};

		const events = collectNewCrownAddressEvents([existing], [updated]);

		assert.deepStrictEqual(
			events.map(({ address: value, addressType }) => [value.id, addressType]),
			[
				['new-site', 'site'],
				['new-organisation', 'organisation'],
				['new-contact', 'contact']
			]
		);
		assert.ok(events.every(({ caseReference }) => caseReference === 'CROWN/2026/0000001'));
	});

	it('should exclude addresses reused from linked cases and deduplicates genuinely new addresses', () => {
		const child = { id: 'child', reference: 'CROWN/2026/0000001' };
		const parent = {
			id: 'parent',
			reference: 'CROWN/2026/0000002',
			SiteAddress: address('existing-site'),
			Organisations: [
				{
					Organisation: {
						Address: address('existing-organisation'),
						OrganisationToContact: [{ Contact: { Address: address('existing-contact') } }]
					}
				}
			]
		};
		const updated = {
			...child,
			SiteAddress: parent.SiteAddress,
			Organisations: [
				...parent.Organisations,
				{ Organisation: { Address: address('new-organisation') } },
				{ Organisation: { Address: address('new-organisation') } }
			]
		};

		const events = collectNewCrownAddressEvents([child, parent], [updated]);

		assert.strictEqual(events.length, 1);
		assert.strictEqual(events[0].address.id, 'new-organisation');
		assert.strictEqual(events[0].addressType, 'organisation');
		assert.strictEqual(events[0].caseId, child.id);
		assert.strictEqual(events[0].caseReference, child.reference);
	});

	it('should publish each new address once as a create event', async () => {
		const publish = mock.fn(async () => {});
		const event: AddressOdwInput = {
			address: address('new-site'),
			caseId: 'case-1',
			caseReference: 'CROWN/2026/0000001',
			caseType: 'Crown Development Application',
			addressType: 'site'
		};

		await publishAddressCreates({ publish }, [event, event]);

		assert.strictEqual(publish.mock.callCount(), 1);
		assert.deepStrictEqual(publish.mock.calls[0].arguments, ['address', event, 'create']);
	});
});
