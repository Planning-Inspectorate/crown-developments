import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import {
	SITE_AREA_UNIT_ID,
	APPLICANT_TYPE_ID,
	PRE_APPLICATION_ADVICE_ID,
	PRE_APPLICATION_OR_APPLICATION_ID,
	OUTCOME_TYPE_ID,
	DECISION_OUTCOME_ID,
	SITE_VISIT_TYPE_ID,
	WASTE_TYPE_ID,
	WASTE_UNIT_ID,
	OCCUPANCY_TYPE_ID,
	UNIT_TYPE_ID,
	HOUSING_TYPE_ID,
	FLOORSPACE_SET_ID,
	USE_CLASS_ID,
	USE_CLASS_SUBTYPE_ID,
	MAJOR_OR_NON_MAJOR_ID
} from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import { ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { viewModelToAddressUpdateInput } from '@pins/crowndev-lib/util/address.ts';
import {
	S62aCaseUpdateMapper,
	TARGET_DECISION_EIA_BUFFER,
	TARGET_DECISION_MAJOR_BUFFER,
	TARGET_DECISION_NON_MAJOR_BUFFER,
	calculateTargetDecisionDate,
	isSharedDetailsAnswer,
	type UpdateCaseAnswers
} from './s62a-update-case-mapper.ts';
import { BOOLEAN_OPTIONS, type Address } from '@planning-inspectorate/dynamic-forms';
import { addWeeks } from 'date-fns';
import type { S62aCaseViewModel } from './view-model.ts';

/**
 * The mapper's changes to the case's shared details, which holds the details that aren't specific to one case
 */
function sharedDetailsUpdate(input: Prisma.S62aCaseUpdateInput) {
	return (input.SharedDetails?.update ?? {}) as Prisma.S62aSharedCaseDetailsUpdateWithoutCasesInput;
}

/** The dates the mapper saves in the shared details' S62aSharedDates */
function sharedDatesUpdate(input: Prisma.S62aCaseUpdateInput) {
	const upsert = sharedDetailsUpdate(input).S62aSharedDates?.upsert;
	assert.deepStrictEqual(upsert?.create, upsert?.update, 'shared dates are created and updated with the same values');
	return (upsert?.update ?? {}) as Prisma.S62aSharedDatesUpdateWithoutSharedDetailsInput;
}

/** The dates the mapper saves on the case's own S62aDates */
function caseDatesUpdate(input: Prisma.S62aCaseUpdateInput) {
	const upsert = input.S62aDates?.upsert;
	assert.deepStrictEqual(upsert?.create, upsert?.update, 'case dates are created and updated with the same values');
	return (upsert?.update ?? {}) as Prisma.S62aDatesUpdateWithoutS62aCaseInput;
}

type PersistedList =
	| 'manageWasteTypes'
	| 'manageCaseTeamInspectors'
	| 'vehicleParking'
	| 'manageExistingHousing'
	| 'manageProposedHousing';

/** A case as loaded from the database, holding only the given manage-list row ids. */
function persistedCase(lists: Partial<Record<PersistedList, string[]>>): S62aCaseViewModel {
	return Object.fromEntries(
		Object.entries(lists).map(([key, ids]) => [key, ids.map((id) => ({ id }))])
	) as unknown as S62aCaseViewModel;
}

describe('S62aCaseUpdateMapper', () => {
	describe('Empty and Undefined Payloads', () => {
		it('returns an empty object if no fields are provided', () => {
			const answers: UpdateCaseAnswers = {};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result, {});
		});

		it('ignores explicitly undefined fields', () => {
			const answers: UpdateCaseAnswers = {
				developmentDescription: undefined,
				s62aStatusId: undefined,
				siteNorthing: undefined
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result, {});
		});
	});

	describe('Scalar Mapping', () => {
		it('maps scalar fields when provided', () => {
			const date = new Date('2026-07-14T12:00:00Z');
			const repStartDate = new Date('2026-08-01T10:00:00Z');
			const repEndDate = new Date('2026-08-02T10:00:00Z');
			const publishDate = new Date('2026-08-01T10:00:00Z');

			const answers: UpdateCaseAnswers = {
				developmentDescription: 'Updated description',
				likelyIssues: 'Traffic',
				expectedSubmissionDate: date,
				hasSecondaryLpa: 'yes',
				representationsPeriod: {
					start: repStartDate,
					end: repEndDate
				},
				representationsPublishDate: publishDate
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).description, 'Updated description');
			assert.strictEqual(sharedDetailsUpdate(result).likelyIssues, 'Traffic');
			assert.strictEqual(result.expectedSubmissionDate, date);
			assert.strictEqual(sharedDetailsUpdate(result).hasSecondaryLpa, true);
			assert.strictEqual(result.representationsPeriodStartDate, repStartDate);
			assert.strictEqual(result.representationsPeriodEndDate, repEndDate);
			assert.strictEqual(result.representationsPublishDate, publishDate);
		});

		it('allows clearing fields like description and likelyIssues with empty strings', () => {
			const answers: UpdateCaseAnswers = {
				developmentDescription: '',
				likelyIssues: ''
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).description, '');
			assert.strictEqual(sharedDetailsUpdate(result).likelyIssues, null);
		});
	});

	describe('Location and Site Area Mapping', () => {
		it('maps site northing and easting, allowing 0 as a valid value', () => {
			const answers: UpdateCaseAnswers = {
				siteNorthing: 0,
				siteEasting: 12345
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).siteNorthing, 0);
			assert.strictEqual(sharedDetailsUpdate(result).siteEasting, 12345);
		});

		it('clears site northing and easting when falsy (but not 0) is passed', () => {
			const answers = {
				siteNorthing: '',
				siteEasting: null
			} as unknown as UpdateCaseAnswers;
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).siteNorthing, null);
			assert.strictEqual(sharedDetailsUpdate(result).siteEasting, null);
		});

		it('maps site area in square metres and connects the unit', () => {
			const answers: UpdateCaseAnswers = {
				siteAreaSquareMetres: 2500
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).siteAreaInSquareMetres, 2500);
			assert.deepStrictEqual(sharedDetailsUpdate(result).SiteAreaOriginalUnit, {
				connect: { id: SITE_AREA_UNIT_ID.METRES_SQUARED }
			});
		});

		it('maps site area in hectares, converting to square metres via Decimal, and connects the unit', () => {
			const answers: UpdateCaseAnswers = {
				siteAreaHectares: 2.5
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).siteAreaInSquareMetres, new Prisma.Decimal(2.5).times(10000));
			assert.deepStrictEqual(sharedDetailsUpdate(result).SiteAreaOriginalUnit, {
				connect: { id: SITE_AREA_UNIT_ID.HECTARES }
			});
		});

		it('disconnects the site area unit and nulls the value if area fields are explicitly cleared', () => {
			const answers = {
				siteAreaSquareMetres: '',
				siteAreaHectares: ''
			} as unknown as UpdateCaseAnswers;
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).siteAreaInSquareMetres, null);
			assert.deepStrictEqual(sharedDetailsUpdate(result).SiteAreaOriginalUnit, { disconnect: true });
		});
	});

	describe('Lookup Mapping', () => {
		it('maps required lookup fields into Prisma connect objects', () => {
			const answers: UpdateCaseAnswers = {
				s62aStatusId: 'status-123',
				typeId: 'type-456'
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aStatus, { connect: { id: 'status-123' } });
			assert.deepStrictEqual(result.Type, { connect: { id: 'type-456' } });
			assert.strictEqual(sharedDetailsUpdate(result).Lpa, undefined);
		});

		it('connects optional lookup fields when a value is provided', () => {
			const answers: UpdateCaseAnswers = {
				specialismId: 'specialism-1'
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).Specialism, { connect: { id: 'specialism-1' } });
		});

		it('disconnects optional lookup fields when an empty string or null is provided', () => {
			const answers: UpdateCaseAnswers = {
				specialismId: '',
				inspectorBandId: null
			};
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).Specialism, { disconnect: true });
			assert.deepStrictEqual(sharedDetailsUpdate(result).InspectorBand, { disconnect: true });
		});
	});

	describe('Application phase', () => {
		const expectedError = { message: 'Cannot update S62aCase: the application phase cannot be changed' };

		it('should throw when the application phase is changed', () => {
			const existingCase = {
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
			} as S62aCaseViewModel;

			for (const applicationPhaseId of [PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION, null, '']) {
				const mapper = new S62aCaseUpdateMapper({ applicationPhaseId }, existingCase);

				assert.throws(() => mapper.generateUpdateInput(), expectedError);
			}
		});

		it('should throw when the application phase is set without an existing case', () => {
			const mapper = new S62aCaseUpdateMapper({
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
			});

			assert.throws(() => mapper.generateUpdateInput(), expectedError);
		});

		it('should not update the application phase when it is unchanged', () => {
			const existingCase = {
				applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
			} as S62aCaseViewModel;
			const mapper = new S62aCaseUpdateMapper(
				{ applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION },
				existingCase
			);

			assert.strictEqual(mapper.generateUpdateInput().ApplicationPhase, undefined);
		});
	});

	describe('Classification', () => {
		const preApplicationCase = {
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION
		} as S62aCaseViewModel;
		const applicationCase = {
			applicationPhaseId: PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION
		} as S62aCaseViewModel;
		const requiredError = { message: 'Cannot update S62aCase: a classification is required' };
		const preApplicationError = { message: 'Cannot update S62aCase: a pre-application must be classified as major' };

		it('should throw when the classification is cleared', () => {
			for (const existingCase of [applicationCase, preApplicationCase, undefined]) {
				for (const classificationId of [null, '']) {
					const mapper = new S62aCaseUpdateMapper({ classificationId }, existingCase);

					assert.throws(() => mapper.generateUpdateInput(), requiredError);
				}
			}
		});

		it(`should throw when a pre-application classification is set to non-major`, () => {
			const mapper = new S62aCaseUpdateMapper(
				{ classificationId: MAJOR_OR_NON_MAJOR_ID.NON_MAJOR },
				preApplicationCase
			);

			assert.throws(() => mapper.generateUpdateInput(), preApplicationError);
		});

		it('should allow a pre-application classification to be set to major', () => {
			const mapper = new S62aCaseUpdateMapper({ classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR }, preApplicationCase);

			assert.deepStrictEqual(sharedDetailsUpdate(mapper.generateUpdateInput()).Classification, {
				connect: { id: MAJOR_OR_NON_MAJOR_ID.MAJOR }
			});
		});

		it('should not check classification when a pre-application update does not include it', () => {
			const mapper = new S62aCaseUpdateMapper({ developmentDescription: 'Updated' }, preApplicationCase);

			assert.strictEqual(sharedDetailsUpdate(mapper.generateUpdateInput()).Classification, undefined);
		});

		it('should allow an application classification to be set to major or non-major', () => {
			for (const classificationId of [MAJOR_OR_NON_MAJOR_ID.MAJOR, MAJOR_OR_NON_MAJOR_ID.NON_MAJOR]) {
				const mapper = new S62aCaseUpdateMapper({ classificationId }, applicationCase);

				assert.deepStrictEqual(sharedDetailsUpdate(mapper.generateUpdateInput()).Classification, {
					connect: { id: classificationId }
				});
			}
		});
	});

	describe('Address Mapping', () => {
		it('maps siteAddress using the external view model formatter', () => {
			const answers: UpdateCaseAnswers = {
				siteAddress: { addressLine1: '10 Downing Street', postcode: 'SW1A 2AA' } as Address
			};
			const expectedAddressData = viewModelToAddressUpdateInput(answers.siteAddress as Address);
			const mapper = new S62aCaseUpdateMapper(answers);

			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).SiteAddress, {
				upsert: {
					create: expectedAddressData,
					update: expectedAddressData
				}
			});
		});
	});

	describe('case and shared details', () => {
		it('saves the fields specific to the case on the case', () => {
			const result = new S62aCaseUpdateMapper({
				lpaReference: 'LPA/1',
				expectedSubmissionDate: new Date('2026-03-01T00:00:00Z'),
				s62aStatusId: 'validated'
			}).generateUpdateInput();

			assert.strictEqual(result.lpaReference, 'LPA/1');
			assert.deepStrictEqual(result.expectedSubmissionDate, new Date('2026-03-01T00:00:00Z'));
			assert.deepStrictEqual(result.S62aStatus, { connect: { id: 'validated' } });
			assert.strictEqual(result.SharedDetails, undefined, 'nothing is written to the shared details');
		});

		it('saves the details shared by every case that shares them on the shared details', () => {
			const result = new S62aCaseUpdateMapper({
				developmentDescription: 'A new description',
				lpaId: 'lpa-2',
				isGreenBelt: true
			} as unknown as UpdateCaseAnswers).generateUpdateInput();

			assert.deepStrictEqual(result, {
				SharedDetails: {
					update: {
						description: 'A new description',
						Lpa: { connect: { id: 'lpa-2' } },
						isGreenBelt: true
					}
				}
			});
		});

		it('saves shared dates in the shared dates, creating them if the shared details have none yet', () => {
			const decisionDate = new Date('2026-10-01T09:00:00Z');
			const applicationValidDate = new Date('2026-07-01T10:00:00Z');
			const result = new S62aCaseUpdateMapper({
				decisionDate,
				publishDate: applicationValidDate
			}).generateUpdateInput();

			assert.deepStrictEqual(result.SharedDetails, {
				update: {
					S62aSharedDates: { upsert: { create: { decisionDate }, update: { decisionDate } } }
				}
			});
			assert.deepStrictEqual(result.S62aDates, {
				upsert: { create: { publishDate: applicationValidDate }, update: { publishDate: applicationValidDate } }
			});
		});

		it('splits a save that changes both', () => {
			const result = new S62aCaseUpdateMapper({
				developmentDescription: 'A new description',
				lpaReference: 'LPA/1'
			}).generateUpdateInput();

			assert.strictEqual(result.lpaReference, 'LPA/1');
			assert.strictEqual(sharedDetailsUpdate(result).description, 'A new description');
			assert.strictEqual((result as Record<string, unknown>).description, undefined);
		});

		it('keeps the assessor inspector on the case and the rest of the team on the shared details', () => {
			const result = new S62aCaseUpdateMapper({
				assessorInspectorId: 'assessor-1',
				caseOfficerId: 'officer-1'
			}).generateUpdateInput();

			assert.deepStrictEqual(result.AssessorInspector, {
				connectOrCreate: { where: { idpUserId: 'assessor-1' }, create: { idpUserId: 'assessor-1' } }
			});
			assert.deepStrictEqual(sharedDetailsUpdate(result).CaseOfficer, {
				connectOrCreate: { where: { idpUserId: 'officer-1' }, create: { idpUserId: 'officer-1' } }
			});
		});

		it('keeps the press notice cost on the case and the notice details on the shared details', () => {
			const result = new S62aCaseUpdateMapper({
				pressNoticeCost: 100,
				pressNoticePlaced: 'The Gazette'
			} as unknown as UpdateCaseAnswers).generateUpdateInput();

			assert.ok(result.pressNoticeCost);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticePlaced, 'The Gazette');
		});
	});

	describe('Dates Mapping', () => {
		it('does not generate S62aDates update if no date answers are provided', () => {
			const mapper = new S62aCaseUpdateMapper({});
			const result = mapper.generateUpdateInput();

			assert.strictEqual(result.S62aDates, undefined);
		});

		it('maps basic date fields correctly', () => {
			const date = new Date('2026-07-20T10:00:00Z');
			const answers: UpdateCaseAnswers = {
				notificationReceivedDate: date,
				publishDate: date
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aDates, {
				upsert: {
					create: { notificationReceivedDate: date, publishDate: date },
					update: { notificationReceivedDate: date, publishDate: date }
				}
			});
		});

		const expectTargetPublishDate = (validDate: Date, expectedTargetDate: Date) => {
			const mapper = new S62aCaseUpdateMapper({ applicationValidDate: validDate } as UpdateCaseAnswers);
			const result = mapper.generateUpdateInput();

			// The valid date and the target dates calculated from it are the case's own
			assert.deepStrictEqual(caseDatesUpdate(result), {
				applicationValidDate: validDate,
				targetPublishDate: expectedTargetDate,
				targetDecisionDate: null
			});
			assert.strictEqual(result.SharedDetails, undefined);
		};

		it('calculates targetPublishDate as 5 working days after applicationValidDate', () => {
			// Wed 1 July 2026 + 5 working days = Wed 8 July 2026
			expectTargetPublishDate(new Date('2026-07-01T10:00:00Z'), new Date('2026-07-08T10:00:00Z'));
		});

		it('skips bank holidays when calculating targetPublishDate', () => {
			// Mon 21 Dec 2026 + 5 working days skips Christmas Day and the Boxing Day substitute (28 Dec)
			expectTargetPublishDate(new Date('2026-12-21T00:00:00Z'), new Date('2026-12-30T00:00:00Z'));
		});

		it('calculates targetPublishDate in UK time for a Monday during British Summer Time', () => {
			// Mon 1 June 2026 UK midnight is stored as Sun 31 May 23:00 UTC; the target is Mon 8 June (UK midnight)
			expectTargetPublishDate(new Date('2026-05-31T23:00:00Z'), new Date('2026-06-07T23:00:00Z'));
		});

		it('nullifies targetPublishDate if applicationValidDate is explicitly cleared', () => {
			const answers: UpdateCaseAnswers = {
				applicationValidDate: null
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result), {
				applicationValidDate: null,
				targetPublishDate: null,
				targetDecisionDate: null
			});
			assert.strictEqual(result.SharedDetails, undefined);
		});

		it('does not overwrite targetPublishDate if applicationValidDate is not in the payload', () => {
			const date = new Date('2026-07-20T10:00:00Z');
			const answers: UpdateCaseAnswers = {
				publishDate: date
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aDates, {
				upsert: {
					create: { publishDate: date },
					update: { publishDate: date }
				}
			});
			assert.strictEqual(caseDatesUpdate(result).targetPublishDate, undefined);
		});

		it('maps reconsultationDetailsDate to individual start and end dates', () => {
			const startDate = new Date('2026-07-20T10:00:00Z');
			const endDate = new Date('2026-08-20T10:00:00Z');

			const answers: UpdateCaseAnswers = {
				reconsultationDetailsDate: { start: startDate, end: endDate }
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aDates, {
				upsert: {
					create: { reconsultationDetailsSentDate: startDate, reconsultationDetailsDeadlineDate: endDate },
					update: { reconsultationDetailsSentDate: startDate, reconsultationDetailsDeadlineDate: endDate }
				}
			});
		});

		it('maps partial reconsultationDetailsDate correctly', () => {
			const startDate = new Date('2026-07-20T10:00:00Z');

			const answers: UpdateCaseAnswers = {
				reconsultationDetailsDate: { start: startDate, end: null }
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aDates, {
				upsert: {
					create: { reconsultationDetailsSentDate: startDate, reconsultationDetailsDeadlineDate: null },
					update: { reconsultationDetailsSentDate: startDate, reconsultationDetailsDeadlineDate: null }
				}
			});
		});
	});

	describe('Target Decision Date Calculation (Scenario 13)', () => {
		const validDate = new Date('2026-07-01T10:00:00Z');

		it('clears targetDecisionDate if required field is missing (in payload and db)', () => {
			const answers: UpdateCaseAnswers = {
				applicationValidDate: validDate,
				classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.strictEqual(caseDatesUpdate(result).targetDecisionDate, null);
			assert.strictEqual(caseDatesUpdate(result).targetDecisionDate, null);
		});

		it('clears targetDecisionDate if a required field is explicitly removed', () => {
			const answers: UpdateCaseAnswers = {
				applicationValidDate: null
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.strictEqual(caseDatesUpdate(result).targetDecisionDate, null);
			assert.strictEqual(caseDatesUpdate(result).targetDecisionDate, null);
		});

		it('calculates 8 weeks (TARGET_DECISION_NON_MAJOR_BUFFER) for Non-major development with no EIA', () => {
			const answers: UpdateCaseAnswers = {
				applicationValidDate: validDate,
				classificationId: 'some-non-major-id',
				eiaScreening: 'no'
			};
			const expectedDate = addWeeks(validDate, TARGET_DECISION_NON_MAJOR_BUFFER);
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, expectedDate);
		});

		it('calculates 13 weeks (TARGET_DECISION_MAJOR_BUFFER) for Major development with no EIA', () => {
			const answers: UpdateCaseAnswers = {
				applicationValidDate: validDate,
				classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR,
				eiaScreening: 'yes',
				eiaScreeningOutcome: 'no'
			};
			const expectedDate = addWeeks(validDate, TARGET_DECISION_MAJOR_BUFFER);
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, expectedDate);
		});

		it('calculates 16 weeks (TARGET_DECISION_EIA_BUFFER) for Major development requiring an EIA', () => {
			const answers: UpdateCaseAnswers = {
				applicationValidDate: validDate,
				classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR,
				eiaScreening: 'yes',
				eiaScreeningOutcome: 'yes'
			};
			const expectedDate = addWeeks(validDate, TARGET_DECISION_EIA_BUFFER);
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, expectedDate);
		});

		it('calculates 16 weeks (TARGET_DECISION_EIA_BUFFER) for Non-major development requiring an EIA', () => {
			const answers: UpdateCaseAnswers = {
				applicationValidDate: validDate,
				classificationId: 'some-non-major-id',
				eiaScreening: 'yes',
				eiaScreeningOutcome: 'yes'
			};
			const expectedDate = addWeeks(validDate, TARGET_DECISION_EIA_BUFFER);
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, expectedDate);
		});

		it('moves the target decision date forward when it lands on a bank holiday', () => {
			// Mon 1 Feb 2027 + 8 weeks = Easter Monday 29 Mar 2027 (BST), so the target is Tue 30 Mar 2027 (UK midnight)
			const answers: UpdateCaseAnswers = {
				applicationValidDate: new Date('2027-02-01T00:00:00Z'),
				classificationId: 'some-non-major-id',
				eiaScreening: 'no'
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, new Date('2027-03-29T23:00:00.000Z'));
		});

		it('moves the target decision date past Christmas, the weekend and the substitute bank holiday', () => {
			// Fri 25 Sep 2026 (BST) + 13 weeks = Fri 25 Dec 2026, so the target is Tue 29 Dec 2026 (UK midnight)
			const answers: UpdateCaseAnswers = {
				applicationValidDate: new Date('2026-09-24T23:00:00Z'),
				classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR,
				eiaScreening: 'no'
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, new Date('2026-12-29T00:00:00.000Z'));
		});

		it('moves the target decision date to Monday when the valid date is a weekend', () => {
			// Sat 7 Nov 2026 + 8 weeks = Sat 2 Jan 2027, so the target is Mon 4 Jan 2027
			const answers: UpdateCaseAnswers = {
				applicationValidDate: new Date('2026-11-07T00:00:00Z'),
				classificationId: 'some-non-major-id',
				eiaScreening: 'no'
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, new Date('2027-01-04T00:00:00.000Z'));
		});

		it('recalculates correctly using fallback values from existingCase when only a partial update occurs', () => {
			const answers: UpdateCaseAnswers = {
				eiaScreeningOutcome: 'yes'
			};
			const existingCase = {
				applicationValidDate: validDate,
				classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR,
				eiaScreening: 'yes',
				eiaScreeningOutcome: 'no'
			} as S62aCaseViewModel;

			const expectedDate = addWeeks(validDate, TARGET_DECISION_EIA_BUFFER);

			const mapper = new S62aCaseUpdateMapper(answers, existingCase);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, expectedDate);
			assert.deepStrictEqual(caseDatesUpdate(result).targetDecisionDate, expectedDate);
		});
	});

	describe('Fees Mapping', () => {
		it('does not generate S62aFees update if no fee answers are provided', () => {
			const mapper = new S62aCaseUpdateMapper({});
			const result = mapper.generateUpdateInput();

			assert.strictEqual(result.S62aFees, undefined);
		});

		it('maps fee boolean fields to true boolean values', () => {
			const answers: UpdateCaseAnswers = {
				hasPreApplicationFee: 'yes',
				hasApplicationFee: true,
				eligibleForFeeRefund: 'no'
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aFees, {
				upsert: {
					create: {
						hasPreApplicationFee: true,
						hasApplicationFee: true,
						eligibleForFeeRefund: false
					},
					update: {
						hasPreApplicationFee: true,
						hasApplicationFee: true,
						eligibleForFeeRefund: false
					}
				}
			});
		});

		it('maps fee string/number fields correctly, allowing zero but converting empty strings to null', () => {
			const answers: UpdateCaseAnswers = {
				preApplicationFee: '1500.50',
				applicationFee: 0,
				applicationFeeRefundAmount: ''
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aFees, {
				upsert: {
					create: {
						preApplicationFee: 1500.5,
						applicationFee: 0,
						applicationFeeRefundAmount: null
					},
					update: {
						preApplicationFee: 1500.5,
						applicationFee: 0,
						applicationFeeRefundAmount: null
					}
				}
			});
		});

		it('maps fee date fields correctly', () => {
			const date = new Date('2026-08-01T10:00:00Z');
			const answers: UpdateCaseAnswers = {
				invoiceDate: date,
				applicationFeeReceivedDate: date
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(result.S62aFees, {
				upsert: {
					create: {
						invoiceDate: date,
						applicationFeeReceivedDate: date
					},
					update: {
						invoiceDate: date,
						applicationFeeReceivedDate: date
					}
				}
			});
		});
	});

	describe('Details Tab — Lookups', () => {
		it('connects stage, category and procedure when ids are provided', () => {
			const answers: UpdateCaseAnswers = {
				stageId: 'stage-1',
				categoryId: 'major-minerals',
				procedureId: 'hearing'
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(result.Stage, { connect: { id: 'stage-1' } });
			assert.deepStrictEqual(sharedDetailsUpdate(result).Category, { connect: { id: 'major-minerals' } });
			assert.deepStrictEqual(sharedDetailsUpdate(result).Procedure, { connect: { id: 'hearing' } });
		});

		it('disconnects stage, category and procedure when cleared', () => {
			const answers: UpdateCaseAnswers = {
				stageId: null,
				categoryId: '',
				procedureId: null
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(result.Stage, { disconnect: true });
			assert.deepStrictEqual(sharedDetailsUpdate(result).Category, { disconnect: true });
			assert.deepStrictEqual(sharedDetailsUpdate(result).Procedure, { disconnect: true });
		});
	});

	describe('Details Tab — String scalars', () => {
		it('maps reference and health & safety strings when provided', () => {
			const answers: UpdateCaseAnswers = {
				lpaReference: 'LPA/123',
				listedBuildingReference: 'LBC/456',
				healthAndSafetyIssue: 'Asbestos present'
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(result.lpaReference, 'LPA/123');
			assert.strictEqual(result.listedBuildingReference, 'LBC/456');
			assert.strictEqual(sharedDetailsUpdate(result).healthAndSafetyIssue, 'Asbestos present');
		});

		it('clears reference and health & safety strings to null when empty', () => {
			const answers: UpdateCaseAnswers = {
				lpaReference: '',
				listedBuildingReference: '',
				healthAndSafetyIssue: ''
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(result.lpaReference, null);
			assert.strictEqual(result.listedBuildingReference, null);
			assert.strictEqual(sharedDetailsUpdate(result).healthAndSafetyIssue, null);
		});
	});

	describe('Details Tab — Booleans', () => {
		it('maps "No" (boolean false) to false, not null', () => {
			const answers = {
				isGreenBelt: false,
				cilLiable: false,
				bngExempt: false
			} as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).isGreenBelt, false);
			assert.strictEqual(sharedDetailsUpdate(result).cilLiable, false);
			assert.strictEqual(sharedDetailsUpdate(result).bngExempt, false);
		});

		it('maps "Yes" (boolean true) to true', () => {
			const answers = {
				isGreenBelt: true,
				cilLiable: true,
				bngExempt: true
			} as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).isGreenBelt, true);
			assert.strictEqual(sharedDetailsUpdate(result).cilLiable, true);
			assert.strictEqual(sharedDetailsUpdate(result).bngExempt, true);
		});

		it('clears booleans to null when the value is null (remove and save)', () => {
			const answers = {
				isGreenBelt: null,
				cilLiable: null,
				bngExempt: null
			} as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).isGreenBelt, null);
			assert.strictEqual(sharedDetailsUpdate(result).cilLiable, null);
			assert.strictEqual(sharedDetailsUpdate(result).bngExempt, null);
		});
	});

	describe('Details Tab — CIL amount', () => {
		it('maps a CIL amount to a Decimal', () => {
			const answers: UpdateCaseAnswers = { cilAmount: 1500.5 };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).cilAmount, new Prisma.Decimal(1500.5));
		});

		it('maps a CIL amount of 0 rather than treating it as cleared', () => {
			const answers: UpdateCaseAnswers = { cilAmount: 0 };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).cilAmount, new Prisma.Decimal(0));
		});

		it('clears the CIL amount to null when empty/removed', () => {
			const answers = { cilAmount: null } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).cilAmount, null);
		});
	});
	describe('LPA Contact Mapping', () => {
		it('generates upserts for LPA and Secondary LPA contacts when provided', () => {
			const answers: UpdateCaseAnswers = {
				lpaFirstName: 'John',
				lpaLastName: 'Doe',
				secondaryLpaEmailAddress: 'jane@council.gov.uk'
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).LpaContact, {
				upsert: {
					create: { firstName: 'John', lastName: 'Doe', email: null, telephoneNumber: null },
					update: { firstName: 'John', lastName: 'Doe', email: null, telephoneNumber: null }
				}
			});

			assert.deepStrictEqual(sharedDetailsUpdate(result).SecondaryLpaContact, {
				upsert: {
					create: { firstName: null, lastName: null, email: 'jane@council.gov.uk', telephoneNumber: null },
					update: { firstName: null, lastName: null, email: 'jane@council.gov.uk', telephoneNumber: null }
				}
			});
		});
		it('should disconnect any secondary lpa names when setting boolean value to false', () => {
			const answers: UpdateCaseAnswers = {
				hasSecondaryLpa: 'no'
			};
			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();
			assert.strictEqual(sharedDetailsUpdate(result).hasSecondaryLpa, false);
			assert.deepStrictEqual(sharedDetailsUpdate(result).SecondaryLpa, { disconnect: true });
		});
	});

	describe('Parties (Agents and Applicants) Mapping', () => {
		it('creates a new agent if no relation exists in existingCase', () => {
			const answers: UpdateCaseAnswers = {
				agentName: 'New Agent Corp',
				agentAddress: { addressLine1: '1 Agent Lane' } as Address
			};
			const mapper = new S62aCaseUpdateMapper(answers, {} as S62aCaseViewModel);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.create, [
				{
					Role: { connect: { id: ORGANISATION_ROLES_ID.AGENT } },
					Organisation: {
						create: {
							name: 'New Agent Corp',
							Address: {
								create: {
									line1: '1 Agent Lane',
									line2: undefined,
									townCity: undefined,
									county: undefined,
									postcode: undefined
								}
							}
						}
					}
				}
			]);
		});

		it('updates an existing agent using the relation ID from existingCase', () => {
			const answers: UpdateCaseAnswers = { agentName: 'Updated Agent Corp' };
			const existingCase = {
				agentRelationId: 'agent-rel-1',
				agentOrganisationAddressId: 'addr-1'
			} as S62aCaseViewModel;

			const mapper = new S62aCaseUpdateMapper(answers, existingCase);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.update, [
				{
					where: { id: 'agent-rel-1' },
					data: {
						Organisation: {
							update: {
								name: 'Updated Agent Corp',
								Address: undefined
							}
						}
					}
				}
			]);
		});

		it('disconnects the agent address if it is explicitly provided as null (cleared by user)', () => {
			const answers = { agentAddress: null };
			const existingCase = {
				agentRelationId: 'agent-rel-1',
				agentOrganisationAddressId: 'addr-1'
			} as unknown as S62aCaseViewModel;

			const mapper = new S62aCaseUpdateMapper(answers as unknown as UpdateCaseAnswers, existingCase);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.update, [
				{
					where: { id: 'agent-rel-1' },
					data: {
						Organisation: {
							update: {
								name: undefined,
								Address: { disconnect: true }
							}
						}
					}
				}
			]);
		});

		it('creates new applicant organisations and updates existing ones', () => {
			const answers: UpdateCaseAnswers = {
				manageApplicantOrganisations: [
					{ id: 'org-new', organisationName: 'New Org' },
					{ id: 'org-1', organisationRelationId: 'rel-org-1', organisationName: 'Updated Org' }
				]
			};
			const mapper = new S62aCaseUpdateMapper(answers, {} as S62aCaseViewModel);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.create, [
				{
					Role: { connect: { id: ORGANISATION_ROLES_ID.APPLICANT } },
					Organisation: {
						create: {
							name: 'New Org',
							Address: undefined
						}
					}
				}
			]);

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.update, [
				{
					where: { id: 'rel-org-1' },
					data: {
						Organisation: {
							update: {
								name: 'Updated Org',
								Address: undefined
							}
						}
					}
				}
			]);
		});

		it('handles applicant contacts moving between organisations', () => {
			const existingCase = {
				applicantType: APPLICANT_TYPE_ID.ORGANISATION,
				manageApplicantOrganisations: [
					{ id: 'org-A', organisationRelationId: 'rel-org-A' },
					{ id: 'org-B', organisationRelationId: 'rel-org-B' }
				],
				manageApplicantContactDetails: [
					{ id: 'contact-1', organisationToContactRelationId: 'otc-1', applicantContactOrganisation: 'org-A' }
				]
			} as unknown as S62aCaseViewModel;

			// Contact 1 moves from org-A to org-B
			const answers: UpdateCaseAnswers = {
				manageApplicantContactDetails: [
					{
						id: 'contact-1',
						organisationToContactRelationId: 'otc-1',
						applicantContactOrganisation: 'org-B',
						applicantFirstName: 'Moved'
					}
				]
			};

			const mapper = new S62aCaseUpdateMapper(answers, existingCase);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.update, [
				{
					where: { id: 'rel-org-A' },
					data: { Organisation: { update: { OrganisationToContact: { deleteMany: [{ id: 'otc-1' }] } } } }
				},
				{
					where: { id: 'rel-org-B' },
					data: {
						Organisation: {
							update: { OrganisationToContact: { create: [{ Contact: { connect: { id: 'contact-1' } } }] } }
						}
					}
				}
			]);
		});

		it('updates applicant contacts directly connected to the case (Individual Applicant)', () => {
			const answers: UpdateCaseAnswers = {
				applicantType: 'individual',
				manageApplicantContactDetails: [
					{ applicantRelationId: 'rel-ind-1', applicantFirstName: 'Bob' },
					{ applicantFirstName: 'New Bob' }
				]
			};
			const existingCase = { applicantType: APPLICANT_TYPE_ID.INDIVIDUAL } as S62aCaseViewModel;

			const mapper = new S62aCaseUpdateMapper(answers, existingCase);
			const result = mapper.generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.update, [
				{
					where: { id: 'rel-ind-1' },
					data: {
						Contact: { update: { firstName: 'Bob', lastName: null, email: null, telephoneNumber: null } }
					}
				}
			]);

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aToApplicants?.create, [
				{
					Role: { connect: { id: ORGANISATION_ROLES_ID.APPLICANT } },
					Contact: { create: { firstName: 'New Bob', lastName: null, email: null, telephoneNumber: null } }
				}
			]);
		});
	});

	describe('Additional Contacts Mapping', () => {
		it('creates new additional contacts, defaulting to interested-party and mapping orgName properly', () => {
			const answers: UpdateCaseAnswers = {
				manageAdditionalContacts: [
					{
						firstName: 'Jane',
						lastName: 'Smith',
						organisationName: 'Community Org',
						additionalContactType: 'interested-party'
					},
					{
						firstName: 'Bob',
						additionalContactType: 'other',
						additionalContactType_otherContactType: 'Local MP'
					}
				]
			};

			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			const createOps = sharedDetailsUpdate(result).S62aToApplicants
				?.create as Prisma.S62aToApplicantCreateWithoutS62AInput[];
			assert.strictEqual(createOps.length, 2);

			assert.deepStrictEqual(createOps[0].Role?.connectOrCreate, {
				where: { id: 'interested-party' },
				create: { id: 'interested-party', displayName: 'Interested party' }
			});
			assert.deepStrictEqual(createOps[0].Contact?.create, {
				firstName: 'Jane',
				lastName: 'Smith',
				orgName: 'Community Org',
				email: null,
				telephoneNumber: null
			});

			assert.deepStrictEqual(createOps[1].Role?.connectOrCreate, {
				where: { id: 'local-mp' },
				create: { id: 'local-mp', displayName: 'Local MP' }
			});
			assert.deepStrictEqual(createOps[1].Contact?.create, {
				firstName: 'Bob',
				lastName: null,
				orgName: null,
				email: null,
				telephoneNumber: null
			});
		});

		it('updates existing additional contacts via their relation ID', () => {
			const answers: UpdateCaseAnswers = {
				manageAdditionalContacts: [
					{
						additionalContactRelationId: 'rel-add-1',
						firstName: 'Updated John',
						additionalContactType: 'statutory_consultee'
					}
				]
			};

			const mapper = new S62aCaseUpdateMapper(answers);
			const result = mapper.generateUpdateInput();

			const updateOps = sharedDetailsUpdate(result).S62aToApplicants
				?.update as Prisma.S62aToApplicantUpdateWithWhereUniqueWithoutS62AInput[];
			assert.strictEqual(updateOps.length, 1);

			assert.strictEqual(updateOps[0].where.id, 'rel-add-1');
			assert.deepStrictEqual(updateOps[0].data.Role?.connectOrCreate, {
				where: { id: 'statutory_consultee' },
				create: { id: 'statutory_consultee', displayName: 'Interested party' }
			});
			assert.strictEqual((updateOps[0].data.Contact?.update as any).firstName, 'Updated John');
		});
	});

	describe('EIA Tab', () => {
		it('maps EIA booleans to true/false', () => {
			const answers = {
				eiaScreening: true,
				eiaScreeningOutcome: false
			} as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).eiaScreening, true);
			assert.strictEqual(sharedDetailsUpdate(result).eiaScreeningOutcome, false);
		});

		it('clears EIA booleans to null when the value is null (remove and save)', () => {
			const answers = {
				eiaScreening: null,
				eiaScreeningOutcome: null
			} as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).eiaScreening, null);
			assert.strictEqual(sharedDetailsUpdate(result).eiaScreeningOutcome, null);
		});

		it('does not emit EIA fields when they are not in the payload', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).eiaScreening, undefined);
			assert.strictEqual(sharedDetailsUpdate(result).eiaScreeningOutcome, undefined);
		});

		it('Makes sure to wipe targetDecisionDate if eiaScreening is set to yes without an outcome', () => {
			const answers = { eiaScreening: true } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(caseDatesUpdate(result).targetDecisionDate, null);
			assert.strictEqual(caseDatesUpdate(result).targetDecisionDate, null);
		});

		it('maps environmentalStatementReceivedDate into the shared dates upsert', () => {
			const esDate = new Date('2026-09-01T09:00:00Z');
			const answers: UpdateCaseAnswers = { environmentalStatementReceivedDate: esDate };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			// Stored in the shared dates, so the case's own dates aren't touched
			assert.deepStrictEqual(sharedDatesUpdate(result), { environmentalStatementReceivedDate: esDate });
			assert.strictEqual(result.S62aDates, undefined);
		});

		it('nullifies environmentalStatementReceivedDate when cleared', () => {
			const answers: UpdateCaseAnswers = { environmentalStatementReceivedDate: null };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			// Stored in the shared dates, so the case's own dates aren't touched
			assert.deepStrictEqual(sharedDatesUpdate(result), { environmentalStatementReceivedDate: null });
			assert.strictEqual(result.S62aDates, undefined);
		});
	});

	describe('Press Notice Tab', () => {
		it('maps valid press notice fields (number, string, null) to the update input', () => {
			const answers = {
				pressNoticeCost: 1500,
				pressNoticePlaced: 'Newspaper',
				pressNoticeReference: 'PN-12345'
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.ok(result.pressNoticeCost instanceof Prisma.Decimal);
			assert.strictEqual(result.pressNoticeCost?.toNumber(), 1500);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticePlaced, 'Newspaper');
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticeReference, 'PN-12345');
		});

		it('maps pressNoticeCost correctly when supplied as a string', () => {
			const answers = {
				pressNoticeCost: '500.50'
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.ok(result.pressNoticeCost instanceof Prisma.Decimal);
			assert.strictEqual(result.pressNoticeCost.toNumber(), 500.5);
		});

		it('clears press notice fields to null when values are cleared or invalid', () => {
			const answers = {
				pressNoticeCost: null,
				pressNoticePlaced: null,
				pressNoticeReference: null
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(result.pressNoticeCost, null);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticePlaced, null);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticeReference, null);
		});

		it('normalises unexpected press notice values to null without throwing', () => {
			const answers = {
				pressNoticeCost: true,
				pressNoticePlaced: 24601,
				pressNoticeReference: { invalid: 'object' }
			} as unknown as UpdateCaseAnswers;

			let result: ReturnType<S62aCaseUpdateMapper['generateUpdateInput']> | undefined;

			assert.doesNotThrow(() => {
				result = new S62aCaseUpdateMapper(answers).generateUpdateInput();
			});

			assert.strictEqual(result?.pressNoticeCost, null);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticePlaced, null);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticeReference, null);
		});

		it('does not emit press notice fields when they are not in the payload', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(result.pressNoticeCost, undefined);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticePlaced, undefined);
			assert.strictEqual(sharedDetailsUpdate(result).pressNoticeReference, undefined);
		});
	});

	describe('Case Team Tab', () => {
		const allocated = new Date('2026-07-01T09:00:00Z');

		it('connects or creates a User for each role from the Entra ID', () => {
			const answers: UpdateCaseAnswers = {
				caseOfficerId: 'entra-officer',
				assessorInspectorId: 'entra-assessor',
				planningOfficerId: 'entra-planning',
				readerId: 'entra-reader'
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).CaseOfficer, {
				connectOrCreate: { where: { idpUserId: 'entra-officer' }, create: { idpUserId: 'entra-officer' } }
			});
			assert.deepStrictEqual(result.AssessorInspector, {
				connectOrCreate: { where: { idpUserId: 'entra-assessor' }, create: { idpUserId: 'entra-assessor' } }
			});
			assert.deepStrictEqual(sharedDetailsUpdate(result).PlanningOfficer, {
				connectOrCreate: { where: { idpUserId: 'entra-planning' }, create: { idpUserId: 'entra-planning' } }
			});
			assert.deepStrictEqual(sharedDetailsUpdate(result).Reader, {
				connectOrCreate: { where: { idpUserId: 'entra-reader' }, create: { idpUserId: 'entra-reader' } }
			});
		});

		it('disconnects a role when cleared with null or an empty string', () => {
			const answers: UpdateCaseAnswers = {
				caseOfficerId: null,
				readerId: ''
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).CaseOfficer, { disconnect: true });
			assert.deepStrictEqual(sharedDetailsUpdate(result).Reader, { disconnect: true });
		});

		it('does not touch roles that are absent from the payload', () => {
			const result = new S62aCaseUpdateMapper({ caseOfficerId: 'entra-officer' }).generateUpdateInput();

			assert.strictEqual(result.AssessorInspector, undefined);
			assert.strictEqual(sharedDetailsUpdate(result).PlanningOfficer, undefined);
			assert.strictEqual(sharedDetailsUpdate(result).Reader, undefined);
		});

		it('updates persisted inspector rows and deletes the rest', () => {
			const answers: UpdateCaseAnswers = {
				manageCaseTeamInspectors: [
					{
						id: 'inspector-row-1',
						inspectorId: 'entra-1',
						inspectorAssignedDate: allocated,
						inspectorAppointedDate: allocated
					},
					{ id: 'inspector-row-2', inspectorId: 'entra-2' }
				]
			};
			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageCaseTeamInspectors: ['inspector-row-1', 'inspector-row-2'] })
			).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).Inspectors, {
				deleteMany: {
					id: { notIn: ['inspector-row-1', 'inspector-row-2'] }
				},
				update: [
					{
						where: { id: 'inspector-row-1' },
						data: {
							User: { connectOrCreate: { where: { idpUserId: 'entra-1' }, create: { idpUserId: 'entra-1' } } },
							assignedDate: allocated,
							appointedDate: allocated
						}
					},
					{
						where: { id: 'inspector-row-2' },
						data: {
							User: { connectOrCreate: { where: { idpUserId: 'entra-2' }, create: { idpUserId: 'entra-2' } } },
							assignedDate: null,
							appointedDate: null
						}
					}
				]
			});
		});

		it('clears every inspector row when the list is empty', () => {
			const answers: UpdateCaseAnswers = { manageCaseTeamInspectors: [] };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).Inspectors, { deleteMany: {} });
		});

		it('clears every inspector row when the list is null', () => {
			const answers: UpdateCaseAnswers = { manageCaseTeamInspectors: null };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).Inspectors, { deleteMany: {} });
		});

		it('does not touch the inspector rows when the list is absent from the payload', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).Inspectors, undefined);
		});

		it('skips list items with no inspector selected', () => {
			const answers: UpdateCaseAnswers = {
				manageCaseTeamInspectors: [
					{ id: 'inspector-row-1', inspectorId: 'entra-1' },
					{ id: 'inspector-row-2', inspectorAssignedDate: allocated }
				]
			};

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageCaseTeamInspectors: ['inspector-row-1', 'inspector-row-2'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).Inspectors?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).Inspectors?.create, undefined);
			assert.deepStrictEqual(sharedDetailsUpdate(result).Inspectors?.deleteMany, {
				id: { notIn: ['inspector-row-1'] }
			});
		});

		it('converts an ISO date string into a Date', () => {
			const answers = {
				manageCaseTeamInspectors: [
					{ id: 'inspector-row-1', inspectorId: 'entra-1', inspectorAssignedDate: '2026-07-01T09:00:00Z' }
				]
			} as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageCaseTeamInspectors: ['inspector-row-1'] })
			).generateUpdateInput();

			const updated = sharedDetailsUpdate(result).Inspectors?.update?.[0];

			assert.ok(updated);
			assert.ok(updated.data.assignedDate instanceof Date);
			assert.deepStrictEqual(updated.data.assignedDate, allocated);
		});

		it('creates a new inspector row when no row id is present', () => {
			const answers: UpdateCaseAnswers = {
				manageCaseTeamInspectors: [
					{
						inspectorId: 'entra-new',
						inspectorAssignedDate: '2026-07-01T09:00:00Z',
						inspectorAppointedDate: '2026-07-01T09:00:00Z'
					}
				]
			};

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).Inspectors, {
				deleteMany: {},
				create: [
					{
						User: {
							connectOrCreate: {
								where: { idpUserId: 'entra-new' },
								create: { idpUserId: 'entra-new' }
							}
						},
						assignedDate: new Date('2026-07-01T09:00:00Z'),
						appointedDate: new Date('2026-07-01T09:00:00Z')
					}
				]
			});
		});

		it('handles simultaneous creation and update of inspectors', () => {
			const answers: UpdateCaseAnswers = {
				manageCaseTeamInspectors: [{ id: 'inspector-row-1', inspectorId: 'entra-1' }, { inspectorId: 'entra-2' }]
			};

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageCaseTeamInspectors: ['inspector-row-1'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).Inspectors?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).Inspectors?.create?.length, 1);
			assert.deepStrictEqual(sharedDetailsUpdate(result).Inspectors?.deleteMany, {
				id: { notIn: ['inspector-row-1'] }
			});
		});

		it('creates a row for a new inspector whose id came from dynamic-forms, not the database', () => {
			const answers: UpdateCaseAnswers = {
				manageCaseTeamInspectors: [
					{ id: 'inspector-row-1', inspectorId: 'entra-1' },
					{ id: 'unsaved-uuid', inspectorId: 'entra-2' }
				]
			};

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageCaseTeamInspectors: ['inspector-row-1'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).Inspectors?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).Inspectors?.update?.[0].where.id, 'inspector-row-1');
			assert.strictEqual(sharedDetailsUpdate(result).Inspectors?.create?.length, 1);
			assert.deepStrictEqual(sharedDetailsUpdate(result).Inspectors?.deleteMany, {
				id: { notIn: ['inspector-row-1'] }
			});
		});
	});

	describe('Pre-Application Tab', () => {
		const receivedDate = new Date('2026-05-01T09:00:00Z');
		const issuedDate = new Date('2026-06-01T09:00:00Z');

		it('connects the advice lookup when an id is provided', () => {
			const answers: UpdateCaseAnswers = { preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).PreApplicationAdvice, {
				connect: { id: PRE_APPLICATION_ADVICE_ID.COUNCIL }
			});
		});

		it('connects the "No" option rather than treating it as cleared', () => {
			const answers: UpdateCaseAnswers = { preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).PreApplicationAdvice, {
				connect: { id: PRE_APPLICATION_ADVICE_ID.NO }
			});
		});

		it('disconnects the advice lookup when cleared with null or an empty string', () => {
			assert.deepStrictEqual(
				sharedDetailsUpdate(new S62aCaseUpdateMapper({ preApplicationAdviceId: null }).generateUpdateInput())
					.PreApplicationAdvice,
				{ disconnect: true }
			);
			assert.deepStrictEqual(
				sharedDetailsUpdate(new S62aCaseUpdateMapper({ preApplicationAdviceId: '' }).generateUpdateInput())
					.PreApplicationAdvice,
				{ disconnect: true }
			);
		});

		it('maps the reference, clearing to null when empty', () => {
			assert.strictEqual(
				sharedDetailsUpdate(new S62aCaseUpdateMapper({ preApplicationReference: 'PREAPP/123' }).generateUpdateInput())
					.preApplicationReference,
				'PREAPP/123'
			);
			assert.strictEqual(
				sharedDetailsUpdate(new S62aCaseUpdateMapper({ preApplicationReference: '' }).generateUpdateInput())
					.preApplicationReference,
				null
			);
		});

		it('maps both dates into the shared dates upsert', () => {
			const answers: UpdateCaseAnswers = {
				preApplicationReceivedDate: receivedDate,
				preApplicationAdviceIssuedDate: issuedDate
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			// Stored in the shared dates, so the case's own dates aren't touched
			assert.deepStrictEqual(sharedDatesUpdate(result), {
				preApplicationReceivedDate: receivedDate,
				preApplicationAdviceIssuedDate: issuedDate
			});
			assert.strictEqual(result.S62aDates, undefined);
		});

		it('nullifies the dates when cleared', () => {
			const answers: UpdateCaseAnswers = {
				preApplicationReceivedDate: null,
				preApplicationAdviceIssuedDate: null
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			// Stored in the shared dates, so the case's own dates aren't touched
			assert.deepStrictEqual(sharedDatesUpdate(result), {
				preApplicationReceivedDate: null,
				preApplicationAdviceIssuedDate: null
			});
			assert.strictEqual(result.S62aDates, undefined);
		});

		it('does not emit pre-application fields when absent from the payload', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).PreApplicationAdvice, undefined);
			assert.strictEqual(sharedDetailsUpdate(result).preApplicationReference, undefined);
			assert.strictEqual(result.S62aDates, undefined);
		});
	});

	describe('Outcome Tab', () => {
		const decisionDate = new Date('2026-10-01T09:00:00Z');
		const recoveredReportSentDate = new Date('2026-10-15T09:00:00Z');

		it('connects both lookups when ids are provided', () => {
			const answers: UpdateCaseAnswers = {
				outcomeTypeId: OUTCOME_TYPE_ID.DECISION,
				decisionOutcomeId: DECISION_OUTCOME_ID.GRANTED_WITH_CONDITIONS
			};
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(result.OutcomeType, { connect: { id: OUTCOME_TYPE_ID.DECISION } });
			assert.deepStrictEqual(result.DecisionOutcome, {
				connect: { id: DECISION_OUTCOME_ID.GRANTED_WITH_CONDITIONS }
			});
		});

		it('connects the "Refused" outcome rather than treating it as cleared', () => {
			const answers: UpdateCaseAnswers = { decisionOutcomeId: DECISION_OUTCOME_ID.REFUSED };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(result.DecisionOutcome, { connect: { id: DECISION_OUTCOME_ID.REFUSED } });
		});

		it('disconnects the lookups when cleared with null or an empty string', () => {
			assert.deepStrictEqual(new S62aCaseUpdateMapper({ outcomeTypeId: null }).generateUpdateInput().OutcomeType, {
				disconnect: true
			});
			assert.deepStrictEqual(
				new S62aCaseUpdateMapper({ decisionOutcomeId: '' }).generateUpdateInput().DecisionOutcome,
				{ disconnect: true }
			);
		});

		it('maps both dates into the shared dates upsert', () => {
			const answers: UpdateCaseAnswers = { decisionDate, recoveredReportSentDate };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			// Stored in the shared dates, so the case's own dates aren't touched
			assert.deepStrictEqual(sharedDatesUpdate(result), { decisionDate, recoveredReportSentDate });
			assert.strictEqual(result.S62aDates, undefined);
		});

		it('nullifies the dates when cleared', () => {
			const answers: UpdateCaseAnswers = { decisionDate: null, recoveredReportSentDate: null };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			// Stored in the shared dates, so the case's own dates aren't touched
			assert.deepStrictEqual(sharedDatesUpdate(result), { decisionDate: null, recoveredReportSentDate: null });
			assert.strictEqual(result.S62aDates, undefined);
		});

		it('does not touch recoveredDate when only recoveredReportSentDate is provided', () => {
			const result = new S62aCaseUpdateMapper({ recoveredReportSentDate }).generateUpdateInput();

			// Stored in the shared dates, so the case's own dates aren't touched
			assert.deepStrictEqual(sharedDatesUpdate(result), { recoveredReportSentDate });
			assert.strictEqual(result.S62aDates, undefined);
			assert.strictEqual(sharedDatesUpdate(result).recoveredDate, undefined);
		});

		it('does not emit outcome fields when absent from the payload', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(result.OutcomeType, undefined);
			assert.strictEqual(result.DecisionOutcome, undefined);
			assert.strictEqual(result.S62aDates, undefined);
		});
	});

	describe('Event Tab', () => {
		const hearingDate = new Date('2026-09-01T09:00:00Z');
		const siteVisitDate = new Date('2026-09-05T09:00:00Z');

		it('does not generate an S62aEvent update if no event answers are provided', () => {
			const result = new S62aCaseUpdateMapper({}).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).S62aEvent, undefined);
		});

		it('maps event dates into the S62aEvent upsert', () => {
			const answers: UpdateCaseAnswers = { hearingDate, siteVisitDate };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aEvent, {
				upsert: {
					create: { hearingDate, siteVisitDate },
					update: { hearingDate, siteVisitDate }
				}
			});
		});

		it('converts the durations to Decimals, allowing string input from the multi-field form', () => {
			const answers = {
				prepDuration: '2',
				sittingDuration: 3.5,
				reportingDuration: 0
			} as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			const created = (sharedDetailsUpdate(result).S62aEvent as any).upsert.create;
			assert.deepStrictEqual(created.prepDuration, new Prisma.Decimal(2));
			assert.deepStrictEqual(created.sittingDuration, new Prisma.Decimal(3.5));
			assert.deepStrictEqual(created.reportingDuration, new Prisma.Decimal(0));
		});

		it('nullifies a duration cleared to an empty string', () => {
			const answers = { prepDuration: '' } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual((sharedDetailsUpdate(result).S62aEvent as any).upsert.create.prepDuration, null);
		});

		it('maps the venue, clearing to null when empty', () => {
			assert.strictEqual(
				(sharedDetailsUpdate(new S62aCaseUpdateMapper({ venue: 'Town Hall' }).generateUpdateInput()).S62aEvent as any)
					.upsert.create.venue,
				'Town Hall'
			);
			assert.strictEqual(
				(sharedDetailsUpdate(new S62aCaseUpdateMapper({ venue: '' }).generateUpdateInput()).S62aEvent as any).upsert
					.create.venue,
				null
			);
		});

		it('connects the site visit type lookup when an id is provided', () => {
			const answers: UpdateCaseAnswers = { siteVisitTypeId: SITE_VISIT_TYPE_ID.UNACCOMPANIED };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual((sharedDetailsUpdate(result).S62aEvent as any).upsert.create.SiteVisitType, {
				connect: { id: SITE_VISIT_TYPE_ID.UNACCOMPANIED }
			});
		});

		it('disconnects the site visit type when cleared', () => {
			const answers: UpdateCaseAnswers = { siteVisitTypeId: null };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual((sharedDetailsUpdate(result).S62aEvent as any).upsert.update.SiteVisitType, {
				disconnect: true
			});
		});

		it('does not write the site visit type as a scalar column', () => {
			const answers: UpdateCaseAnswers = { siteVisitTypeId: SITE_VISIT_TYPE_ID.ACCESS_REQUIRED };
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual((sharedDetailsUpdate(result).S62aEvent as any).upsert.create.siteVisitTypeId, undefined);
		});

		it('does not put event fields on the case itself', () => {
			const result = new S62aCaseUpdateMapper({ hearingDate }).generateUpdateInput();

			assert.strictEqual((result as any).hearingDate, undefined);
			assert.strictEqual(result.S62aDates, undefined);
		});
	});

	describe('Waste Tab', () => {
		it('maps the description, clearing to null when empty', () => {
			assert.strictEqual(
				sharedDetailsUpdate(
					new S62aCaseUpdateMapper({ wasteActivitiesDescription: 'Sorting and baling' }).generateUpdateInput()
				).wasteActivitiesDescription,
				'Sorting and baling'
			);
			assert.strictEqual(
				sharedDetailsUpdate(new S62aCaseUpdateMapper({ wasteActivitiesDescription: '' }).generateUpdateInput())
					.wasteActivitiesDescription,
				null
			);
		});

		it('maps the waste management boolean', () => {
			const answers = { isWasteManagementDevelopment: true } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).isWasteManagementDevelopment, true);
		});

		it('maps a false boolean rather than treating it as cleared', () => {
			const answers = { isWasteManagementDevelopment: false } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).isWasteManagementDevelopment, false);
		});

		it('nullifies the boolean when cleared', () => {
			const answers = { isWasteManagementDevelopment: null } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).isWasteManagementDevelopment, null);
		});

		it('updates existing waste type rows and deletes rows omitted from the payload', () => {
			const answers = {
				manageWasteTypes: [
					{
						id: 'row-1',
						wasteTypeId: WASTE_TYPE_ID.INERT_LANDFILL,
						voidCapacityUnitId: WASTE_UNIT_ID.CUBIC_METRES,
						[`voidCapacityUnitId_${WASTE_UNIT_ID.CUBIC_METRES}`]: '34',
						maxAnnualThroughputUnitId: WASTE_UNIT_ID.TONNES,
						[`maxAnnualThroughputUnitId_${WASTE_UNIT_ID.TONNES}`]: '55'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageWasteTypes: ['row-1'] })
			).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes, {
				deleteMany: {
					id: { notIn: ['row-1'] }
				},
				update: [
					{
						where: { id: 'row-1' },
						data: {
							WasteType: { connect: { id: WASTE_TYPE_ID.INERT_LANDFILL } },
							voidCapacity: new Prisma.Decimal(34),
							VoidCapacityUnit: { connect: { id: WASTE_UNIT_ID.CUBIC_METRES } },
							maxAnnualThroughput: new Prisma.Decimal(55),
							MaxAnnualThroughputUnit: { connect: { id: WASTE_UNIT_ID.TONNES } }
						}
					}
				]
			});
		});

		it('ignores the amounts for units that were not selected', () => {
			const answers = {
				manageWasteTypes: [
					{
						id: 'row-1',
						wasteTypeId: WASTE_TYPE_ID.INERT_LANDFILL,
						voidCapacityUnitId: WASTE_UNIT_ID.TONNES,
						// the hidden reveals still submit their inputs, so both arrive
						[`voidCapacityUnitId_${WASTE_UNIT_ID.CUBIC_METRES}`]: '999',
						[`voidCapacityUnitId_${WASTE_UNIT_ID.TONNES}`]: '12'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageWasteTypes: ['row-1'] })
			).generateUpdateInput();
			const updated = sharedDetailsUpdate(result).WasteTypes?.update?.[0];

			assert.ok(updated);
			assert.deepStrictEqual(updated.data.voidCapacity, new Prisma.Decimal(12));
		});

		it('writes a null amount when the selected unit has no value', () => {
			const answers = {
				manageWasteTypes: [
					{
						id: 'row-1',
						wasteTypeId: WASTE_TYPE_ID.MUNICIPAL,
						maxAnnualThroughputUnitId: WASTE_UNIT_ID.LITRES,
						[`maxAnnualThroughputUnitId_${WASTE_UNIT_ID.LITRES}`]: ''
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageWasteTypes: ['row-1'] })
			).generateUpdateInput();
			const updated = sharedDetailsUpdate(result).WasteTypes?.update?.[0];

			assert.ok(updated);
			assert.strictEqual(updated.data.maxAnnualThroughput, null);
			assert.strictEqual(updated.data.voidCapacity, null);
			assert.deepStrictEqual(updated.data.VoidCapacityUnit, { disconnect: true });
		});

		it('skips rows with no waste type selected', () => {
			const answers = {
				manageWasteTypes: [
					{ id: 'row-1', wasteTypeId: WASTE_TYPE_ID.INERT_LANDFILL },
					{ id: 'row-2', voidCapacityUnitId: WASTE_UNIT_ID.TONNES }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageWasteTypes: ['row-1', 'row-2'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes?.create, undefined);
			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes?.deleteMany, {
				id: { notIn: ['row-1'] }
			});
		});

		it('clears every waste type row when the list is empty', () => {
			const answers = { manageWasteTypes: [] } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes, { deleteMany: {} });
		});

		it('clears every waste type row when the list is null', () => {
			const answers = { manageWasteTypes: null } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes, { deleteMany: {} });
		});

		it('does not touch the waste type rows when the list is absent from the payload', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes, undefined);
		});

		it('creates a new waste type row when no row id is present', () => {
			const answers = {
				manageWasteTypes: [
					{
						wasteTypeId: WASTE_TYPE_ID.HAZARDOUS,
						maxAnnualThroughputUnitId: WASTE_UNIT_ID.TONNES,
						[`maxAnnualThroughputUnitId_${WASTE_UNIT_ID.TONNES}`]: '100'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes, {
				deleteMany: {},
				create: [
					{
						WasteType: { connect: { id: WASTE_TYPE_ID.HAZARDOUS } },
						voidCapacity: null,
						VoidCapacityUnit: undefined,
						maxAnnualThroughput: new Prisma.Decimal(100),
						MaxAnnualThroughputUnit: { connect: { id: WASTE_UNIT_ID.TONNES } }
					}
				]
			});
		});

		it('handles simultaneous creation and update of waste types', () => {
			const answers = {
				manageWasteTypes: [
					{ id: 'row-1', wasteTypeId: WASTE_TYPE_ID.MUNICIPAL },
					{ wasteTypeId: WASTE_TYPE_ID.INERT_LANDFILL }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageWasteTypes: ['row-1'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes?.create?.length, 1);
			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes?.deleteMany, {
				id: { notIn: ['row-1'] }
			});
		});

		it('creates a row for a new waste type whose id came from dynamic-forms, not the database', () => {
			const answers = {
				manageWasteTypes: [
					{ id: 'row-1', wasteTypeId: WASTE_TYPE_ID.MUNICIPAL },
					{ id: 'unsaved-uuid', wasteTypeId: WASTE_TYPE_ID.INERT_LANDFILL }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageWasteTypes: ['row-1'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes?.update?.[0].where.id, 'row-1');
			assert.strictEqual(sharedDetailsUpdate(result).WasteTypes?.create?.length, 1);
			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes?.create?.[0].WasteType, {
				connect: { id: WASTE_TYPE_ID.INERT_LANDFILL }
			});
			assert.deepStrictEqual(sharedDetailsUpdate(result).WasteTypes?.deleteMany, {
				id: { notIn: ['row-1'] }
			});
		});
	});

	describe('Residential Tab', () => {
		it('maps the booleans into the S62aResidential upsert', () => {
			const answers = {
				hasResidentialUnitsChange: true,
				hasExistingHousing: false
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aResidential, {
				upsert: {
					create: { hasResidentialUnitsChange: true, hasExistingHousing: false },
					update: { hasResidentialUnitsChange: true, hasExistingHousing: false }
				}
			});
		});

		it('nullifies a boolean when cleared', () => {
			const answers = { hasProposedHousing: null } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual((sharedDetailsUpdate(result).S62aResidential as any).upsert.create.hasProposedHousing, null);
		});

		it('does not generate an S62aResidential update when no residential answers are provided', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).S62aResidential, undefined);
		});

		it('maps the housing entries into nested creates, connecting the lookups', () => {
			const answers = {
				manageProposedHousing: [
					{
						id: 'row-1',
						occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING,
						unitTypeId: UNIT_TYPE_ID.HOUSES,
						bedroomsUnknown: '0',
						bedroomsOne: '4',
						bedroomsTwo: '6',
						bedroomsThree: '',
						bedroomsFourPlus: '2'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();
			const [created] = (sharedDetailsUpdate(result).S62aResidential as any).upsert.create.Housing.create;

			assert.deepStrictEqual(created.HousingType, { connect: { id: HOUSING_TYPE_ID.PROPOSED } });
			assert.deepStrictEqual(created.OccupancyType, { connect: { id: OCCUPANCY_TYPE_ID.MARKET_HOUSING } });
			assert.deepStrictEqual(created.UnitType, { connect: { id: UNIT_TYPE_ID.HOUSES } });

			// Bands arrive as strings from the multi-field input
			assert.strictEqual(created.bedroomsOne, 4);
			assert.strictEqual(created.bedroomsFourPlus, 2);
		});

		it('refuses to save an entry missing a lookup, rather than dropping it', () => {
			const answers = {
				manageProposedHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING, unitTypeId: UNIT_TYPE_ID.HOUSES },
					{ id: 'row-2', occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES }
				]
			} as unknown as UpdateCaseAnswers;

			assert.throws(
				() => new S62aCaseUpdateMapper(answers).generateUpdateInput(),
				/occupancy type and unit type are required/
			);
		});

		it('keeps a zero band distinct from an unanswered one', () => {
			const answers = {
				manageProposedHousing: [
					{
						id: 'row-1',
						occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING,
						unitTypeId: UNIT_TYPE_ID.HOUSES,
						bedroomsUnknown: '0',
						bedroomsOne: ''
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();
			const [created] = (sharedDetailsUpdate(result).S62aResidential as any).upsert.create.Housing.create;

			assert.strictEqual(created.bedroomsUnknown, 0, 'zero units recorded');
			assert.strictEqual(created.bedroomsOne, null, 'band never answered');
		});

		it('scopes the delete to proposed so saving does not wipe the existing entries', () => {
			const answers = {
				manageProposedHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES, unitTypeId: UNIT_TYPE_ID.HOUSES }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageProposedHousing: ['row-1'] })
			).generateUpdateInput();
			const { update } = (sharedDetailsUpdate(result).S62aResidential as any).upsert;

			assert.deepStrictEqual(update.Housing.deleteMany, {
				housingTypeId: { in: [HOUSING_TYPE_ID.PROPOSED] },
				id: { notIn: ['row-1'] }
			});
			assert.strictEqual(update.Housing.update.length, 1);
		});

		it('does not delete anything on create, as there is nothing to replace', () => {
			const answers = { manageProposedHousing: [] } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			const { create } = (sharedDetailsUpdate(result).S62aResidential as any).upsert;
			assert.deepStrictEqual(create.Housing, { create: [] });
			assert.strictEqual(create.Housing.deleteMany, undefined);
		});

		it('clears every housing row when the list is empty', () => {
			const answers = { manageProposedHousing: [] } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual((sharedDetailsUpdate(result).S62aResidential as any).upsert.update.Housing, {
				deleteMany: {
					housingTypeId: {
						in: ['proposed']
					}
				}
			});
		});

		it('does not touch the housing rows when the list is absent from the payload', () => {
			const answers = { hasProposedHousing: true } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual((sharedDetailsUpdate(result).S62aResidential as any).upsert.create.Housing, undefined);
			assert.strictEqual((sharedDetailsUpdate(result).S62aResidential as any).upsert.update.Housing, undefined);
		});

		it('maps housing entries even when no booleans are in the payload', () => {
			const answers = {
				manageProposedHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING, unitTypeId: UNIT_TYPE_ID.HOUSES }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.ok(sharedDetailsUpdate(result).S62aResidential, 'the upsert must still be generated');
		});

		it('maps the existing housing entries with the existing housing type', () => {
			const answers = {
				manageExistingHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING, unitTypeId: UNIT_TYPE_ID.HOUSES }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();
			const [created] = (sharedDetailsUpdate(result).S62aResidential as any).upsert.create.Housing.create;

			assert.deepStrictEqual(created.HousingType, { connect: { id: HOUSING_TYPE_ID.EXISTING } });
		});

		it('scopes the delete to existing so saving does not wipe the proposed entries', () => {
			const answers = {
				manageExistingHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES, unitTypeId: UNIT_TYPE_ID.HOUSES }
				]
			} as unknown as UpdateCaseAnswers;

			const { update } = (
				sharedDetailsUpdate(
					new S62aCaseUpdateMapper(answers, persistedCase({ manageExistingHousing: ['row-1'] })).generateUpdateInput()
				).S62aResidential as any
			).upsert;

			assert.deepStrictEqual(update.Housing.deleteMany, {
				housingTypeId: {
					in: ['existing']
				},
				id: {
					notIn: ['row-1']
				}
			});
		});

		it('scopes the delete to both sides when both are in the payload', () => {
			const answers = {
				manageExistingHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING, unitTypeId: UNIT_TYPE_ID.HOUSES }
				],
				manageProposedHousing: [
					{ id: 'row-2', occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES, unitTypeId: UNIT_TYPE_ID.HOUSES }
				]
			} as unknown as UpdateCaseAnswers;

			const { update } = (
				sharedDetailsUpdate(
					new S62aCaseUpdateMapper(
						answers,
						persistedCase({ manageExistingHousing: ['row-1'], manageProposedHousing: ['row-2'] })
					).generateUpdateInput()
				).S62aResidential as any
			).upsert;

			assert.deepStrictEqual(update.Housing.deleteMany, {
				housingTypeId: {
					in: ['existing', 'proposed']
				},
				id: {
					notIn: ['row-1', 'row-2']
				}
			});

			// Both ids were loaded from the database, so they go into `update`, not `create`.
			assert.strictEqual(update.Housing.update.length, 2);
			assert.deepStrictEqual(update.Housing.update[0].data.HousingType, { connect: { id: HOUSING_TYPE_ID.EXISTING } });
			assert.deepStrictEqual(update.Housing.update[1].data.HousingType, { connect: { id: HOUSING_TYPE_ID.PROPOSED } });
		});

		it('leaves the other side alone when only one list is in the payload', () => {
			const answers = { manageExistingHousing: [] } as unknown as UpdateCaseAnswers;

			const { update } = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(answers).generateUpdateInput()).S62aResidential as any
			).upsert;

			assert.deepStrictEqual(update.Housing.deleteMany, {
				housingTypeId: {
					in: [HOUSING_TYPE_ID.EXISTING]
				}
			});
		});

		it('populates create in the update branch when adding a new housing row without an id', () => {
			const answers = {
				manageProposedHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING, unitTypeId: UNIT_TYPE_ID.HOUSES },
					{ occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES, unitTypeId: UNIT_TYPE_ID.FLATS_MAISONETTES }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageProposedHousing: ['row-1'] })
			).generateUpdateInput();
			const { update } = (sharedDetailsUpdate(result).S62aResidential as any).upsert;

			assert.strictEqual(update.Housing.update.length, 1, '1 existing row updated');
			assert.strictEqual(update.Housing.create.length, 1, '1 new row created');
			assert.deepStrictEqual(update.Housing.create[0].OccupancyType, {
				connect: { id: OCCUPANCY_TYPE_ID.STARTER_HOMES }
			});
		});

		it('creates a row for a new housing entry whose id came from dynamic-forms, not the database', () => {
			const answers = {
				manageProposedHousing: [
					{ id: 'row-1', occupancyTypeId: OCCUPANCY_TYPE_ID.MARKET_HOUSING, unitTypeId: UNIT_TYPE_ID.HOUSES },
					{
						id: 'unsaved-uuid',
						occupancyTypeId: OCCUPANCY_TYPE_ID.STARTER_HOMES,
						unitTypeId: UNIT_TYPE_ID.FLATS_MAISONETTES
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ manageProposedHousing: ['row-1'] })
			).generateUpdateInput();
			const { update } = (sharedDetailsUpdate(result).S62aResidential as any).upsert;

			assert.strictEqual(update.Housing.update.length, 1);
			assert.strictEqual(update.Housing.update[0].where.id, 'row-1');
			assert.strictEqual(update.Housing.create.length, 1);
			assert.deepStrictEqual(update.Housing.create[0].OccupancyType, {
				connect: { id: OCCUPANCY_TYPE_ID.STARTER_HOMES }
			});
			assert.deepStrictEqual(update.Housing.deleteMany, {
				housingTypeId: { in: [HOUSING_TYPE_ID.PROPOSED] },
				id: { notIn: ['row-1'] }
			});
		});
	});

	describe('Vehicle Parking Tab', () => {
		it('does not touch vehicle parking rows when absent from payload', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).VehicleParking, undefined);
		});

		it('clears every vehicle parking row when the list is empty or null', () => {
			const resultEmpty = new S62aCaseUpdateMapper({ vehicleParking: [] }).generateUpdateInput();
			const resultNull = new S62aCaseUpdateMapper({
				vehicleParking: null
			} as unknown as UpdateCaseAnswers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(resultEmpty).VehicleParking, { deleteMany: {} });
			assert.deepStrictEqual(sharedDetailsUpdate(resultNull).VehicleParking, { deleteMany: {} });
		});

		it('updates existing vehicle parking rows and scopes deleteMany', () => {
			const answers = {
				vehicleParking: [
					{
						id: 'row-1',
						vehicleType: 'CARS',
						existingSpaces: '10',
						proposedSpaces: '20',
						otherVehicleType: ''
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ vehicleParking: ['row-1'] })
			).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).VehicleParking, {
				deleteMany: {
					id: { notIn: ['row-1'] }
				},
				update: [
					{
						where: { id: 'row-1' },
						data: {
							vehicleType: 'CARS',
							otherVehicleType: null,
							existingSpaces: 10,
							proposedSpaces: 20
						}
					}
				]
			});
		});

		it('creates new vehicle parking rows when row id is missing', () => {
			const answers = {
				vehicleParking: [
					{
						vehicleType: 'CYCLES',
						existingSpaces: '5',
						proposedSpaces: '15'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).VehicleParking, {
				deleteMany: {},
				create: [
					{
						VehicleType: { connect: { id: 'CYCLES' } },
						otherVehicleType: undefined,
						existingSpaces: 5,
						proposedSpaces: 15
					}
				]
			});
		});

		it('handles simultaneous creation and update of vehicle parking entries', () => {
			const answers = {
				vehicleParking: [
					{ id: 'row-1', vehicleType: 'CARS', existingSpaces: '10', proposedSpaces: '10' },
					{ vehicleType: 'LIGHT_GOODS', existingSpaces: '0', proposedSpaces: '2' }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ vehicleParking: ['row-1'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).VehicleParking?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).VehicleParking?.create?.length, 1);
			assert.deepStrictEqual(sharedDetailsUpdate(result).VehicleParking?.deleteMany, {
				id: { notIn: ['row-1'] }
			});
		});

		it('prefers nested vehicleType_otherVehicleType and trims whitespace', () => {
			const answers = {
				vehicleParking: [
					{
						vehicleType: 'OTHER',
						vehicleType_otherVehicleType: '  Electric Scooters  ',
						otherVehicleType: 'Fallback Scooters',
						existingSpaces: '0',
						proposedSpaces: '5'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(
				sharedDetailsUpdate(result).VehicleParking?.create?.[0]?.otherVehicleType,
				'Electric Scooters'
			);
		});

		it('skips items with neither vehicleType nor otherVehicleType', () => {
			const answers = {
				vehicleParking: [{ id: 'row-1', vehicleType: 'CARS' }, { id: 'row-2', existingSpaces: '5' }, null]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ vehicleParking: ['row-1', 'row-2'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).VehicleParking?.update?.length, 1);
			assert.deepStrictEqual(sharedDetailsUpdate(result).VehicleParking?.deleteMany, {
				id: { notIn: ['row-1'] }
			});
		});

		it('creates a row for a new entry whose id came from dynamic-forms, not the database', () => {
			const answers = {
				vehicleParking: [
					{ id: 'row-1', vehicleType: 'CARS', existingSpaces: '10', proposedSpaces: '10' },
					{ id: 'unsaved-uuid', vehicleType: 'CYCLES', existingSpaces: '0', proposedSpaces: '4' }
				]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(
				answers,
				persistedCase({ vehicleParking: ['row-1'] })
			).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).VehicleParking?.update?.length, 1);
			assert.strictEqual(sharedDetailsUpdate(result).VehicleParking?.update?.[0].where.id, 'row-1');
			assert.strictEqual(sharedDetailsUpdate(result).VehicleParking?.create?.length, 1);
			assert.deepStrictEqual(sharedDetailsUpdate(result).VehicleParking?.create?.[0].VehicleType, {
				connect: { id: 'CYCLES' }
			});
			assert.deepStrictEqual(sharedDetailsUpdate(result).VehicleParking?.deleteMany, {
				id: { notIn: ['row-1'] }
			});
		});
	});

	describe('Non-residential Tab', () => {
		/** The area rows created for the first entry. */
		const areasFor = (answers: UpdateCaseAnswers) => {
			const [created] = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(answers).generateUpdateInput()).S62aNonResidential as any
			).upsert.create.Floorspace.create;
			return created.Areas?.create ?? [];
		};

		/** An area figure as a plain number, since the columns are Decimal(12, 2). */
		const figure = (value: { toNumber(): number } | null | undefined) => (value == null ? value : value.toNumber());

		/** The set ids of the area rows created for the first entry. */
		const areaSetIds = (answers: UpdateCaseAnswers): string[] =>
			areasFor(answers).map((area: any) => area.FloorspaceSet.connect.id);

		/** The update branch of the upsert, for a case holding the given saved rows. */
		const updateFor = (answers: UpdateCaseAnswers, savedIds: string[] = []) =>
			(
				sharedDetailsUpdate(
					new S62aCaseUpdateMapper(
						answers,
						persistedCase({ manageNonResidentialFloorspace: savedIds })
					).generateUpdateInput()
				).S62aNonResidential as any
			).upsert.update;

		it('maps the boolean into the S62aNonResidential upsert', () => {
			const answers = { hasNonResidentialFloorspaceChange: true } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.deepStrictEqual(sharedDetailsUpdate(result).S62aNonResidential, {
				upsert: {
					create: { hasNonResidentialFloorspaceChange: true },
					update: { hasNonResidentialFloorspaceChange: true }
				}
			});
		});

		it('maps a false boolean rather than treating it as cleared', () => {
			const answers = { hasNonResidentialFloorspaceChange: false } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(
				(sharedDetailsUpdate(result).S62aNonResidential as any).upsert.create.hasNonResidentialFloorspaceChange,
				false
			);
		});

		it('nullifies the boolean when cleared', () => {
			const answers = { hasNonResidentialFloorspaceChange: null } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(
				(sharedDetailsUpdate(result).S62aNonResidential as any).upsert.create.hasNonResidentialFloorspaceChange,
				null
			);
		});

		it('does not generate an S62aNonResidential update when no non-residential answers are provided', () => {
			const result = new S62aCaseUpdateMapper({ likelyIssues: 'Traffic' }).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).S62aNonResidential, undefined);
		});

		it('does not touch the residential upsert', () => {
			const answers = { hasNonResidentialFloorspaceChange: true } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(sharedDetailsUpdate(result).S62aResidential, undefined);
		});

		it('connects the use class lookup', () => {
			const answers = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();
			const [created] = (sharedDetailsUpdate(result).S62aNonResidential as any).upsert.create.Floorspace.create;

			assert.deepStrictEqual(created.UseClass, { connect: { id: USE_CLASS_ID.B2 } });
		});

		it('connects the subtype only when one was answered', () => {
			const withSubtype = {
				manageNonResidentialFloorspace: [
					{ id: 'row-1', useClassId: USE_CLASS_ID.E, useClassSubtypeId: USE_CLASS_SUBTYPE_ID.E_OFFICE }
				]
			} as unknown as UpdateCaseAnswers;
			const withoutSubtype = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }]
			} as unknown as UpdateCaseAnswers;

			const [withRow] = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(withSubtype).generateUpdateInput()).S62aNonResidential as any
			).upsert.create.Floorspace.create;
			const [withoutRow] = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(withoutSubtype).generateUpdateInput()).S62aNonResidential as any
			).upsert.create.Floorspace.create;

			assert.deepStrictEqual(withRow.UseClassSubtype, { connect: { id: USE_CLASS_SUBTYPE_ID.E_OFFICE } });
			assert.strictEqual(withoutRow.UseClassSubtype, undefined);
		});

		it('keeps the free text only on an Other entry', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{ id: 'row-1', useClassId: USE_CLASS_ID.OTHER, otherTypeOfUse: 'Petrol station' },
					{ id: 'row-2', useClassId: USE_CLASS_ID.B2, otherTypeOfUse: 'Left over from a previous answer' }
				]
			} as unknown as UpdateCaseAnswers;

			const [other, b2] = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(answers).generateUpdateInput()).S62aNonResidential as any
			).upsert.create.Floorspace.create;

			assert.strictEqual(other.otherTypeOfUse, 'Petrol station');
			assert.strictEqual(b2.otherTypeOfUse, null, 'a stale free text must not survive a use class change');
		});

		it('maps the rooms gate from its YesNo answer', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{ id: 'row-1', useClassId: USE_CLASS_ID.C1, hasRoomsChange: BOOLEAN_OPTIONS.YES },
					{ id: 'row-2', useClassId: USE_CLASS_ID.C2, hasRoomsChange: BOOLEAN_OPTIONS.NO },
					{ id: 'row-3', useClassId: USE_CLASS_ID.C2A }
				]
			} as unknown as UpdateCaseAnswers;

			const [yes, no, unanswered] = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(answers).generateUpdateInput()).S62aNonResidential as any
			).upsert.create.Floorspace.create;

			assert.strictEqual(yes.hasRoomsChange, true);
			assert.strictEqual(no.hasRoomsChange, false);
			assert.strictEqual(unanswered.hasRoomsChange, null);
		});

		it('maps the rooms figures, which arrive as strings from the multi-field input', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.C1,
						roomsLost: '4',
						roomsProposed: '0',
						netAdditionalRooms: ''
					}
				]
			} as unknown as UpdateCaseAnswers;

			const [created] = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(answers).generateUpdateInput()).S62aNonResidential as any
			).upsert.create.Floorspace.create;

			assert.strictEqual(created.roomsLost, 4);
			assert.strictEqual(created.roomsProposed, 0, 'zero rooms recorded');
			assert.strictEqual(created.netAdditionalRooms, null, 'never answered');
		});

		it('creates one area row for a standard entry', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '100',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossLost`]: '20'
					}
				]
			} as unknown as UpdateCaseAnswers;

			assert.deepStrictEqual(areaSetIds(answers), [FLOORSPACE_SET_ID.STANDARD]);
		});

		it('maps the four figures onto the area row', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '100',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossLost`]: '0',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossProposed`]: '250',
						[`${FLOORSPACE_SET_ID.STANDARD}_netAdditionalGross`]: ''
					}
				]
			} as unknown as UpdateCaseAnswers;

			const [area] = areasFor(answers);

			assert.strictEqual(figure(area.existingGross), 100);
			assert.strictEqual(figure(area.grossLost), 0, 'zero square metres recorded');
			assert.strictEqual(figure(area.grossProposed), 250);
			assert.strictEqual(area.netAdditionalGross, null, 'never answered');
		});

		it('keeps the sign on negative figures, which migrated cases carry', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '-40',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossLost`]: '-5',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossProposed`]: '10',
						[`${FLOORSPACE_SET_ID.STANDARD}_netAdditionalGross`]: '-35'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const [area] = areasFor(answers);

			assert.strictEqual(figure(area.existingGross), -40);
			assert.strictEqual(figure(area.grossLost), -5);
			assert.strictEqual(figure(area.grossProposed), 10);
			assert.strictEqual(figure(area.netAdditionalGross), -35);
		});

		it('keeps decimal figures exactly, rather than truncating them to whole metres', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '12.5',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossLost`]: '-0.75',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossProposed`]: '0.1',
						[`${FLOORSPACE_SET_ID.STANDARD}_netAdditionalGross`]: '9999999999.99'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const [area] = areasFor(answers);

			assert.ok(area.existingGross instanceof Prisma.Decimal, 'written as a Decimal');
			assert.strictEqual(area.existingGross.toString(), '12.5');
			assert.strictEqual(area.grossLost.toString(), '-0.75');
			assert.strictEqual(area.grossProposed.toString(), '0.1');
			assert.strictEqual(area.netAdditionalGross.toString(), '9999999999.99');
		});

		it('creates an area row when the only figure is a fraction of a metre', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{ id: 'row-1', useClassId: USE_CLASS_ID.B2, [`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '0.5' }
				]
			} as unknown as UpdateCaseAnswers;

			assert.deepStrictEqual(areaSetIds(answers), [FLOORSPACE_SET_ID.STANDARD]);
		});

		it('creates an area row when the only figure is negative', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_netAdditionalGross`]: '-12'
					}
				]
			} as unknown as UpdateCaseAnswers;

			assert.deepStrictEqual(areaSetIds(answers), [FLOORSPACE_SET_ID.STANDARD]);
		});

		it('creates both retail area rows and no standard row', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.E,
						useClassSubtypeId: USE_CLASS_SUBTYPE_ID.E_RETAIL,
						[`${FLOORSPACE_SET_ID.SHOP}_existingGross`]: '300',
						[`${FLOORSPACE_SET_ID.NET_TRADEABLE}_existingGross`]: '200'
					}
				]
			} as unknown as UpdateCaseAnswers;

			assert.deepStrictEqual(areaSetIds(answers), [FLOORSPACE_SET_ID.SHOP, FLOORSPACE_SET_ID.NET_TRADEABLE]);
		});

		it('creates no area rows when every figure is blank', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '',
						[`${FLOORSPACE_SET_ID.STANDARD}_grossLost`]: ''
					}
				]
			} as unknown as UpdateCaseAnswers;

			const [created] = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(answers).generateUpdateInput()).S62aNonResidential as any
			).upsert.create.Floorspace.create;

			assert.strictEqual(created.Areas, undefined, 'an entry with no figures carries no area rows');
		});

		it('creates an area row for a set with a single zero, since zero is an answer', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '0'
					}
				]
			} as unknown as UpdateCaseAnswers;

			assert.deepStrictEqual(areaSetIds(answers), [FLOORSPACE_SET_ID.STANDARD]);
		});

		it('drops a part-built entry with no use class, as the relation is required', () => {
			const answers = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }, { id: 'row-2' }]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual(
				(sharedDetailsUpdate(result).S62aNonResidential as any).upsert.create.Floorspace.create.length,
				1
			);
		});

		it('updates a persisted entry rather than recreating it', () => {
			const answers = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }]
			} as unknown as UpdateCaseAnswers;

			const update = updateFor(answers, ['row-1']);

			assert.strictEqual(update.Floorspace.update.length, 1);
			assert.strictEqual(update.Floorspace.update[0].where.id, 'row-1');
			assert.strictEqual(update.Floorspace.create, undefined);
		});

		it('deletes the entries no longer in the list', () => {
			const answers = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }]
			} as unknown as UpdateCaseAnswers;

			const update = updateFor(answers, ['row-1', 'row-2']);

			assert.deepStrictEqual(update.Floorspace.deleteMany, { id: { notIn: ['row-1'] } });
		});

		it('creates an entry whose id came from dynamic-forms, not the database', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{ id: 'row-1', useClassId: USE_CLASS_ID.B2 },
					{ id: 'unsaved-uuid', useClassId: USE_CLASS_ID.C1 }
				]
			} as unknown as UpdateCaseAnswers;

			const update = updateFor(answers, ['row-1']);

			assert.strictEqual(update.Floorspace.update.length, 1);
			assert.strictEqual(update.Floorspace.update[0].where.id, 'row-1');
			assert.strictEqual(update.Floorspace.create.length, 1);
			assert.deepStrictEqual(update.Floorspace.create[0].UseClass, { connect: { id: USE_CLASS_ID.C1 } });
			assert.deepStrictEqual(update.Floorspace.deleteMany, { id: { notIn: ['row-1'] } });
		});

		it('upserts the area rows of an updated entry, matching on the set rather than replacing them', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '250'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const { data } = updateFor(answers, ['row-1']).Floorspace.update[0];

			assert.strictEqual(data.Areas.upsert.length, 1);
			assert.strictEqual(figure(data.Areas.upsert[0].update.existingGross), 250);
			assert.strictEqual(figure(data.Areas.upsert[0].create.existingGross), 250);
		});

		it('targets an area row by its entry and set, which is the compound unique', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '250'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const { data } = updateFor(answers, ['row-1']).Floorspace.update[0];

			assert.deepStrictEqual(data.Areas.upsert[0].where, {
				s62aFloorspaceEntryId_floorspaceSetId: {
					s62aFloorspaceEntryId: 'row-1',
					floorspaceSetId: FLOORSPACE_SET_ID.STANDARD
				}
			});
		});

		it('deletes the sets an entry no longer has, so a retail entry changed to standard loses its shop rows', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{
						id: 'row-1',
						useClassId: USE_CLASS_ID.B2,
						[`${FLOORSPACE_SET_ID.STANDARD}_existingGross`]: '250'
					}
				]
			} as unknown as UpdateCaseAnswers;

			const { data } = updateFor(answers, ['row-1']).Floorspace.update[0];

			assert.deepStrictEqual(data.Areas.deleteMany, {
				floorspaceSetId: { notIn: [FLOORSPACE_SET_ID.STANDARD] }
			});
		});

		it('clears every area row of an entry whose figures were all removed', () => {
			const answers = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }]
			} as unknown as UpdateCaseAnswers;

			const { data } = updateFor(answers, ['row-1']).Floorspace.update[0];

			// No sets survive, so nothing is excluded from the delete
			assert.deepStrictEqual(data.Areas, { deleteMany: { floorspaceSetId: { notIn: [] } } });
		});

		it('disconnects the subtype when an entry changes to a use class that has none', () => {
			const answers = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }]
			} as unknown as UpdateCaseAnswers;

			const { data } = updateFor(answers, ['row-1']).Floorspace.update[0];

			// A full replace hid this; with a diff the old subtype would otherwise survive
			assert.deepStrictEqual(data.UseClassSubtype, { disconnect: true });
		});

		it('connects the subtype on an updated entry that has one', () => {
			const answers = {
				manageNonResidentialFloorspace: [
					{ id: 'row-1', useClassId: USE_CLASS_ID.E, useClassSubtypeId: USE_CLASS_SUBTYPE_ID.E_OFFICE }
				]
			} as unknown as UpdateCaseAnswers;

			const { data } = updateFor(answers, ['row-1']).Floorspace.update[0];

			assert.deepStrictEqual(data.UseClassSubtype, { connect: { id: USE_CLASS_SUBTYPE_ID.E_OFFICE } });
		});

		it('does not delete anything on create, as there is nothing to replace', () => {
			const answers = { manageNonResidentialFloorspace: [] } as unknown as UpdateCaseAnswers;
			const { create } = (
				sharedDetailsUpdate(new S62aCaseUpdateMapper(answers).generateUpdateInput()).S62aNonResidential as any
			).upsert;

			assert.deepStrictEqual(create.Floorspace, { create: [] });
			assert.strictEqual(create.Floorspace.deleteMany, undefined);
		});

		it('clears every floorspace row when the list is empty', () => {
			const answers = { manageNonResidentialFloorspace: [] } as unknown as UpdateCaseAnswers;

			// Not hasAnswer(), which is false for [] — removing the last entry must persist
			assert.deepStrictEqual(updateFor(answers, ['row-1']).Floorspace, { deleteMany: {} });
		});

		it('does not touch the floorspace rows when the list is absent from the payload', () => {
			const answers = { hasNonResidentialFloorspaceChange: true } as unknown as UpdateCaseAnswers;
			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.strictEqual((sharedDetailsUpdate(result).S62aNonResidential as any).upsert.create.Floorspace, undefined);
			assert.strictEqual((sharedDetailsUpdate(result).S62aNonResidential as any).upsert.update.Floorspace, undefined);
		});

		it('maps floorspace entries even when the boolean is not in the payload', () => {
			const answers = {
				manageNonResidentialFloorspace: [{ id: 'row-1', useClassId: USE_CLASS_ID.B2 }]
			} as unknown as UpdateCaseAnswers;

			const result = new S62aCaseUpdateMapper(answers).generateUpdateInput();

			assert.ok(sharedDetailsUpdate(result).S62aNonResidential, 'the upsert must still be generated');
		});
	});
	describe('pre-application link', () => {
		const inputFor = (answers: UpdateCaseAnswers) => new S62aCaseUpdateMapper(answers).generateUpdateInput();

		it('connects the chosen pre-application case', () => {
			assert.deepStrictEqual(sharedDetailsUpdate(inputFor({ preApplicationCaseId: 'pre-1' })).PreApplicationCase, {
				connect: { id: 'pre-1' }
			});
		});

		it('disconnects the case on Remove and save', () => {
			assert.deepStrictEqual(sharedDetailsUpdate(inputFor({ preApplicationCaseId: null })).PreApplicationCase, {
				disconnect: true
			});
		});

		it('leaves the link alone when the reference was not submitted', () => {
			assert.strictEqual(sharedDetailsUpdate(inputFor({ likelyIssues: 'unrelated' })).PreApplicationCase, undefined);
		});

		describe('when the advice changes', () => {
			it('unlinks the case when the advice is no longer PINS', () => {
				const input = inputFor({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL });

				assert.deepStrictEqual(sharedDetailsUpdate(input).PreApplicationCase, { disconnect: true });
			});

			it('clears the council reference when the advice is no longer council', () => {
				const input = inputFor({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.PINS });

				assert.strictEqual(sharedDetailsUpdate(input).preApplicationReference, null);
			});

			it('clears both when no advice was requested', () => {
				const input = inputFor({ preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.NO });

				assert.deepStrictEqual(sharedDetailsUpdate(input).PreApplicationCase, { disconnect: true });
				assert.strictEqual(sharedDetailsUpdate(input).preApplicationReference, null);
			});

			it('keeps the council reference when the advice is council', () => {
				const input = inputFor({
					preApplicationAdviceId: PRE_APPLICATION_ADVICE_ID.COUNCIL,
					preApplicationReference: 'COUNCIL-REF-1'
				});

				assert.strictEqual(sharedDetailsUpdate(input).preApplicationReference, 'COUNCIL-REF-1');
			});
		});
	});
});

describe('S62aCaseUpdateMapper statutory consultee and councillor contacts', () => {
	for (const [roleId, displayName] of [
		['statutory-consultee', 'Statutory consultee'],
		['councillor', 'Councillor']
	]) {
		it(`saves a ${roleId} additional contact with the "${displayName}" role`, () => {
			const result = new S62aCaseUpdateMapper({
				manageAdditionalContacts: [{ firstName: 'Sam', emailAddress: 'sam@example.com', additionalContactType: roleId }]
			} as UpdateCaseAnswers).generateUpdateInput();

			const createOps = sharedDetailsUpdate(result).S62aToApplicants
				?.create as Prisma.S62aToApplicantCreateWithoutS62AInput[];
			assert.deepStrictEqual(createOps[0].Role?.connectOrCreate, {
				where: { id: roleId },
				create: { id: roleId, displayName }
			});
		});
	}
});

describe('calculateTargetDecisionDate', () => {
	const applicationValidDate = new Date('2026-01-07T00:00:00Z');

	it('adds the non-major buffer for a non-major application with no EIA', () => {
		assert.deepStrictEqual(
			calculateTargetDecisionDate({
				applicationValidDate,
				classificationId: MAJOR_OR_NON_MAJOR_ID.NON_MAJOR,
				eiaScreening: false
			}),
			new Date('2026-03-04T00:00:00Z')
		);
	});

	it('adds the EIA buffer when the EIA screening outcome is yes', () => {
		assert.deepStrictEqual(
			calculateTargetDecisionDate({
				applicationValidDate,
				classificationId: MAJOR_OR_NON_MAJOR_ID.NON_MAJOR,
				eiaScreening: BOOLEAN_OPTIONS.YES,
				eiaScreeningOutcome: BOOLEAN_OPTIONS.YES
			}),
			// Wed 29 April 2026 UK midnight, in BST
			new Date('2026-04-28T23:00:00Z')
		);
	});

	it('returns null when there is not enough to calculate it', () => {
		const complete = {
			applicationValidDate,
			classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR,
			eiaScreening: false
		};

		assert.strictEqual(calculateTargetDecisionDate({ ...complete, applicationValidDate: null }), null);
		assert.strictEqual(calculateTargetDecisionDate({ ...complete, classificationId: undefined }), null);
		assert.strictEqual(calculateTargetDecisionDate({ ...complete, eiaScreening: null }), null);
		assert.strictEqual(calculateTargetDecisionDate({ ...complete, eiaScreening: true }), null);
	});
});

describe('isSharedDetailsAnswer', () => {
	it('is true for answers saved on the shared details', () => {
		const answers = {
			developmentDescription: 'A description',
			classificationId: MAJOR_OR_NON_MAJOR_ID.MAJOR,
			pressNoticeReference: 'PN/1',
			decisionDate: new Date('2026-10-01T00:00:00Z'),
			vehicleParking: [{ id: 'new-1', vehicleType: 'Cars', existingSpaces: 1, proposedSpaces: 2 }]
		} as unknown as UpdateCaseAnswers;

		for (const field of Object.keys(answers)) {
			assert.strictEqual(isSharedDetailsAnswer(field, answers), true, field);
		}
	});

	it("is false for the case's own answers", () => {
		const answers = {
			lpaReference: 'LPA/1',
			applicationValidDate: new Date('2026-01-07T00:00:00Z'),
			targetPublishDate: new Date('2026-01-14T00:00:00Z'),
			targetDecisionDate: new Date('2026-03-04T00:00:00Z'),
			pressNoticeCost: 100,
			hasApplicationFee: BOOLEAN_OPTIONS.NO,
			stageId: 'stage-1'
		} as unknown as UpdateCaseAnswers;

		for (const field of Object.keys(answers)) {
			assert.strictEqual(isSharedDetailsAnswer(field, answers), false, field);
		}
	});

	it('is true for a shared answer that was cleared', () => {
		assert.strictEqual(isSharedDetailsAnswer('pressNoticeReference', { pressNoticeReference: null }), true);
	});
});
