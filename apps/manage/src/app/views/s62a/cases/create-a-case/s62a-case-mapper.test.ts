import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { S62aCaseMapper, type S62aCreateCaseAnswers } from './s62a-case-mapper.ts';
import { ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import {
	APPLICANT_TYPE_ID,
	MAJOR_OR_NON_MAJOR_ID,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID,
	S62A_STATUS_ID,
	SITE_AREA_UNIT_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';

/**
 * The shared details created with the case, which hold the details that aren't specific to one case
 */
function sharedDetailsCreate(input: Prisma.S62aCaseCreateInput) {
	return (input.SharedDetails?.create ?? {}) as Prisma.S62aSharedCaseDetailsCreateWithoutCasesInput;
}

describe('S62aCaseMapper', () => {
	const reference = 'S62A/2026/0000001';
	let baseAnswers: S62aCreateCaseAnswers;

	beforeEach(() => {
		baseAnswers = {
			applicationPhase: 'application',
			applicationType: 'planning-permission',
			lpaId: 'lpa-123',
			developmentDescription: 'A base test development',
			expectedSubmissionDate: '2026-02-01T00:00:00.000Z',
			hasAgent: 'no'
		};
	});

	it(`should always save a pre-application classification as major`, () => {
		for (const applicationClassification of [undefined, MAJOR_OR_NON_MAJOR_ID.NON_MAJOR, MAJOR_OR_NON_MAJOR_ID.MAJOR]) {
			const mapper = new S62aCaseMapper(
				{
					...baseAnswers,
					applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
					applicationClassification
				},
				reference
			);

			assert.deepStrictEqual(sharedDetailsCreate(mapper.generateCreateInput()).Classification, {
				connect: { id: MAJOR_OR_NON_MAJOR_ID.MAJOR }
			});
		}
	});

	it('should preserve the selected non-major classification for an application', () => {
		const mapper = new S62aCaseMapper(
			{
				...baseAnswers,
				applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION,
				applicationClassification: MAJOR_OR_NON_MAJOR_ID.NON_MAJOR
			},
			reference
		);

		assert.deepStrictEqual(sharedDetailsCreate(mapper.generateCreateInput()).Classification, {
			connect: { id: MAJOR_OR_NON_MAJOR_ID.NON_MAJOR }
		});
	});

	describe('Validation', () => {
		it('throws an error if applicationType is missing', () => {
			// We must cast to something here so that we can remove a mandatory field.
			delete (baseAnswers as any).applicationType;
			const mapper = new S62aCaseMapper(baseAnswers, reference);

			assert.throws(
				() => {
					mapper.generateCreateInput();
				},
				{
					message: 'Cannot create S62aCase: missing required applicationType'
				}
			);
		});

		it('throws an error if lpaId is missing', () => {
			// We must cast to something here so that we can remove a mandatory field.
			delete (baseAnswers as any).lpaId;
			const mapper = new S62aCaseMapper(baseAnswers, reference);

			assert.throws(
				() => {
					mapper.generateCreateInput();
				},
				{
					message: 'Cannot create S62aCase: missing required lpaId'
				}
			);
		});

		it('throws an error if an applicant contact is orphaned (organisation not found)', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				applicantType: APPLICANT_TYPE_ID.ORGANISATION,
				manageApplicantOrganisations: [{ id: 'org-1', organisationName: 'Valid Org' }],
				manageApplicantContactDetails: [
					{ applicantContactEmail: 'test@test.com', applicantContactOrganisation: 'invalid-org-id' }
				]
			};
			const mapper = new S62aCaseMapper(answers, reference);

			assert.throws(
				() => {
					mapper.generateCreateInput();
				},
				{
					message: 'Found an orphaned contact with selector "invalid-org-id": test@test.com'
				}
			);
		});

		it('throws an error if hasAgent is true but agent contacts are missing', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				hasAgent: 'yes',
				agentName: 'Agents 1'
			};
			const mapper = new S62aCaseMapper(answers, reference);

			assert.throws(() => mapper.generateCreateInput(), {
				message: 'Agent contacts are required when the case has an agent'
			});
		});

		it('throws an error if hasAgent is true but agent name is missing', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				hasAgent: 'yes',
				manageAgentContactDetails: [{ agentFirstName: 'Bob', agentContactEmail: 'bob@mail.com' }]
			};
			const mapper = new S62aCaseMapper(answers, reference);

			assert.throws(() => mapper.generateCreateInput(), {
				message: 'Agent name is required when the case has an agent'
			});
		});
	});

	describe('Scalar and Lookup Mapping', () => {
		it('maps basic case details and lookups correctly', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				developmentDescription: 'A test development',
				hasAgent: 'no',
				hasSecondaryLpa: 'no',
				applicationClassification: 'major',
				applicationPhase: 'application',
				siteEasting: '123456',
				siteNorthing: '654321',
				notificationReceivedDate: '2026-01-01T00:00:00.000Z',
				expectedSubmissionDate: '2026-02-01T00:00:00.000Z'
			};

			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.strictEqual(result.reference, 'S62A/2026/0000001');
			assert.strictEqual(sharedDetailsCreate(result).description, 'A test development');
			assert.strictEqual(sharedDetailsCreate(result).hasAgent, false);
			assert.strictEqual(sharedDetailsCreate(result).hasSecondaryLpa, false);
			assert.deepStrictEqual(result.Type, { connect: { id: 'planning-permission' } });
			assert.deepStrictEqual(sharedDetailsCreate(result).Lpa, { connect: { id: 'lpa-123' } });
			assert.deepStrictEqual(sharedDetailsCreate(result).Classification, { connect: { id: 'major' } });
			assert.deepStrictEqual(result.ApplicationPhase, { connect: { id: 'application' } });
			assert.strictEqual(sharedDetailsCreate(result).siteEasting, 123456);
			assert.strictEqual(sharedDetailsCreate(result).siteNorthing, 654321);

			assert.strictEqual(
				(result.S62aDates?.create?.notificationReceivedDate as Date)?.getTime(),
				new Date('2026-01-01T00:00:00.000Z').getTime()
			);
			assert.strictEqual(
				(result.expectedSubmissionDate as Date)?.getTime(),
				new Date('2026-02-01T00:00:00.000Z').getTime()
			);

			assert.deepStrictEqual(result.S62aStatus, { connect: { id: S62A_STATUS_ID.NEW } });
		});
	});

	describe('Address Mapping', () => {
		it('maps site address correctly using toAddressInput', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				siteAddress: {
					addressLine1: '1 High Street',
					addressLine2: 'Floor 2',
					townCity: 'Bristol',
					county: 'Avon',
					postcode: 'BS1 1AA'
				}
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.deepStrictEqual(sharedDetailsCreate(result).SiteAddress, {
				create: {
					line1: '1 High Street',
					line2: 'Floor 2',
					townCity: 'Bristol',
					county: 'Avon',
					postcode: 'BS1 1AA'
				}
			});
		});
	});

	describe('Site Area Conversion', () => {
		it('maps site area from hectares to sqm using Prisma.Decimal', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				siteAreaHectares: '50000'
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			// Using toString() because Prisma.Decimal is a complex object
			assert.strictEqual(sharedDetailsCreate(result).siteAreaInSquareMetres?.toString(), '500000000');
			assert.deepStrictEqual(sharedDetailsCreate(result).SiteAreaOriginalUnit, {
				connect: { id: SITE_AREA_UNIT_ID.HECTARES }
			});
		});

		it('maps site area using sqm directly using Prisma.Decimal', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				siteAreaSquareMetres: '12.5'
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.strictEqual(sharedDetailsCreate(result).siteAreaInSquareMetres?.toString(), '12.5');
			assert.deepStrictEqual(sharedDetailsCreate(result).SiteAreaOriginalUnit, {
				connect: { id: SITE_AREA_UNIT_ID.METRES_SQUARED }
			});
		});
	});

	describe('LPA Contacts', () => {
		it('maps primary and secondary LPA contacts', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				lpaFirstName: 'John',
				lpaLastName: 'Doe',
				lpaEmailAddress: 'john@lpa.gov.uk',
				hasSecondaryLpa: 'yes',
				secondaryLpaId: 'lpa-secondary-456',
				secondaryLpaFirstName: 'Jane',
				secondaryLpaLastName: 'Smith'
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.deepStrictEqual(sharedDetailsCreate(result).LpaContact, {
				create: {
					firstName: 'John',
					lastName: 'Doe',
					email: 'john@lpa.gov.uk',
					telephoneNumber: undefined
				}
			});

			assert.deepStrictEqual(sharedDetailsCreate(result).SecondaryLpa, { connect: { id: 'lpa-secondary-456' } });
			assert.deepStrictEqual(sharedDetailsCreate(result).SecondaryLpaContact, {
				create: {
					firstName: 'Jane',
					lastName: 'Smith',
					email: undefined,
					telephoneNumber: undefined
				}
			});
		});

		it('maps primary LPA contact when first name is omitted', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				lpaLastName: 'Doe',
				lpaEmailAddress: 'planning@example.com',
				lpaPhoneNumber: '01234567890'
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.deepStrictEqual(sharedDetailsCreate(result).LpaContact, {
				create: {
					firstName: undefined,
					lastName: 'Doe',
					email: 'planning@example.com',
					telephoneNumber: '01234567890'
				}
			});
		});

		it('maps primary and secondary LPA contacts when first name and surname are both omitted', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				lpaEmailAddress: 'primary@example.com',
				lpaPhoneNumber: '01111111111',
				hasSecondaryLpa: 'yes',
				secondaryLpaId: 'lpa-secondary-456',
				secondaryLpaEmailAddress: 'secondary@example.com',
				secondaryLpaPhoneNumber: '02222222222'
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.deepStrictEqual(sharedDetailsCreate(result).LpaContact, {
				create: {
					firstName: undefined,
					lastName: undefined,
					email: 'primary@example.com',
					telephoneNumber: '01111111111'
				}
			});

			assert.deepStrictEqual(sharedDetailsCreate(result).SecondaryLpa, { connect: { id: 'lpa-secondary-456' } });
			assert.deepStrictEqual(sharedDetailsCreate(result).SecondaryLpaContact, {
				create: {
					firstName: undefined,
					lastName: undefined,
					email: 'secondary@example.com',
					telephoneNumber: '02222222222'
				}
			});
		});

		it('maps LPA contact when only a single detail such as telephone number is provided', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				lpaPhoneNumber: ' 01234567890 ',
				hasSecondaryLpa: 'yes',
				secondaryLpaId: 'lpa-secondary-456',
				secondaryLpaLastName: ' Smith '
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.deepStrictEqual(sharedDetailsCreate(result).LpaContact, {
				create: {
					firstName: undefined,
					lastName: undefined,
					email: undefined,
					telephoneNumber: '01234567890'
				}
			});

			assert.deepStrictEqual(sharedDetailsCreate(result).SecondaryLpaContact, {
				create: {
					firstName: undefined,
					lastName: 'Smith',
					email: undefined,
					telephoneNumber: undefined
				}
			});
		});

		it('does not create LPA contacts when all contact fields are empty or whitespace', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				lpaFirstName: '   ',
				lpaLastName: '',
				lpaEmailAddress: '',
				lpaPhoneNumber: ' ',
				hasSecondaryLpa: 'yes',
				secondaryLpaId: 'lpa-secondary-456',
				secondaryLpaFirstName: '',
				secondaryLpaLastName: '   '
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			assert.strictEqual(sharedDetailsCreate(result).LpaContact, undefined);
			assert.deepStrictEqual(sharedDetailsCreate(result).SecondaryLpa, { connect: { id: 'lpa-secondary-456' } });
			assert.strictEqual(sharedDetailsCreate(result).SecondaryLpaContact, undefined);
		});
	});

	describe('Applicants and Agents (Exclusive Arc)', () => {
		it('maps agent details correctly', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				hasAgent: 'yes',
				agentName: 'Super Agents Ltd',
				manageAgentContactDetails: [{ agentFirstName: 'Bob', agentContactEmail: 'bob@agent.com' }]
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			const applicantsToCreate = sharedDetailsCreate(result).S62aToApplicants
				?.create as Prisma.S62aToApplicantCreateInput[];
			assert.ok(applicantsToCreate, 'S62aToApplicants.create array should exist');
			assert.strictEqual(applicantsToCreate.length, 1);

			const agentEntry = applicantsToCreate[0];
			assert.deepStrictEqual(agentEntry.Role, { connect: { id: ORGANISATION_ROLES_ID.AGENT } });
			assert.strictEqual(agentEntry.Organisation?.create?.name, 'Super Agents Ltd');
			assert.strictEqual(agentEntry.Organisation.create.Address, undefined);

			const linkedContacts = agentEntry?.Organisation?.create?.OrganisationToContact
				?.create as Prisma.OrganisationToContactCreateInput[];
			assert.strictEqual(linkedContacts?.length, 1);
			assert.deepStrictEqual(linkedContacts[0].Contact.create, {
				firstName: 'Bob',
				lastName: null,
				email: 'bob@agent.com',
				telephoneNumber: null
			});
		});

		it('maps individual applicant correctly without an organisation', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				applicantType: 'individual',
				manageApplicantContactDetails: [{ applicantFirstName: 'Alice', applicantContactEmail: 'alice@test.com' }]
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			const applicantsToCreate = sharedDetailsCreate(result).S62aToApplicants
				?.create as Prisma.S62aToApplicantCreateInput[];
			assert.ok(applicantsToCreate, 'S62aToApplicants.create array should exist');
			assert.strictEqual(applicantsToCreate.length, 1);

			const individualEntry = applicantsToCreate[0];
			assert.deepStrictEqual(individualEntry.Role, { connect: { id: ORGANISATION_ROLES_ID.APPLICANT } });
			assert.strictEqual(
				individualEntry.Organisation,
				undefined,
				'Organisation should not exist on an individual applicant path'
			);
			assert.deepStrictEqual(individualEntry?.Contact?.create, {
				firstName: 'Alice',
				lastName: null,
				email: 'alice@test.com',
				telephoneNumber: null
			});
		});

		it('maps organisation applicant with linked contacts correctly', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				applicantType: APPLICANT_TYPE_ID.ORGANISATION,
				manageApplicantOrganisations: [{ id: 'org-1', organisationName: 'Big Corp' }],
				manageApplicantContactDetails: [{ applicantFirstName: 'CEO', applicantContactOrganisation: 'org-1' }]
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();

			const applicantsToCreate = sharedDetailsCreate(result).S62aToApplicants
				?.create as Prisma.S62aToApplicantCreateInput[];
			assert.ok(applicantsToCreate, 'S62aToApplicants.create array should exist');
			assert.strictEqual(applicantsToCreate.length, 1);

			const orgEntry = applicantsToCreate[0];
			assert.deepStrictEqual(orgEntry.Role, { connect: { id: ORGANISATION_ROLES_ID.APPLICANT } });
			assert.strictEqual(
				orgEntry.Contact,
				undefined,
				'Contact should not exist directly on an organisation applicant path'
			);

			assert.strictEqual(orgEntry?.Organisation?.create?.name, 'Big Corp');

			const linkedContacts = orgEntry.Organisation.create.OrganisationToContact
				?.create as Prisma.OrganisationToContactCreateInput[];
			assert.strictEqual(linkedContacts.length, 1);
			assert.deepStrictEqual(linkedContacts[0].Contact.create, {
				firstName: 'CEO',
				lastName: null,
				email: null,
				telephoneNumber: null
			});
		});
	});

	describe('Pre-application advice', () => {
		function inputFor(answers: Partial<S62aCreateCaseAnswers>) {
			return new S62aCaseMapper(
				{ ...baseAnswers, applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION, ...answers },
				reference
			).generateCreateInput();
		}

		it('connects the chosen case for PINS advice, ignoring any free text', () => {
			const result = inputFor({
				preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS,
				preApplicationCaseId: 'case-1',
				preApplicationReference: 'left over from the council branch'
			});

			assert.deepStrictEqual(sharedDetailsCreate(result).PreApplicationAdvice, {
				connect: { id: PRE_APPLICATION_ADVICE_ID.PINS }
			});
			assert.deepStrictEqual(sharedDetailsCreate(result).PreApplicationCase, { connect: { id: 'case-1' } });
			assert.strictEqual(sharedDetailsCreate(result).preApplicationReference, undefined);
		});

		it('saves the trimmed reference for council advice, ignoring any case id', () => {
			const result = inputFor({
				preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL,
				preApplicationCaseId: 'left over from the pins branch',
				preApplicationReference: '  COUNCIL-REF-1 '
			});

			assert.deepStrictEqual(sharedDetailsCreate(result).PreApplicationAdvice, {
				connect: { id: PRE_APPLICATION_ADVICE_ID.COUNCIL }
			});
			assert.strictEqual(sharedDetailsCreate(result).PreApplicationCase, undefined);
			assert.strictEqual(sharedDetailsCreate(result).preApplicationReference, 'COUNCIL-REF-1');
		});

		it('saves only the advice answer when no advice was requested', () => {
			const result = inputFor({
				preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO,
				preApplicationCaseId: 'left over'
			});

			assert.deepStrictEqual(sharedDetailsCreate(result).PreApplicationAdvice, {
				connect: { id: PRE_APPLICATION_ADVICE_ID.NO }
			});
			assert.strictEqual(sharedDetailsCreate(result).PreApplicationCase, undefined);
			assert.strictEqual(sharedDetailsCreate(result).preApplicationReference, undefined);
		});

		it('ignores pre-application advice answers on a pre-application case', () => {
			const result = inputFor({
				applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION,
				preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS,
				preApplicationCaseId: 'case-1'
			});

			assert.strictEqual(sharedDetailsCreate(result).PreApplicationAdvice, undefined);
			assert.strictEqual(sharedDetailsCreate(result).PreApplicationCase, undefined);
		});

		it('saves nothing when the advice question is unanswered', () => {
			const result = inputFor({});

			assert.strictEqual(sharedDetailsCreate(result).PreApplicationAdvice, undefined);
			assert.strictEqual(sharedDetailsCreate(result).PreApplicationCase, undefined);
			assert.strictEqual(sharedDetailsCreate(result).preApplicationReference, undefined);
		});
	});

	describe('Starting status', () => {
		it('should set the starting status to NEW when the case is an application', () => {
			const mapper = new S62aCaseMapper(baseAnswers, reference);
			const result = mapper.generateCreateInput();
			assert.deepStrictEqual(result.S62aStatus, { connect: { id: S62A_STATUS_ID.NEW } });
		});
		it('should set the starting status to pre-notified when the case is a pre-application', () => {
			const answers: S62aCreateCaseAnswers = {
				...baseAnswers,
				applicationPhase: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
			};
			const mapper = new S62aCaseMapper(answers, reference);
			const result = mapper.generateCreateInput();
			assert.deepStrictEqual(result.S62aStatus, { connect: { id: S62A_STATUS_ID.PRE_NOTIFIED } });
		});
	});
});
