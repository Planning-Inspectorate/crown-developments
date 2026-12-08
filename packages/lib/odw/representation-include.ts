import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';

export const representationOdwInclude = {
	Application: { select: { reference: true } },
	SubmittedByContact: {
		include: {
			Address: true
		}
	},
	// Represented contacts shouldn't have addresses.
	RepresentedContact: true,
	Attachments: true
} as const satisfies Prisma.RepresentationInclude;

export type RepresentationOdwPayload = Prisma.RepresentationGetPayload<{
	include: typeof representationOdwInclude;
}>;
