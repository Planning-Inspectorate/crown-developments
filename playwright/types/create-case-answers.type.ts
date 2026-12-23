import type { SiteDetails } from './site-details.type.ts';
import type { UkAddress } from './component-types/address.type.ts';
import type { ContactDetails } from './component-types/contact-details.type.ts';

import type { ApplicantTypeOption } from './create-case-options.types.ts';

export type ApplicantOrganisation = { name: string; address: UkAddress };
export type ApplicantContact = ContactDetails & { organisationName?: string };

export type CreateCaseCapturedAnswers = {
	site?: SiteDetails;
	journeyName: string;
	applicationStage: string;
	adviceRequested?: string;
	preApplicationReference?: string;
	applicationClassification?: string;
	applicationType: string;
	localPlanningAuthority: string;
	lpaContactDetails: ContactDetails;
	hasSecondaryLocalPlanningAuthority: string;
	secondaryLocalPlanningAuthority?: string;
	secondaryLpaContactDetails?: ContactDetails;
	hasAgent: string;
	agentOrganisationName?: string;
	agentOrganisationAddress?: UkAddress;
	applicantType?: ApplicantTypeOption;
	applicantOrganisations?: ApplicantOrganisation[];
	applicantContacts?: ApplicantContact[];
	agentContacts?: ContactDetails[];
};
