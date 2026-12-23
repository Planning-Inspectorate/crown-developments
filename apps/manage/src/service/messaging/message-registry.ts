import type { MessageRegistry } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import { sharedMessageRegistry } from '@pins/crowndev-lib/odw/shared-message-registry.ts';
import { mapAddressToOdwSchema } from './mappers/address.mapper.ts';
import { mapApplicationUpdatesToOdwSchema } from './mappers/application-updates.mapper.ts';
import { mapCrownDevelopmentToOdwSchema } from './mappers/crown-development.mapper.ts';

export const messageRegistry = {
	...sharedMessageRegistry,
	'application-update': {
		topic: 'applications-application-update',
		schemaId: 'applications-application-update.schema.json',
		mapper: mapApplicationUpdatesToOdwSchema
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
