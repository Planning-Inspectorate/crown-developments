import type { MessageRegistry } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import { mapAddressToOdwSchema } from './mappers/address.mapper.ts';
import { mapApplicationUpdatesToOdwSchema } from './mappers/application-updates.mapper.ts';
import { mapRepresentationToOdwSchema } from './mappers/written-representations.mapper.ts';
import { mapCrownDevelopmentToOdwSchema } from './mappers/crown-development.mapper.ts';

export const messageRegistry = {
	'application-update': {
		topic: 'applications-application-update',
		schemaId: 'applications-application-update.schema.json',
		mapper: mapApplicationUpdatesToOdwSchema
	},
	'written-representation': {
		topic: 'applications-representation',
		schemaId: 'applications-representation.schema.json',
		mapper: mapRepresentationToOdwSchema
	},
	address: {
		topic: 'address',
		schemaId: 'address.schema.json',
		mapper: mapAddressToOdwSchema
	},
	'crown-development': {
		topic: 'applications-crowndev-application',
		schemaId: 'applications-crowndev-application.schema.json',
		mapper: mapCrownDevelopmentToOdwSchema
	}
} as const satisfies MessageRegistry;

export type ManageMessageRegistry = typeof messageRegistry;
