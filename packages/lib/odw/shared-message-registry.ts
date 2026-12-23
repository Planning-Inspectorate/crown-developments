import type { MessageRegistry } from './odw-publisher.ts';
import { mapRepresentationToOdwSchema } from './mappers/written-representations.mapper.ts';

export const sharedMessageRegistry = {
	'written-representation': {
		topic: 'applications-representation',
		schemaId: 'applications-representation.schema.json',
		mapper: mapRepresentationToOdwSchema
	}
} as const satisfies MessageRegistry;

export type SharedMessageRegistry = typeof sharedMessageRegistry;
