import type { YesNoOption, PlanningAuthorityType } from './common.types.ts';

export type ApplicationVariant = 'application' | 'preApplication';

export type AdviceRequestedVariant = 'pins' | 'council' | 'no';

export type PreApplicationReferenceVariant = Exclude<AdviceRequestedVariant, 'no'>;

export type ApplicationClassificationOption = 'major' | 'nonMajor';

export type ApplicationTypeOption =
	| 'planningPermission'
	| 'outlinePlanningPermissionSomeReserved'
	| 'outlinePlanningPermissionAllReserved'
	| 'approvalOfReservedMatters'
	| 'planningPermissionAndListedBuildingConsent';

export type ApplicantUsingAgentOption = YesNoOption;

export type SecondaryLocalPlanningAuthorityOption = YesNoOption;

export type LPAContactDetailsType = PlanningAuthorityType;

export type WhichPlanningAuthorityType = PlanningAuthorityType;

export type ApplicantTypeOption = 'organisation' | 'individual';
