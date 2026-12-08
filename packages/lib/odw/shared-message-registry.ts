import type { MessageRegistry } from './odw-publisher.ts';
import { mapAddressToOdwSchema } from './mappers/address.mapper.ts';

export const sharedMessageRegistry = {
	address: {
		topic: 'address',
		schemaId: 'address.schema.json',
		mapper: mapAddressToOdwSchema
	}
} as const satisfies MessageRegistry;

export type SharedMessageRegistry = typeof sharedMessageRegistry;
