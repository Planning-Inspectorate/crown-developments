import type { UkAddress } from './component-types/address.type.ts';
import type { ContactDetails } from './component-types/contact-details.type.ts';
import type {
	ApplicationVariant,
	AdviceRequestedVariant,
	ApplicationClassificationOption,
	ApplicationTypeOption,
	ApplicantUsingAgentOption,
	SecondaryLocalPlanningAuthorityOption
} from '../types/create-case-options.types.ts';

export type TestTag = 'smoke' | 'regression';

type CreateCaseJourneyBase = {
	name: string;
	variant: ApplicationVariant;
	applicationType: ApplicationTypeOption;
	lpaContactDetails?: Partial<ContactDetails>;
	hasSecondaryLocalPlanningAuthority: SecondaryLocalPlanningAuthorityOption;
	secondaryLpaContactDetails?: Partial<ContactDetails>;
	hasAgent: ApplicantUsingAgentOption;
	agentOrganisationName?: string;
	agentOrganisationAddress?: Partial<UkAddress>;
	applicantType: 'individual';
	applicantContacts?:
		readonly [] | readonly [Partial<ContactDetails>] | readonly [Partial<ContactDetails>, Partial<ContactDetails>];
	agentContacts?: readonly [Partial<ContactDetails>] | readonly [Partial<ContactDetails>, Partial<ContactDetails>];
	tags: readonly TestTag[];
};

export type PreApplicationCreateCaseJourney = CreateCaseJourneyBase & {
	variant: 'preApplication';
	adviceRequested?: never;
	preApplicationReference?: never;
	applicationClassification?: never;
};

export type ApplicationCreateCaseJourney = CreateCaseJourneyBase & {
	variant: 'application';
	adviceRequested: AdviceRequestedVariant;
	preApplicationReference?: string;
	applicationClassification: ApplicationClassificationOption;
};

export type CreateCaseJourney = PreApplicationCreateCaseJourney | ApplicationCreateCaseJourney;

export type CreateCaseUtilityOptions = {
	stopAt?: 'applicantType';
	fullValidation?: boolean;
	validateCheckAnswers?: boolean;
};
