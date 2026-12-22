import { type PreApplicationCreateCaseJourney } from '../types/create-case-journey.type.ts';

const individualJourneys = [
	{
		name: 'Pre-application > Planning permission > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Pre-application > Planning permission > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Planning permission > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Planning permission > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		applicantType: 'individual',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Pre-application > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'preApplication',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		applicantType: 'individual',
		tags: ['regression']
	},
	{
		name: 'Pre-application > Planning permission > No secondary LPA > Agent > Skip applicant contact',
		variant: 'preApplication',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		applicantType: 'individual',
		applicantContacts: [],
		tags: ['regression']
	}
] as const satisfies readonly PreApplicationCreateCaseJourney[];

// Mirror each route without maintaining a second copy of the LPA and agent combinations.
const organisationJourneys = individualJourneys.map((journey) => {
	const { applicantContacts, ...base }: typeof journey & { applicantContacts?: readonly [] } = journey;
	const smoke =
		journey.applicationType === 'planningPermission' &&
		journey.hasSecondaryLocalPlanningAuthority === 'no' &&
		!applicantContacts;
	return {
		...base,
		name: `${journey.name} > Organisation`,
		applicantType: 'organisation',
		applicantOrganisations: [{ contacts: applicantContacts }],
		tags: smoke ? (['smoke', 'regression'] as const) : (['regression'] as const)
	} as const;
});
export const preApplicationCreateCaseJourneys = [
	...individualJourneys,
	...organisationJourneys
] as const satisfies readonly PreApplicationCreateCaseJourney[];
