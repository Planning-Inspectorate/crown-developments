import { DETAIL_LIMITS } from '../page-components/check-details.component.ts';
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

export function maximumContactsJourney(kind: 'agent' | 'applicant'): PreApplicationCreateCaseJourney {
	const base = {
		name: 'Maximum ' + kind + ' contacts',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	} as const;
	return kind === 'agent'
		? {
				...base,
				hasAgent: 'yes',
				agentContacts: [{}, ...Array.from({ length: DETAIL_LIMITS.agentContacts - 1 }, () => ({}))]
			}
		: {
				...base,
				hasAgent: 'no',
				applicantContacts: Array.from({ length: DETAIL_LIMITS.applicantContacts }, () => ({}))
			};
}

// One generated contact per organisation, alongside a full agent contact list.
export function maximumDetailsJourney(): PreApplicationCreateCaseJourney {
	if (Number(DETAIL_LIMITS.applicantContacts) !== Number(DETAIL_LIMITS.applicantOrganisations))
		throw new Error('The one-to-one boundary scenario requires equal organisation and contact limits');
	const organisation = () => ({ contacts: [{}] });
	return {
		...organisationJourney(true, [
			organisation(),
			...Array.from({ length: DETAIL_LIMITS.applicantOrganisations - 1 }, organisation)
		]),
		name: 'Maximum agent contacts, applicant organisations and linked contacts',
		agentContacts: [{}, ...Array.from({ length: DETAIL_LIMITS.agentContacts - 1 }, () => ({}))],
		tags: ['full-regression']
	};
}
