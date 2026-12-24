import type { SiteInput } from './site-details.type.ts';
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

export type TestTag = 'smoke' | 'regression' | 'full-regression';

export type ApplicantOrganisationInput = {
	name?: string;
	/** Omit for generated values, or pass {} for a blank address. */
	address?: Partial<UkAddress>;
	/** One generated contact by default. An agent allows an empty list. */
	contacts?: readonly Partial<ContactDetails>[];
};

type Applicant =
	| {
			applicantType: 'individual';
			applicantContacts?: readonly Partial<ContactDetails>[];
			applicantOrganisations?: never;
	  }
	| {
			applicantType: 'organisation';
			applicantOrganisations: readonly [ApplicantOrganisationInput, ...ApplicantOrganisationInput[]];
			applicantContacts?: never;
	  };

type CreateCaseJourneyBase = Applicant & {
	site?: SiteInput;
	name: string;
	variant: ApplicationVariant;
	applicationType: ApplicationTypeOption;
	localPlanningAuthority?: string;
	lpaContactDetails?: Partial<ContactDetails>;
	hasSecondaryLocalPlanningAuthority: SecondaryLocalPlanningAuthorityOption;
	secondaryLpaContactDetails?: Partial<ContactDetails>;
	hasAgent: ApplicantUsingAgentOption;
	agentOrganisationName?: string;
	agentOrganisationAddress?: Partial<UkAddress>;
	agentContacts?: readonly [Partial<ContactDetails>, ...Partial<ContactDetails>[]];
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
	stopAt?: 'applicantType' | 'applicantContacts' | 'siteAddress';
	fullValidation?: boolean;
	validateCheckAnswers?: boolean;
};
