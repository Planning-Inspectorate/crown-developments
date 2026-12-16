import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { APPLICATION_SUB_TYPE_ID, APPLICATION_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { PRE_APPLICATION_OR_APPLICATION_ID } from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import type { S62aCreateCaseAnswers } from './s62a-case-mapper.ts';

/**
 * Shown at the bottom of check your answers when submitting will create a connected application.
 */
export const CONNECTED_APPLICATION_WARNING = 'This will create a second case as part of the connected application.';

type ConnectedApplicationAnswers = Pick<S62aCreateCaseAnswers, 'applicationPhase' | 'applicationType'>;

/**
 * Will these answers create a connected application: a planning permission case and an LBC case?
 *
 * Only applications can be connected. A pre-application with this type is created as a single case.
 */
export function isConnectedApplication(answers: Partial<ConnectedApplicationAnswers> | undefined): boolean {
	return (
		answers?.applicationPhase === PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION &&
		answers?.applicationType === APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT
	);
}

/**
 * The warning for the bottom of check your answers, if there is one.
 */
export function getCheckYourAnswersWarning(
	answers: Partial<ConnectedApplicationAnswers> | undefined
): string | undefined {
	return isConnectedApplication(answers) ? CONNECTED_APPLICATION_WARNING : undefined;
}

/**
 * The reference of the LBC case of a connected application: the planning permission case's reference with /LBC.
 */
export function toLbcReference(reference: string): string {
	return `${reference}/LBC`;
}

/**
 * The planning permission case of a connected application. It's created as normal, along with the
 * shared details both cases use.
 */
export function toConnectedPlanningCreateInput(input: Prisma.S62aCaseCreateInput): Prisma.S62aCaseCreateInput {
	return {
		...input,
		SubType: { connect: { id: APPLICATION_SUB_TYPE_ID.PLANNING_PERMISSION } }
	};
}

/**
 * The LBC case of a connected application. Everything specific to the case is the same as the planning
 * permission case, but it uses the planning permission case's shared details rather than creating its own,
 * and it has no fee.
 */
export function toConnectedLbcCreateInput(
	input: Prisma.S62aCaseCreateInput,
	sharedDetailsId: string
): Prisma.S62aCaseCreateInput {
	return {
		...input,
		SubType: { connect: { id: APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT } },
		SharedDetails: { connect: { id: sharedDetailsId } },
		S62aFees: { create: { hasApplicationFee: false } }
	};
}
