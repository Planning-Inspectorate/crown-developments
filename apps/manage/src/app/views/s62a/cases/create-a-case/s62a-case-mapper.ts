import { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import {
	APPLICANT_TYPE_ID,
	MAJOR_OR_NON_MAJOR_ID,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID,
	S62A_STATUS_ID,
	SITE_AREA_UNIT_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import type { YesNo } from '@pins/crowndev-lib/util/types.ts';
import { type Address, yesNoToBoolean } from '@planning-inspectorate/dynamic-forms';
import type { AgentContactAnswer, ApplicantContactAnswer, ApplicantOrganisationAnswer } from '../util/party-types.ts';

export interface S62aCreateCaseAnswers {
	// LPA Details
	lpaId: string;
	lpaFirstName?: string;
	lpaLastName?: string;
	lpaEmailAddress?: string;
	lpaPhoneNumber?: string;
	hasSecondaryLpa?: YesNo;
	secondaryLpaId?: string;
	secondaryLpaFirstName?: string;
	secondaryLpaLastName?: string;
	secondaryLpaEmailAddress?: string;
	secondaryLpaPhoneNumber?: string;

	// Pre-application advice
	preApplicationAdviceId?: string;
	preApplicationCaseId?: string;
	preApplicationReference?: string;

	// Agent
	hasAgent: YesNo;
	agentName?: string;
	agentAddress?: Address;
	manageAgentContactDetails?: AgentContactAnswer[];

	// Applicant
	applicantType?: 'organisation' | 'individual';
	manageApplicantOrganisations?: ApplicantOrganisationAnswer[];
	manageApplicantContactDetails?: ApplicantContactAnswer[];

	// Site & Case Details
	applicationType: string;
	applicationClassification?: string;
	applicationPhase?: string;
	siteAddress?: Address;
	siteEasting?: string;
	siteNorthing?: string;
	siteAreaHectares?: string;
	siteAreaSquareMetres?: string;
	developmentDescription: string;
	expectedSubmissionDate: string;

	// Dates
	notificationReceivedDate?: string;
}

export interface CanonicalParty {
	role: string;
	type: 'organisation' | 'contact';
	organisation?: Prisma.OrganisationCreateInput;
	contacts?: Prisma.ContactCreateInput[];
	contact?: Prisma.ContactCreateInput;
}

export interface CasePartiesModel {
	parties: CanonicalParty[];
}

export interface CreateInputOptions {
	applicants?: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[];
}

/**
 * Mapper class that takes the raw data from the inputs and creates
 * the query needed to insert the data, creating the relevant joins
 * and nests.
 */
export class S62aCaseMapper {
	private answers: S62aCreateCaseAnswers;
	private reference: string;
	private options: CreateInputOptions;
	private startingStatus: string;

	constructor(answers: S62aCreateCaseAnswers, reference: string, options: CreateInputOptions = {}) {
		this.answers = answers;
		this.startingStatus = this.getStartingStatus();
		this.reference = reference;
		this.options = options;
	}

	/**
	 * Transforms the S62A journey answers into a Prisma Create Input payload.
	 * Creates the basic object first, then runs separate functions to do
	 * the more complex joins (e.g. to organisations, lpas etc.)
	 */
	public generateCreateInput(): Prisma.S62aCaseCreateInput {
		this.validateRequiredFields();

		// The details that aren't specific to this case are created on its shared details
		const sharedDetails: Prisma.S62aSharedCaseDetailsCreateWithoutCasesInput = {
			description: this.answers.developmentDescription || '',
			hasAgent: yesNoToBoolean(this.answers.hasAgent),
			hasSecondaryLpa: yesNoToBoolean(this.answers.hasSecondaryLpa),

			Lpa: { connect: { id: this.answers.lpaId } },

			siteEasting: this.answers.siteEasting ? parseInt(this.answers.siteEasting, 10) : undefined,
			siteNorthing: this.answers.siteNorthing ? parseInt(this.answers.siteNorthing, 10) : undefined,

			ApplicantType: { connect: { id: this.answers.applicantType } }
		};

		const input: Prisma.S62aCaseCreateInput = {
			reference: this.reference,

			Type: { connect: { id: this.answers.applicationType } },

			expectedSubmissionDate: new Date(this.answers.expectedSubmissionDate),

			S62aStatus: { connect: { id: this.startingStatus } },

			SharedDetails: { create: sharedDetails }
		};

		this.mapLookups(input, sharedDetails);
		this.mapPreApplicationAdvice(sharedDetails);
		this.mapLpaContacts(sharedDetails);
		this.mapSiteDetails(sharedDetails);
		this.mapApplicantsAndAgents(sharedDetails);
		this.mapDates(input);

		return input;
	}

	private getStartingStatus(): string {
		if (this.answers.applicationPhase === PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION) {
			return S62A_STATUS_ID.PRE_NOTIFIED;
		}
		return S62A_STATUS_ID.NEW;
	}

	private validateRequiredFields(): void {
		if (!this.answers.applicationType) {
			throw new Error('Cannot create S62aCase: missing required applicationType');
		}
		if (!this.answers.lpaId) {
			throw new Error('Cannot create S62aCase: missing required lpaId');
		}
	}

	/**
	 * Creates the S62aDates and joins, only 1 question is asked on this table
	 */
	private mapDates(input: Prisma.S62aCaseCreateInput): void {
		if (this.answers.notificationReceivedDate) {
			input.S62aDates = {
				create: {
					notificationReceivedDate: new Date(this.answers.notificationReceivedDate)
				}
			};
		}
	}

	private mapLookups(
		input: Prisma.S62aCaseCreateInput,
		sharedDetails: Prisma.S62aSharedCaseDetailsCreateWithoutCasesInput
	): void {
		// Pre-applications default to major, as they are always major applications
		const classificationId =
			this.answers.applicationPhase === PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
				? MAJOR_OR_NON_MAJOR_ID.MAJOR
				: this.answers.applicationClassification;
		if (classificationId) {
			sharedDetails.Classification = { connect: { id: classificationId } };
		}

		if (this.answers.applicationPhase) {
			input.ApplicationPhase = { connect: { id: this.answers.applicationPhase } };
		}
	}

	private mapPreApplicationAdvice(sharedDetails: Prisma.S62aSharedCaseDetailsCreateWithoutCasesInput): void {
		if (this.answers.applicationPhase !== PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION) return;

		const adviceId = this.answers.preApplicationAdviceId;
		if (!adviceId) return;

		sharedDetails.PreApplicationAdvice = { connect: { id: adviceId } };

		if (adviceId === PRE_APPLICATION_ADVICE_ID.PINS && this.answers.preApplicationCaseId) {
			sharedDetails.PreApplicationCase = { connect: { id: this.answers.preApplicationCaseId } };
		} else if (adviceId === PRE_APPLICATION_ADVICE_ID.COUNCIL && this.answers.preApplicationReference) {
			sharedDetails.preApplicationReference = this.answers.preApplicationReference.trim();
		}
	}

	private mapLpaContacts(sharedDetails: Prisma.S62aSharedCaseDetailsCreateWithoutCasesInput): void {
		const lpaContact = this.buildLpaContactCreate(
			this.answers.lpaFirstName,
			this.answers.lpaLastName,
			this.answers.lpaEmailAddress,
			this.answers.lpaPhoneNumber
		);

		if (lpaContact) {
			sharedDetails.LpaContact = lpaContact;
		}

		if (yesNoToBoolean(this.answers.hasSecondaryLpa) && this.answers.secondaryLpaId) {
			sharedDetails.SecondaryLpa = { connect: { id: this.answers.secondaryLpaId } };

			const secondaryLpaContact = this.buildLpaContactCreate(
				this.answers.secondaryLpaFirstName,
				this.answers.secondaryLpaLastName,
				this.answers.secondaryLpaEmailAddress,
				this.answers.secondaryLpaPhoneNumber
			);

			if (secondaryLpaContact) {
				sharedDetails.SecondaryLpaContact = secondaryLpaContact;
			}
		}
	}

	/**
	 * Builds out an LPA contact create, making sure that there is at least one
	 * thing provided for us to create the contact (e.g. name, email, phone number),
	 * otherwise return undefined
	 */
	private buildLpaContactCreate(firstName?: string, lastName?: string, email?: string, telephoneNumber?: string) {
		const contact = {
			firstName: firstName?.trim() || undefined,
			lastName: lastName?.trim() || undefined,
			email: email?.trim() || undefined,
			telephoneNumber: telephoneNumber?.trim() || undefined
		};

		const hasAnyContactDetail = Object.values(contact).some(Boolean);
		return hasAnyContactDetail ? { create: contact } : undefined;
	}

	private mapSiteDetails(sharedDetails: Prisma.S62aSharedCaseDetailsCreateWithoutCasesInput): void {
		if (this.hasAnswer('siteAddress') && this.answers.siteAddress) {
			sharedDetails.SiteAddress = {
				create: this.toAddressInput(this.answers.siteAddress)
			};
		}

		if (this.answers.siteAreaHectares) {
			sharedDetails.siteAreaInSquareMetres = new Prisma.Decimal(this.answers.siteAreaHectares).times(10000);
			sharedDetails.SiteAreaOriginalUnit = { connect: { id: SITE_AREA_UNIT_ID.HECTARES } };
		} else if (this.answers.siteAreaSquareMetres) {
			sharedDetails.siteAreaInSquareMetres = new Prisma.Decimal(this.answers.siteAreaSquareMetres);
			sharedDetails.SiteAreaOriginalUnit = { connect: { id: SITE_AREA_UNIT_ID.METRES_SQUARED } };
		}
	}

	private mapApplicantsAndAgents(sharedDetails: Prisma.S62aSharedCaseDetailsCreateWithoutCasesInput): void {
		if (this.options.applicants) {
			sharedDetails.S62aToApplicants = { create: this.options.applicants };
			return;
		}

		const model = this.extractCasePartiesModel();
		const applicantsCreate = this.toNestedApplicantCreates(model);

		if (applicantsCreate.length > 0) {
			sharedDetails.S62aToApplicants = { create: applicantsCreate };
		}
	}

	private extractCasePartiesModel(): CasePartiesModel {
		const parties = [...this.extractApplicantParties()];
		const agent = this.extractAgentParty();

		if (agent) {
			parties.push(agent);
		}

		return { parties };
	}

	private validateOrphanedContacts(): void {
		if (this.answers.applicantType !== APPLICANT_TYPE_ID.ORGANISATION) return;
		if (!this.answers.manageApplicantOrganisations || !this.answers.manageApplicantContactDetails) return;

		this.answers.manageApplicantContactDetails.forEach((contact) => {
			const selector = contact.applicantContactOrganisation;
			if (!selector) throw new Error('Unable to match applicant contact to organisation - no valid selector');

			if (this.answers.manageApplicantOrganisations?.some((org) => org.id && org.id === selector)) return;

			throw new Error(`Found an orphaned contact with selector "${selector}": ${contact.applicantContactEmail}`);
		});
	}

	private extractApplicantParties(): CanonicalParty[] {
		if (!this.answers.applicantType) return [];

		if (this.answers.applicantType === APPLICANT_TYPE_ID.ORGANISATION && this.answers.manageApplicantOrganisations) {
			this.validateOrphanedContacts();

			return this.answers.manageApplicantOrganisations.map((org) => {
				const organisationCreate: Prisma.OrganisationCreateInput = {
					name: org.organisationName.trim(),
					Address:
						org.organisationAddress && Object.values(org.organisationAddress).some((v) => !!v)
							? { create: this.toAddressInput(org.organisationAddress) }
							: undefined
				};

				let contacts: Prisma.ContactCreateInput[] = [];
				if (this.answers.manageApplicantContactDetails) {
					const linkedContacts = this.answers.manageApplicantContactDetails.filter(
						(contact) => contact.applicantContactOrganisation === org.id
					);
					contacts = linkedContacts.map((contact) => this.extractApplicantContactFields(contact));
				}

				return {
					role: ORGANISATION_ROLES_ID.APPLICANT,
					type: APPLICANT_TYPE_ID.ORGANISATION,
					organisation: organisationCreate,
					contacts
				};
			});
		}

		if (this.answers.applicantType === 'individual' && this.answers.manageApplicantContactDetails) {
			return this.answers.manageApplicantContactDetails.map((contact) => ({
				role: ORGANISATION_ROLES_ID.APPLICANT,
				type: 'contact',
				contact: this.extractApplicantContactFields(contact)
			}));
		}

		return [];
	}

	private extractAgentParty(): CanonicalParty | null {
		if (!this.hasAnswer('hasAgent') || !yesNoToBoolean(this.answers.hasAgent)) {
			return null;
		}

		if (!this.answers.manageAgentContactDetails) {
			throw new Error('Agent contacts are required when the case has an agent');
		}

		if (!this.answers.agentName) {
			throw new Error('Agent name is required when the case has an agent');
		}

		const contacts = this.answers.manageAgentContactDetails.map((contact) => this.extractAgentContactFields(contact));

		return {
			role: ORGANISATION_ROLES_ID.AGENT,
			type: APPLICANT_TYPE_ID.ORGANISATION,
			organisation: {
				name: this.answers.agentName.trim(),
				Address:
					this.answers.agentAddress && Object.values(this.answers.agentAddress).some((v) => !!v)
						? { create: this.toAddressInput(this.answers.agentAddress) }
						: undefined
			},
			contacts
		};
	}

	private toNestedApplicantCreates(model: CasePartiesModel): Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[] {
		const creates: Prisma.S62aToApplicantCreateWithoutSharedDetailsInput[] = [];

		for (const party of model.parties) {
			if (party.type === APPLICANT_TYPE_ID.ORGANISATION && party.organisation) {
				const organisationCreate: Prisma.OrganisationCreateInput = { ...party.organisation };

				if (party.contacts && party.contacts.length > 0) {
					organisationCreate.OrganisationToContact = {
						create: party.contacts.map((contact) => ({
							Contact: { create: contact }
						}))
					};
				}

				creates.push({
					Role: { connect: { id: party.role } },
					Organisation: { create: organisationCreate }
				});
			} else if (party.type === 'contact' && party.contact) {
				creates.push({
					Role: { connect: { id: party.role } },
					Contact: { create: party.contact }
				});
			}
		}

		return creates;
	}

	private extractApplicantContactFields(contact: ApplicantContactAnswer): Prisma.ContactCreateInput {
		return {
			firstName: contact.applicantFirstName || null,
			lastName: contact.applicantLastName || null,
			email: contact.applicantContactEmail || null,
			telephoneNumber: contact.applicantContactTelephoneNumber || null
		};
	}

	private extractAgentContactFields(contact: AgentContactAnswer): Prisma.ContactCreateInput {
		return {
			firstName: contact.agentFirstName || null,
			lastName: contact.agentLastName || null,
			email: contact.agentContactEmail || null,
			telephoneNumber: contact.agentContactTelephoneNumber || null
		};
	}

	private toAddressInput(address: Address) {
		return {
			line1: address.addressLine1,
			line2: address.addressLine2,
			townCity: address.townCity,
			county: address.county,
			postcode: address.postcode
		};
	}

	private hasAnswer(key: keyof S62aCreateCaseAnswers): boolean {
		const value = this.answers[key];
		return Array.isArray(value) ? value.length > 0 : Boolean(value);
	}
}
