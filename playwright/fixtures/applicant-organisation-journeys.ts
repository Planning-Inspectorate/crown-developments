import { preApplicationCreateCaseJourneys } from './pre-application-journeys.ts';
import type { PreApplicationCreateCaseJourney, ApplicantOrganisationInput } from '../types/create-case-journey.type.ts';

export function organisationJourney(
	hasAgent: boolean,
	organisations: readonly [ApplicantOrganisationInput, ...ApplicantOrganisationInput[]]
): PreApplicationCreateCaseJourney {
	const base = preApplicationCreateCaseJourneys.find(
		(j) =>
			j.applicantType === 'organisation' &&
			j.applicationType === 'planningPermission' &&
			j.hasSecondaryLocalPlanningAuthority === 'no' &&
			j.hasAgent === (hasAgent ? 'yes' : 'no') &&
			j.applicantOrganisations[0].contacts === undefined
	);
	if (!base || base.applicantType !== 'organisation')
		throw new Error('Missing planning permission organisation fixture');
	return { ...base, applicantOrganisations: organisations };
}

export function multipleOrganisations(hasAgent = false) {
	return organisationJourney(hasAgent, [{ contacts: [{}, {}] }, { contacts: [{}] }]);
}
