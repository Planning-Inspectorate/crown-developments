import { SiteDetailsPage } from './site-details.page.ts';
import type { Page } from '@playwright/test';

import { AddressUtility } from '../page-components/address.component.ts';
import { CaseCreatedPage } from './case-created.page.ts';
import { CheckAnswersComponent } from '../page-components/check-answers.component.ts';
import { CheckDetailsComponent } from '../page-components/check-details.component.ts';
import { CommonComponent } from '../page-components/common.component.ts';
import { ContactDetailsComponent } from '../page-components/contact-details.component.ts';
import { CoordinatesComponent } from '../page-components/coordinates.component.ts';
import { DateUtility } from '../page-components/date.component.ts';
import { ListboxComponent } from '../page-components/listbox.component.ts';
import { RadioGroupComponent } from '../page-components/radio-group.component.ts';

import { HeaderUtility } from '../page-utilities/header.utility.ts';

import { AdviceRequestedPage } from './advice-requested.page.ts';
import { ApplicantTypePage } from './applicant-organisation-or-individual.page.ts';
import { AddApplicantContactDetailsPage } from './add-applicant-contact-details.page.ts';
import { CheckApplicantContactDetailsPage } from './applicant-contact-details.page.ts';
import { ApplicantOrganisationNamePage } from './applicant-organisation-name.page.ts';
import { ApplicantOrganisationAddressPage } from './applicant-organisation-address.page.ts';
import { CheckApplicantOrganisationsPage } from './applicant-organisation-details.page.ts';
import { AddAgentContactDetailsPage } from './add-agent-contact-details.page.ts';
import { AgentOrganisationAddressPage } from './agent-organisation-address.page.ts';
import { AgentOrganisationNamePage } from './agent-organisation-name.page.ts';
import { ApplicantUsingAgentPage } from './applicant-using-agent.page.ts';
import { ApplicationClassificationPage } from './application-classification.page.ts';
import { PreApplicationOrApplicationPage } from './pre-application-or-application.page.ts';
import { ApplicationTypePage } from './application-type.page.ts';
import { CasesPage } from './cases.page.ts';
import { LoginMicrosoftPage } from './microsoft-login.page.ts';
import { LPAContactDetailsPage } from './lpa-contact-detail.page.ts';
import { PreApplicationReferencePage } from './pre-application-reference.page.ts';
import { SecondaryLocalPlanningAuthorityPage } from './secondary-planning-authority.page.ts';
import { WhichPlanningAuthorityPage } from './which-planning-authority.page.ts';
import { CheckAgentContactDetailsPage } from './agent-contact-details.page.ts';

export class PageManager {
	private readonly page: Page;

	public readonly siteDetails: SiteDetailsPage;
	public readonly address: AddressUtility;
	public readonly caseCreated: CaseCreatedPage;
	public readonly checkAnswers: CheckAnswersComponent;
	public readonly checkDetails: CheckDetailsComponent;
	public readonly common: CommonComponent;
	public readonly contactDetails: ContactDetailsComponent;
	public readonly coordinates: CoordinatesComponent;
	public readonly date: DateUtility;
	public readonly header: HeaderUtility;

	public readonly adviceRequested: AdviceRequestedPage;
	public readonly applicantType: ApplicantTypePage;
	public readonly addApplicantContactDetails: AddApplicantContactDetailsPage;
	public readonly checkApplicantContactDetails: CheckApplicantContactDetailsPage;
	public readonly applicantOrganisationName: ApplicantOrganisationNamePage;
	public readonly applicantOrganisationAddress: ApplicantOrganisationAddressPage;
	public readonly checkApplicantOrganisations: CheckApplicantOrganisationsPage;
	public readonly addAgentContactDetails: AddAgentContactDetailsPage;
	public readonly agentOrganisationAddress: AgentOrganisationAddressPage;
	public readonly agentOrganisationName: AgentOrganisationNamePage;
	public readonly applicantUsingAgent: ApplicantUsingAgentPage;
	public readonly applicationClassification: ApplicationClassificationPage;
	public readonly preApplicationOrApplication: PreApplicationOrApplicationPage;
	public readonly applicationType: ApplicationTypePage;
	public readonly cases: CasesPage;
	public readonly loginMicrosoft: LoginMicrosoftPage;
	public readonly lpaContactDetail: LPAContactDetailsPage;
	public readonly preApplicationReference: PreApplicationReferencePage;
	public readonly secondaryPlanningAuthority: SecondaryLocalPlanningAuthorityPage;
	public readonly whichPlanningAuthority: WhichPlanningAuthorityPage;
	public readonly checkAgentContactDetails: CheckAgentContactDetailsPage;

	constructor(page: Page) {
		this.page = page;
		this.siteDetails = new SiteDetailsPage(page);

		this.address = new AddressUtility(page);
		this.caseCreated = new CaseCreatedPage(page);
		this.checkAnswers = new CheckAnswersComponent(page);
		this.checkDetails = new CheckDetailsComponent(page);
		this.common = new CommonComponent(page);
		this.contactDetails = new ContactDetailsComponent(page);
		this.coordinates = new CoordinatesComponent(page);
		this.date = new DateUtility(page);
		this.header = new HeaderUtility(page);

		this.adviceRequested = new AdviceRequestedPage(page);
		this.applicantType = new ApplicantTypePage(page);
		this.addApplicantContactDetails = new AddApplicantContactDetailsPage(page);
		this.checkApplicantContactDetails = new CheckApplicantContactDetailsPage(page);
		this.applicantOrganisationName = new ApplicantOrganisationNamePage(page);
		this.applicantOrganisationAddress = new ApplicantOrganisationAddressPage(page);
		this.checkApplicantOrganisations = new CheckApplicantOrganisationsPage(page);
		this.addAgentContactDetails = new AddAgentContactDetailsPage(page);
		this.agentOrganisationAddress = new AgentOrganisationAddressPage(page);
		this.agentOrganisationName = new AgentOrganisationNamePage(page);
		this.applicantUsingAgent = new ApplicantUsingAgentPage(page);
		this.applicationClassification = new ApplicationClassificationPage(page);
		this.preApplicationOrApplication = new PreApplicationOrApplicationPage(page);
		this.applicationType = new ApplicationTypePage(page);
		this.cases = new CasesPage(page, this.header);
		this.loginMicrosoft = new LoginMicrosoftPage(page);
		this.lpaContactDetail = new LPAContactDetailsPage(page);
		this.preApplicationReference = new PreApplicationReferencePage(page);
		this.secondaryPlanningAuthority = new SecondaryLocalPlanningAuthorityPage(page);
		this.whichPlanningAuthority = new WhichPlanningAuthorityPage(page);
		this.checkAgentContactDetails = new CheckAgentContactDetailsPage(page);
	}

	/**
	 * Creates a listbox component for a specific input id.
	 */
	public listbox(inputId: string): ListboxComponent {
		return new ListboxComponent(this.page, inputId);
	}

	/**
	 * Creates a radio group component for a specific radio name.
	 */
	public radioGroup(radioName: string): RadioGroupComponent {
		return new RadioGroupComponent(this.page, radioName);
	}
}
