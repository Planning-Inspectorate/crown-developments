import type { UkAddress } from './component-types/address.type.ts';
import type { ContactDetails } from './component-types/contact-details.type.ts';

export type CreateCaseCapturedAnswers = {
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
	applicantType?: 'individual';
	applicantContacts?: ContactDetails[];
	agentContacts?: ContactDetails[];
};
