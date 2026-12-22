import { type PreApplicationCreateCaseJourney } from '../types/create-case-journey.type.ts';

const individualJourneys = [
	{
		name: 'Pre-application > Planning permission > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['smoke', 'regression', 'full-regression']
	},
	{
		name: 'Pre-application > Planning permission > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Planning permission > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Planning permission > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['smoke', 'regression', 'full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['smoke', 'regression', 'full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression', 'full-regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['smoke', 'regression', 'full-regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['full-regression']
	},
	{
		name: 'Pre-application > Planning permission > No secondary LPA > Agent > Skip applicant contact',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		applicantContacts: [],
		tags: ['regression', 'full-regression']
	}
] as const satisfies readonly PreApplicationCreateCaseJourney[];

type RouteName = (typeof individualJourneys)[number]['name'];
const smokeOrganisations = new Set<RouteName>([
	'Pre-application > Planning permission > No secondary LPA > No agent',
	'Pre-application > Planning permission > No secondary LPA > Agent'
]);
const regressionOrganisations = new Set<RouteName>([
	'Pre-application > Outline planning permission with all matters reserved > No secondary LPA > No agent',
	'Pre-application > Planning permission > No secondary LPA > Agent > Skip applicant contact'
]);
// Mirror each route without maintaining a second copy of the LPA and agent combinations.
const organisationJourneys = individualJourneys.map((journey) => {
	const { applicantContacts, ...base }: typeof journey & { applicantContacts?: readonly [] } = journey;
	return {
		...base,
		name: `${journey.name} > Organisation`,
		applicantType: 'organisation',
		applicantOrganisations: [{ contacts: applicantContacts }],
		tags: smokeOrganisations.has(journey.name)
			? (['smoke', 'regression', 'full-regression'] as const)
			: regressionOrganisations.has(journey.name)
				? (['regression', 'full-regression'] as const)
				: (['full-regression'] as const)
	} as const;
});
export const preApplicationCreateCaseJourneys = [
	...individualJourneys,
	...organisationJourneys
] as const satisfies readonly PreApplicationCreateCaseJourney[];
