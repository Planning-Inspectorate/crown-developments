import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';

export type AddressType = 'site' | 'organisation' | 'contact';

export type AddressRecord = Prisma.AddressGetPayload<object>;

// Defined locally because Schemas.Address in @planning-inspectorate/data-model merges several conflicting definitions.
// TODO: switch back to Schemas.Address once the data-model package resolves this.
/**
 * A schema to define the structure of an Address object in PINS.
 */
export interface Address {
	/**
	 * The source system Primary Key for an address.
	 */
	addressId: string;
	/**
	 * ODW Address Dimension Primary Key.
	 */
	addressDimKey?: number | null;
	/**
	 * The type of thing this address is for.
	 */
	addressType?: 'site' | 'neighbouring' | 'organisation' | 'contact';
	/**
	 * Business Key for the related case
	 */
	caseReference: string;
	/**
	 * The unique ID for the case this representation belongs to.
	 */
	caseId: string;
	/**
	 * The type of case this representation is for.
	 */
	caseType: string;
	/**
	 * Some sites may have a postcode, but do not have postal addresses.
	 */
	description?: string | null;
	line1?: string | null;
	line2?: string | null;
	townCity?: string | null;
	county?: string | null;
	postcode?: string | null;
	country?: string | null;
	easting?: string | null;
	northing?: string | null;
	latitudeWGS84?: number | null;
	longitudeWGS84?: number | null;
	/**
	 * The Unique Property Reference Number (UPRN) is a unique number (a geocode) for every addressable location - e.g., a building, a bus stop, a post box, a feature in the landscape, or a defibrillator - in Great Britain.
	 */
	UPRN?: string | null;
}

export interface AddressOdwInput {
	address: AddressRecord;
	caseId: string;
	caseReference: string;
	caseType: string;
	addressType: AddressType;
	easting?: number | null;
	northing?: number | null;
}

export function mapAddressToOdwSchema(input: AddressOdwInput): Address {
	return {
		addressId: input.address.id,
		addressType: input.addressType,
		caseReference: input.caseReference,
		caseId: input.caseId,
		caseType: input.caseType,
		line1: input.address.line1,
		line2: input.address.line2,
		townCity: input.address.townCity,
		county: input.address.county,
		postcode: input.address.postcode,
		...(input.easting !== undefined && { easting: input.easting?.toString() ?? null }),
		...(input.northing !== undefined && { northing: input.northing?.toString() ?? null })
	};
}
