import { CASE_TYPE } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import type { OdwPublisher } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import type { AddressOdwInput, AddressRecord } from './mappers/address.mapper.ts';
import type { ManageMessageRegistry } from './message-registry.ts';

type CaseAddressContext = {
	id: string;
	reference: string;
	siteEasting?: number | null;
	siteNorthing?: number | null;
	SiteAddress?: AddressRecord | null;
};
type PartyAddress = {
	Address?: AddressRecord | null;
	OrganisationToContact?: Array<{ Contact?: { Address?: AddressRecord | null } | null }>;
};
type CrownDevelopment = CaseAddressContext & {
	Organisations?: Array<{ Organisation?: PartyAddress | null }>;
};

type AddressPublisher = Pick<OdwPublisher<ManageMessageRegistry>, 'publish'>;

/**
 * Collects all new addresses from a list of Crown Development cases, comparing the before and after states, and returns
 * only the unique new addresses that need to be published to the ODW.
 * Additional existing address IDs can be provided when linked cases are already loaded without their address rows.
 */
export function collectNewCrownAddressEvents(
	before: CrownDevelopment[],
	after: CrownDevelopment[],
	additionalExistingAddressIds: string[] = []
) {
	const existingIds = new Set(collectCrownAddressEvents(before).map(({ address }) => address.id));
	for (const addressId of additionalExistingAddressIds) {
		existingIds.add(addressId);
	}
	return uniqueAddressEvents(collectCrownAddressEvents(after).filter(({ address }) => !existingIds.has(address.id)));
}

/**
 * Publishes a list of address events to the ODW, ensuring that only unique addresses are published.
 */
export async function publishAddressCreates(publisher: AddressPublisher, createdAddresses: AddressOdwInput[]) {
	for (const addressInput of uniqueAddressEvents(createdAddresses)) {
		await publisher.publish('address', addressInput, 'create');
	}
}

/**
 * Creates an address event for a contact address, if the address exists.
 */
export function createContactAddressEvent(
	address: AddressRecord | null | undefined,
	caseId: string,
	caseReference: string
): AddressOdwInput | undefined {
	if (!address) return undefined;

	return {
		address,
		caseId,
		caseReference,
		caseType: CASE_TYPE.crown,
		addressType: 'contact'
	};
}

/**
 * Collects all addresses from a list of Crown Development cases, including the site address, organisation addresses,
 * and contact addresses, and distinguishes between them in order to send the correct addressType to the ODW.
 */
function collectCrownAddressEvents(cases: CrownDevelopment[]): AddressOdwInput[] {
	const events: AddressOdwInput[] = [];

	for (const crownCase of cases) {
		const context = {
			caseId: crownCase.id,
			caseReference: crownCase.reference,
			caseType: CASE_TYPE.crown
		};

		if (crownCase.SiteAddress) {
			events.push({
				...context,
				address: crownCase.SiteAddress,
				addressType: 'site',
				easting: crownCase.siteEasting,
				northing: crownCase.siteNorthing
			});
		}

		const organisations = 'Organisations' in crownCase && crownCase.Organisations ? crownCase.Organisations : [];
		for (const organisationLink of organisations) {
			const organisation = organisationLink.Organisation;
			if (!organisation) continue;

			if (organisation.Address) {
				events.push({ ...context, address: organisation.Address, addressType: 'organisation' });
			}

			// Crown contacts do not have addresses but S62A ones can
			for (const contactLink of organisation.OrganisationToContact ?? []) {
				if (contactLink.Contact?.Address) {
					events.push({ ...context, address: contactLink.Contact.Address, addressType: 'contact' });
				}
			}
		}
	}

	return events;
}

/**
 * Filters a list of address events to only include unique addresses based on their ID.
 */
function uniqueAddressEvents(events: AddressOdwInput[]) {
	const seen = new Set<string>();
	return events.filter(({ address }) => {
		if (seen.has(address.id)) return false;
		seen.add(address.id);
		return true;
	});
}
