import { randomInt } from 'node:crypto';
import { applicationCreateCaseJourneys } from '../fixtures/application-journeys.ts';
import { preApplicationCreateCaseJourneys } from '../fixtures/pre-application-journeys.ts';
import type { CreateCaseJourney } from '../types/create-case-journey.type.ts';

export function getSimpleJourney(variant: CreateCaseJourney['variant']): CreateCaseJourney {
	const routes: readonly CreateCaseJourney[] =
		variant === 'application' ? applicationCreateCaseJourneys : preApplicationCreateCaseJourneys;
	const base = routes.find(
		(j) =>
			j.applicationType === 'planningPermission' &&
			j.applicantType === 'individual' &&
			j.hasAgent === 'no' &&
			j.hasSecondaryLocalPlanningAuthority === 'no' &&
			(j.variant === 'preApplication' || j.adviceRequested === 'no')
	);
	if (!base) throw new Error('Missing simple journey for ' + variant);
	return base;
}

// PINS submissions need a pre-application owned by this test.
const submissionJourneys: readonly CreateCaseJourney[] = [
	...applicationCreateCaseJourneys.filter((journey) => journey.adviceRequested !== 'pins'),
	...preApplicationCreateCaseJourneys
];

export function getRandomSubmissionJourney(variant: CreateCaseJourney['variant']): CreateCaseJourney {
	const eligible = submissionJourneys.filter((journey) => journey.variant === variant);
	if (!eligible.length) throw new Error('No eligible submission fixtures for ' + variant);
	return eligible[randomInt(eligible.length)];
}

// Resolve the fixture before registering tests so a replay never submits an unrelated route.
export function getSubmissionReplay(names: string | undefined): CreateCaseJourney | undefined {
	if (names === undefined) return undefined;
	const name = names.trim();
	if (!name || name.includes(',')) throw new Error('Set JOURNEY_NAMES to one exact fixture name for submission.');
	const matches = submissionJourneys.filter((journey) => journey.name === name);
	if (matches.length !== 1) throw new Error('Expected one eligible non-PINS submission fixture: ' + name);
	return matches[0];
}
