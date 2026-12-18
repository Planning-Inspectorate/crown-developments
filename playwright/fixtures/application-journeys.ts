import { type ApplicationCreateCaseJourney } from '../types/create-case-journey.type.ts';

export const applicationCreateCaseJourneys = [
	{
		name: 'Application > PINS advice > Major > Planning permission > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Application > PINS advice > Major > Planning permission > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Planning permission > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Planning permission > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Major > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > PINS advice > Non-major > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'pins',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Application > Council advice > Major > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Major > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > Council advice > Non-major > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'council',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Major > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'major',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermission',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with some matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with some matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with some matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with some matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionSomeReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with all matters reserved > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with all matters reserved > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with all matters reserved > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Outline planning permission with all matters reserved > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'outlinePlanningPermissionAllReserved',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Approval of reserved matters following outline approval > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Approval of reserved matters following outline approval > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['smoke', 'regression']
	},
	{
		name: 'Application > No advice > Non-major > Approval of reserved matters following outline approval > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Approval of reserved matters following outline approval > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'approvalOfReservedMatters',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission and listed building consent > No secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission and listed building consent > No secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'no',
		hasAgent: 'yes',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission and listed building consent > Secondary LPA > No agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'no',
		tags: ['regression']
	},
	{
		name: 'Application > No advice > Non-major > Planning permission and listed building consent > Secondary LPA > Agent',
		variant: 'application',
		adviceRequested: 'no',
		applicationClassification: 'nonMajor',
		applicationType: 'planningPermissionAndListedBuildingConsent',
		hasSecondaryLocalPlanningAuthority: 'yes',
		hasAgent: 'yes',
		tags: ['regression']
	}
] as const satisfies readonly ApplicationCreateCaseJourney[];
