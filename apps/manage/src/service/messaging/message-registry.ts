import type { MessageRegistry } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import { mapApplicationUpdatesToOdwSchema } from './mappers/application-updates.mapper.ts';
import { mapRepresentationToOdwSchema } from './mappers/written-representations.mapper.ts';

export type ManageMessageRegistry = typeof messageRegistry;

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
	}
} as const satisfies MessageRegistry;
