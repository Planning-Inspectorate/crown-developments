import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
	LINKED_FIELD,
	S62A_LINKED_CASE_FIELDS,
	S62A_LINKED_DATES_FIELDS,
	getConnectedCase,
	isConnectedLbcCase,
	mergeSharedFieldsFromParent,
	pickOwnFieldsForConnectedCase,
	splitUpdateForConnectedCase
} from './linked-case-fields.ts';

describe('s62a linked case', () => {
	describe('S62A_LINKED_CASE_FIELDS', () => {
		const fields = S62A_LINKED_CASE_FIELDS as Record<string, string>;

		it('should give a foreign key and its relation the same rule', () => {
			const pairs = [
				['typeId', 'Type'],
				['subTypeId', 'SubType'],
				['linkedParentId', 'ParentCase'],
				['classificationId', 'Classification'],
				['applicationPhaseId', 'ApplicationPhase'],
				['s62aStatusId', 'S62aStatus'],
				['specialismId', 'Specialism'],
				['stageId', 'Stage'],
				['categoryId', 'Category'],
				['procedureId', 'Procedure'],
				['applicantTypeId', 'ApplicantType'],
				['lpaId', 'Lpa'],
				['lpaContactId', 'LpaContact'],
				['secondaryLpaId', 'SecondaryLpa'],
				['secondaryLpaContactId', 'SecondaryLpaContact'],
				['inspectorBandId', 'InspectorBand'],
				['siteAddressId', 'SiteAddress'],
				['siteAreaOriginalUnitId', 'SiteAreaOriginalUnit'],
				['assessorInspectorId', 'AssessorInspector'],
				['caseOfficerId', 'CaseOfficer'],
				['planningOfficerId', 'PlanningOfficer'],
				['readerId', 'Reader'],
				['preApplicationAdviceId', 'PreApplicationAdvice'],
				['preApplicationCaseId', 'PreApplicationCase'],
				['outcomeTypeId', 'OutcomeType'],
				['decisionOutcomeId', 'DecisionOutcome']
			];
			for (const [foreignKey, relation] of pairs) {
				assert.ok(fields[foreignKey], `${foreignKey} has no rule`);
				assert.strictEqual(fields[foreignKey], fields[relation], `${foreignKey} and ${relation} differ`);
			}
		});

		it('should share the fields the spreadsheet marks as linked', () => {
			for (const field of [
				'description',
				'likelyIssues',
				'Lpa',
				'SiteAddress',
				'S62aToApplicants',
				'Inspectors',
				'S62aEvent',
				'S62aResidential',
				'S62aNonResidential',
				'VehicleParking',
				'WasteTypes'
			]) {
				assert.strictEqual(fields[field], LINKED_FIELD.SHARED, field);
			}
		});

		it('should keep the fields the spreadsheet marks as not linked on each case', () => {
			for (const field of [
				'reference',
				'subTypeId',
				'S62aStatus',
				'Stage',
				'lpaReference',
				'expectedSubmissionDate',
				'AssessorInspector',
				'DecisionOutcome',
				'S62aFees',
				'S62aRepresentations',
				'Notes',
				'Audit'
			]) {
				assert.strictEqual(fields[field], LINKED_FIELD.OWN, field);
			}
		});

		it('should split dates column by column', () => {
			assert.strictEqual(fields.S62aDates, LINKED_FIELD.SPLIT);
			assert.strictEqual(S62A_LINKED_DATES_FIELDS.applicationReceivedDate, LINKED_FIELD.SHARED);
			assert.strictEqual(S62A_LINKED_DATES_FIELDS.applicationValidDate, LINKED_FIELD.OWN);
			assert.strictEqual(S62A_LINKED_DATES_FIELDS.publishDate, LINKED_FIELD.OWN);
		});
	});

	describe('isConnectedLbcCase', () => {
		it('should return true when the case has a parent', () => {
			assert.strictEqual(isConnectedLbcCase({ linkedParentId: 'parent-id' }), true);
		});
		it('should return false for a planning permission case with an LBC case', () => {
			assert.strictEqual(isConnectedLbcCase({ ChildCases: [{ id: 'child-id', reference: 'S62A/1/LBC' }] }), false);
		});
		it('should return false when there is no parent', () => {
			assert.strictEqual(isConnectedLbcCase({ linkedParentId: null }), false);
			assert.strictEqual(isConnectedLbcCase({ linkedParentId: ' ' }), false);
			assert.strictEqual(isConnectedLbcCase(null), false);
			assert.strictEqual(isConnectedLbcCase(undefined), false);
		});
	});

	describe('getConnectedCase', () => {
		it('should return the parent for an LBC case', () => {
			assert.deepStrictEqual(
				getConnectedCase({ linkedParentId: 'parent-id', ParentCase: { id: 'parent-id', reference: 'S62A/1' } }),
				{ id: 'parent-id', reference: 'S62A/1' }
			);
		});
		it('should return the LBC case for a planning permission case', () => {
			assert.deepStrictEqual(
				getConnectedCase({ ParentCase: null, ChildCases: [{ id: 'child-id', reference: 'S62A/1/LBC' }] }),
				{ id: 'child-id', reference: 'S62A/1/LBC' }
			);
		});
		it('should return undefined when the case is not connected', () => {
			assert.strictEqual(getConnectedCase({ ParentCase: null, ChildCases: [] }), undefined);
			assert.strictEqual(getConnectedCase(undefined), undefined);
		});
	});

	describe('mergeSharedFieldsFromParent', () => {
		const parentCase = {
			id: 'parent-id',
			reference: 'S62A/2026/0000001',
			description: 'Shared description',
			lpaId: 'lpa-1',
			Lpa: { id: 'lpa-1', name: 'Shared LPA' },
			subTypeId: 'planning-permission',
			lpaReference: 'LPA/PP',
			linkedParentId: null,
			S62aEvent: { hearingDate: new Date('2026-05-01') },
			S62aFees: { hasApplicationFee: true },
			S62aDates: {
				id: 'parent-dates',
				s62aCaseId: 'parent-id',
				applicationReceivedDate: new Date('2026-01-01'),
				applicationValidDate: new Date('2026-01-10')
			},
			_count: { Documents: 5 }
		};
		const lbcCase = {
			id: 'lbc-id',
			reference: 'S62A/2026/0000001/LBC',
			description: null,
			lpaId: null,
			Lpa: null,
			subTypeId: 'listed-building-consent',
			lpaReference: 'LPA/LBC',
			linkedParentId: 'parent-id',
			S62aEvent: null,
			S62aFees: { hasApplicationFee: false },
			S62aDates: {
				id: 'lbc-dates',
				s62aCaseId: 'lbc-id',
				applicationReceivedDate: null,
				applicationValidDate: new Date('2026-02-10')
			},
			_count: { Documents: 1 }
		};

		it('should read shared fields from the parent', () => {
			const merged = mergeSharedFieldsFromParent<Record<string, unknown>>(lbcCase, parentCase);
			assert.strictEqual(merged.description, 'Shared description');
			assert.strictEqual(merged.lpaId, 'lpa-1');
			assert.deepStrictEqual(merged.Lpa, { id: 'lpa-1', name: 'Shared LPA' });
			assert.deepStrictEqual(merged.S62aEvent, { hearingDate: new Date('2026-05-01') });
		});

		it("should keep the LBC case's own fields", () => {
			const merged = mergeSharedFieldsFromParent<Record<string, unknown>>(lbcCase, parentCase);
			assert.strictEqual(merged.id, 'lbc-id');
			assert.strictEqual(merged.reference, 'S62A/2026/0000001/LBC');
			assert.strictEqual(merged.subTypeId, 'listed-building-consent');
			assert.strictEqual(merged.lpaReference, 'LPA/LBC');
			assert.strictEqual(merged.linkedParentId, 'parent-id');
			assert.deepStrictEqual(merged.S62aFees, { hasApplicationFee: false });
			assert.deepStrictEqual(merged._count, { Documents: 1 });
		});

		it('should merge dates column by column', () => {
			const merged = mergeSharedFieldsFromParent<Record<string, unknown>>(lbcCase, parentCase);
			assert.deepStrictEqual(merged.S62aDates, {
				id: 'lbc-dates',
				s62aCaseId: 'lbc-id',
				applicationReceivedDate: new Date('2026-01-01'),
				applicationValidDate: new Date('2026-02-10')
			});
		});

		it('should use the shared dates when the LBC case has no dates of its own', () => {
			const merged = mergeSharedFieldsFromParent<Record<string, unknown>>({ ...lbcCase, S62aDates: null }, parentCase);
			const dates = merged.S62aDates as Record<string, unknown>;
			assert.deepStrictEqual(dates.applicationReceivedDate, new Date('2026-01-01'));
			assert.strictEqual(dates.applicationValidDate, null);
		});

		it('should clear shared dates when the parent has no dates', () => {
			const merged = mergeSharedFieldsFromParent<Record<string, unknown>>(
				{ ...lbcCase, S62aDates: { ...lbcCase.S62aDates, applicationReceivedDate: new Date('2025-01-01') } },
				{ ...parentCase, S62aDates: null }
			);
			const dates = merged.S62aDates as Record<string, unknown>;
			assert.strictEqual(dates.applicationReceivedDate, null);
			assert.deepStrictEqual(dates.applicationValidDate, new Date('2026-02-10'));
		});

		it('should leave dates empty when neither case has any', () => {
			const merged = mergeSharedFieldsFromParent<Record<string, unknown>>(
				{ ...lbcCase, S62aDates: null },
				{ ...parentCase, S62aDates: null }
			);
			assert.strictEqual(merged.S62aDates, null);
		});

		it('should only merge fields that were loaded', () => {
			const merged = mergeSharedFieldsFromParent<Record<string, unknown>>(
				{ id: 'lbc-id', linkedParentId: 'parent-id' },
				parentCase
			);
			assert.deepStrictEqual(merged, { id: 'lbc-id', linkedParentId: 'parent-id' });
		});
	});

	describe('splitUpdateForConnectedCase', () => {
		it('should send shared fields to the parent and own fields to the LBC case', () => {
			const { own, shared } = splitUpdateForConnectedCase({
				description: 'New description',
				Lpa: { connect: { id: 'lpa-2' } },
				lpaReference: 'LPA/LBC/2',
				S62aStatus: { connect: { id: 'validated' } }
			});
			assert.deepStrictEqual(shared, { description: 'New description', Lpa: { connect: { id: 'lpa-2' } } });
			assert.deepStrictEqual(own, { lpaReference: 'LPA/LBC/2', S62aStatus: { connect: { id: 'validated' } } });
		});

		it('should split a dates upsert between the two cases', () => {
			const { own, shared } = splitUpdateForConnectedCase({
				S62aDates: {
					upsert: {
						create: { applicationValidDate: new Date('2026-02-10'), targetPublishDate: new Date('2026-02-17') },
						update: { applicationValidDate: new Date('2026-02-10'), targetPublishDate: new Date('2026-02-17') }
					}
				}
			});
			assert.deepStrictEqual(own, {
				S62aDates: {
					upsert: {
						create: { applicationValidDate: new Date('2026-02-10') },
						update: { applicationValidDate: new Date('2026-02-10') }
					}
				}
			});
			assert.deepStrictEqual(shared, {
				S62aDates: {
					upsert: {
						create: { targetPublishDate: new Date('2026-02-17') },
						update: { targetPublishDate: new Date('2026-02-17') }
					}
				}
			});
		});

		it('should not add a dates update to a case with no dates changes', () => {
			const { own, shared } = splitUpdateForConnectedCase({
				S62aDates: {
					upsert: {
						create: { applicationReceivedDate: new Date('2026-01-01') },
						update: { applicationReceivedDate: new Date('2026-01-01') }
					}
				}
			});
			assert.deepStrictEqual(own, {});
			assert.ok(shared.S62aDates);
		});

		it('should skip undefined values', () => {
			const { own, shared } = splitUpdateForConnectedCase({ description: undefined, lpaReference: 'LPA/1' });
			assert.deepStrictEqual(shared, {});
			assert.deepStrictEqual(own, { lpaReference: 'LPA/1' });
		});

		it('should return nothing to write for an empty update', () => {
			assert.deepStrictEqual(splitUpdateForConnectedCase({}), { own: {}, shared: {} });
		});

		it('should throw for a field with no rule', () => {
			assert.throws(
				() => splitUpdateForConnectedCase({ notAField: 'value' } as never),
				/No connected application rule for S62aCase field 'notAField'/
			);
		});

		it('should throw for a dates field with no rule', () => {
			assert.throws(
				() =>
					splitUpdateForConnectedCase({
						S62aDates: { upsert: { create: { notADate: new Date() }, update: {} } }
					} as never),
				/No connected application rule for S62aDates field 'notADate'/
			);
		});

		it('should throw for a dates update that is not an upsert', () => {
			assert.throws(
				() => splitUpdateForConnectedCase({ S62aDates: { delete: true } }),
				/Unsupported S62aDates update for a connected application: delete/
			);
		});
	});

	describe('pickOwnFieldsForConnectedCase', () => {
		it('should keep only the fields the LBC case stores itself', () => {
			const own = pickOwnFieldsForConnectedCase({
				reference: 'S62A/2026/0000001/LBC',
				description: 'Shared description',
				hasAgent: true,
				Type: { connect: { id: 'planning-permission-and-listed-building-consent' } },
				Lpa: { connect: { id: 'lpa-1' } },
				ApplicationPhase: { connect: { id: 'application' } },
				S62aStatus: { connect: { id: 'new' } },
				expectedSubmissionDate: new Date('2026-03-01'),
				SiteAddress: { create: { line1: '1 Street' } },
				S62aToApplicants: { create: [] }
			});

			assert.deepStrictEqual(own, {
				reference: 'S62A/2026/0000001/LBC',
				Type: { connect: { id: 'planning-permission-and-listed-building-consent' } },
				ApplicationPhase: { connect: { id: 'application' } },
				S62aStatus: { connect: { id: 'new' } },
				expectedSubmissionDate: new Date('2026-03-01')
			});
		});

		it('should keep the own dates and drop the shared ones', () => {
			const own = pickOwnFieldsForConnectedCase({
				reference: 'S62A/2026/0000001/LBC',
				Type: { connect: { id: 'type' } },
				S62aDates: {
					create: {
						notificationReceivedDate: new Date('2026-01-01'),
						applicationReceivedDate: new Date('2026-01-02')
					}
				}
			});

			assert.deepStrictEqual(own.S62aDates, { create: { notificationReceivedDate: new Date('2026-01-01') } });
		});

		it('should leave out dates when none are the LBC case own', () => {
			const own = pickOwnFieldsForConnectedCase({
				reference: 'S62A/2026/0000001/LBC',
				Type: { connect: { id: 'type' } },
				S62aDates: { create: { applicationReceivedDate: new Date('2026-01-02') } }
			});

			assert.strictEqual(own.S62aDates, undefined);
		});

		it('should skip undefined values', () => {
			const own = pickOwnFieldsForConnectedCase({
				reference: 'S62A/2026/0000001/LBC',
				Type: { connect: { id: 'type' } },
				siteEasting: undefined,
				lpaReference: undefined
			});

			assert.deepStrictEqual(own, { reference: 'S62A/2026/0000001/LBC', Type: { connect: { id: 'type' } } });
		});

		it('should throw for a field with no rule', () => {
			assert.throws(
				() => pickOwnFieldsForConnectedCase({ reference: 'R', notAField: 'value' } as never),
				/No connected application rule for S62aCase field 'notAField'/
			);
		});

		it('should throw for a dates create that is not a plain create', () => {
			assert.throws(
				() =>
					pickOwnFieldsForConnectedCase({
						reference: 'R',
						Type: { connect: { id: 'type' } },
						S62aDates: { connect: { id: 'dates-1' } }
					}),
				/Unsupported S62aDates create for a connected application: connect/
			);
		});
	});
});
