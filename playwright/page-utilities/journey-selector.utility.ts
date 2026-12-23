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
