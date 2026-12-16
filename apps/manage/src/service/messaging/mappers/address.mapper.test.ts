import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getCachedAjv } from '@pins/crowndev-lib/odw/cached-ajv.ts';
import { mapAddressToOdwSchema } from './address.mapper.ts';

const SCHEMA_ID = 'address.schema.json';

describe('address.mapper', () => {
	it('should map a persisted address into the ODW schema shape', async () => {
		const payload = mapAddressToOdwSchema({
			address: {
				id: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
				line1: '1 Example Street',
				line2: null,
				townCity: 'Exampleton',
				county: null,
				postcode: 'AB1 2CD'
			},
			caseId: 'BBBBBBBB-1234-1234-1234-BBBBBBBBBBBB',
			caseReference: 'CROWN/2025/12345',
			caseType: 'Crown Development Application',
			addressType: 'site',
			easting: 123456,
			northing: 654321
		});

		assert.deepStrictEqual(payload, {
			addressId: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
			addressType: 'site',
			caseReference: 'CROWN/2025/12345',
			caseId: 'BBBBBBBB-1234-1234-1234-BBBBBBBBBBBB',
			caseType: 'Crown Development Application',
			line1: '1 Example Street',
			line2: null,
			townCity: 'Exampleton',
			county: null,
			postcode: 'AB1 2CD',
			easting: '123456',
			northing: '654321'
		});

		const validate = (await getCachedAjv()).getSchema(SCHEMA_ID);
		assert.ok(validate, `${SCHEMA_ID} not registered`);
		assert.strictEqual(validate(payload), true, JSON.stringify(validate.errors));
	});

	it('should map organization and contact address types', () => {
		const address = {
			id: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
			line1: null,
			line2: null,
			townCity: null,
			county: null,
			postcode: null
		};

		for (const addressType of ['organisation', 'contact'] as const) {
			const payload = mapAddressToOdwSchema({
				address,
				caseId: 'BBBBBBBB-1234-1234-1234-BBBBBBBBBBBB',
				caseReference: 'CROWN/2025/12345',
				caseType: 'Crown Development Application',
				addressType
			});

			assert.strictEqual(payload.addressType, addressType);
			assert.strictEqual('easting' in payload, false);
			assert.strictEqual('northing' in payload, false);
		}
	});

	it('should map explicit null coordinates to null', () => {
		const payload = mapAddressToOdwSchema({
			address: {
				id: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
				line1: null,
				line2: null,
				townCity: null,
				county: null,
				postcode: null
			},
			caseId: 'BBBBBBBB-1234-1234-1234-BBBBBBBBBBBB',
			caseReference: 'CROWN/2025/12345',
			caseType: 'Crown Development Application',
			addressType: 'site',
			easting: null,
			northing: null
		});

		assert.deepStrictEqual(payload.easting, null);
		assert.deepStrictEqual(payload.northing, null);
	});
});
