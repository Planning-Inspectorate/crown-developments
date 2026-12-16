import { createContactAddressEvent, publishAddressCreates } from './address-events.ts';
import type { OdwPublisher } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import type { RepresentationOdwPayload } from '@pins/crowndev-lib/odw/representation-include.ts';
import type { ManageMessageRegistry } from './message-registry.ts';

/**
 * Publishes a representation event to the ODW, and if the representation has a contact address, publishes that as well.
 */
export async function publishRepresentationEvents(
	publisher: Pick<OdwPublisher<ManageMessageRegistry>, 'publish'>,
	representation: RepresentationOdwPayload,
	eventType: 'create' | 'update',
	previousAddressId?: string | null
) {
	await publisher.publish('written-representation', representation, eventType);

	const address = representation?.SubmittedByContact?.Address;
	if (!address || address.id === previousAddressId) return;

	const event = createContactAddressEvent(address, representation.applicationId, representation.Application.reference);
	if (!event) return;

	await publishAddressCreates(publisher, [event]);
}
