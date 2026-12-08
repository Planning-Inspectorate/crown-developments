import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mapRepresentationToOdwSchema } from './written-representations.mapper.ts';
import type { RepresentationOdwPayload } from '@pins/crowndev-lib/odw/representation-include.ts';
import {
	RECEIVED_METHOD,
	RECEIVED_METHOD_ID,
	REPRESENTATION_CATEGORY,
	REPRESENTATION_CATEGORY_ID,
	REPRESENTATION_STATUS,
	REPRESENTATION_STATUS_ID,
	REPRESENTATION_SUBMITTED_FOR,
	REPRESENTATION_SUBMITTED_FOR_ID,
	REPRESENTED_TYPE,
	REPRESENTED_TYPE_ID,
	WITHDRAWAL_REASON_ID,
	WITHDRAWAL_REASON
} from '@pins/crowndev-database/src/seed/data-static.ts';
import { CASE_TYPE } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import { getCachedAjv } from '@pins/crowndev-lib/odw/cached-ajv.ts';

const SCHEMA_ID = 'applications-representation.schema.json';
const BASE_DATE = new Date('2026-11-17T10:00:00.000Z');
const WITHDRAWN_DATE = new Date('2026-11-18T09:30:00.000Z');
const SUPPORTED_REPRESENTED_TYPES = REPRESENTED_TYPE.filter((type) => type.id !== REPRESENTED_TYPE_ID.GROUP);

function buildRepresentation(overrides: Partial<RepresentationOdwPayload> = {}): RepresentationOdwPayload {
	return {
		id: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
		reference: 'AAAAA-BBBBB',
		applicationId: 'BBBBBBBB-1234-1234-1234-BBBBBBBBBBBB',
		statusId: REPRESENTATION_STATUS_ID.ACCEPTED,
		submittedForId: REPRESENTATION_SUBMITTED_FOR_ID.MYSELF,
		submittedByContactId: null,
		submittedByAgent: false,
		submittedByAgentOrgName: null,
		submittedDate: BASE_DATE,
		submittedReceivedMethodId: RECEIVED_METHOD_ID.EMAIL,
		submissionMethodReason: null,
		comment: 'I object to this development',
		commentRedacted: null,
		representedTypeId: REPRESENTED_TYPE_ID.PERSON,
		representedContactId: null,
		categoryId: REPRESENTATION_CATEGORY_ID.CONSULTEES,
		wantsToBeHeard: true,
		containsAttachments: false,
		sharePointFolderCreated: false,
		distressingContentInRepresentation: false,
		withdrawalRequestDate: null,
		withdrawalReasonId: null,
		dateWithdrawn: null,
		preWithdrawalStatusId: null,
		Application: { reference: 'CROWN/2025/0000001' },
		SubmittedByContact: null,
		RepresentedContact: null,
		Attachments: [],
		...overrides
	};
}

function buildContact(
	overrides: Partial<NonNullable<RepresentationOdwPayload['SubmittedByContact']>> = {}
): NonNullable<RepresentationOdwPayload['SubmittedByContact']> {
	return {
		id: 'CCCCCCCC-1234-1234-1234-CCCCCCCCCCCC',
		firstName: 'Alex',
		lastName: 'Smith',
		telephoneNumber: null,
		email: null,
		contactPreferenceId: 'email',
		orgName: 'Example organisation',
		jobTitleOrRole: 'Agent',
		addressId: null,
		Address: null,
		...overrides
	};
}

function buildDocument(
	overrides: Partial<RepresentationOdwPayload['Attachments'][number]> = {}
): RepresentationOdwPayload['Attachments'][number] {
	return {
		id: 'DDDDDDDD-1234-1234-1234-DDDDDDDDDDDD',
		representationId: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
		itemId: 'item-1',
		fileName: 'document.pdf',
		redactedItemId: null,
		redactedFileName: null,
		statusId: REPRESENTATION_STATUS_ID.AWAITING_REVIEW,
		...overrides
	};
}

const map = (overrides: Partial<RepresentationOdwPayload> = {}) =>
	mapRepresentationToOdwSchema(buildRepresentation(overrides));

async function assertSchemaValid(result: ReturnType<typeof mapRepresentationToOdwSchema>) {
	const validate = (await getCachedAjv()).getSchema(SCHEMA_ID);
	assert.ok(validate, `${SCHEMA_ID} not registered`);
	assert.strictEqual(validate(result), true, JSON.stringify(validate.errors, null, 2));
}

describe('mapRepresentationToOdwSchema', () => {
	it('should map all fields to the ODW schema shape', async () => {
		const result = map();

		assert.deepStrictEqual(result, {
			id: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
			reference: 'AAAAA-BBBBB',
			caseReference: 'CROWN/2025/0000001',
			caseId: 'BBBBBBBB-1234-1234-1234-BBBBBBBBBBBB',
			caseType: CASE_TYPE.crown,
			representationStatus: 'Accepted',
			submittedFor: 'Myself',
			submittedByAgent: false,
			submittedByAgentOrgName: null,
			submittedDate: '2026-11-17T10:00:00.000Z',
			submittedReceivedMethod: 'Email',
			submissionMethodReason: null,
			comment: 'I object to this development',
			commentRedacted: null,
			representedType: 'A person',
			representedCategory: 'Consultees',
			wantsToBeHeard: true,
			containsAttachments: false,
			sharePointFolderCreated: false,
			distressingContentInRepresentation: false,
			withdrawalRequestDate: null,
			withdrawalReason: null,
			dateWithdrawn: null,
			submittedByContact: null,
			representedContact: null,
			representationDocuments: []
		});

		await assertSchemaValid(result);
	});

	it('should preserve populated strings and alternative boolean values', async () => {
		const source = buildRepresentation({
			submittedByAgent: true,
			submittedByAgentOrgName: 'Example Agents',
			submissionMethodReason: 'Phoned in',
			comment: 'Full comment',
			commentRedacted: 'Redacted comment',
			wantsToBeHeard: false,
			containsAttachments: true,
			sharePointFolderCreated: true,
			distressingContentInRepresentation: true
		});
		const result = mapRepresentationToOdwSchema(source);
		const fields = [
			'submittedByAgent',
			'submittedByAgentOrgName',
			'submissionMethodReason',
			'comment',
			'commentRedacted',
			'wantsToBeHeard',
			'containsAttachments',
			'sharePointFolderCreated',
			'distressingContentInRepresentation'
		] as const;

		for (const field of fields) {
			assert.strictEqual(result[field], source[field], field);
		}

		await assertSchemaValid(result);
	});

	it('should preserve null optional lookups', async () => {
		const result = map({
			submittedReceivedMethodId: null,
			representedTypeId: null,
			categoryId: null
		});

		assert.strictEqual(result.submittedReceivedMethod, null);
		assert.strictEqual(result.representedType, null);
		assert.strictEqual(result.representedCategory, null);

		await assertSchemaValid(result);
	});

	it('should convert populated withdrawal dates to ISO strings', async () => {
		const result = map({
			statusId: REPRESENTATION_STATUS_ID.WITHDRAWN,
			withdrawalRequestDate: BASE_DATE,
			withdrawalReasonId: WITHDRAWAL_REASON_ID.CHANGE_OF_OPINION,
			dateWithdrawn: WITHDRAWN_DATE
		});

		assert.strictEqual(result.withdrawalRequestDate, '2026-11-17T10:00:00.000Z');
		assert.strictEqual(result.dateWithdrawn, '2026-11-18T09:30:00.000Z');

		await assertSchemaValid(result);
	});

	describe('lookups', () => {
		const lookups = [
			{ field: 'statusId', output: 'representationStatus', values: REPRESENTATION_STATUS },
			{ field: 'submittedForId', output: 'submittedFor', values: REPRESENTATION_SUBMITTED_FOR },
			{
				field: 'submittedReceivedMethodId',
				output: 'submittedReceivedMethod',
				values: RECEIVED_METHOD
			},
			{
				field: 'representedTypeId',
				output: 'representedType',
				values: SUPPORTED_REPRESENTED_TYPES
			},
			{ field: 'categoryId', output: 'representedCategory', values: REPRESENTATION_CATEGORY }
		] as const;

		for (const { field, output, values } of lookups) {
			describe(field, () => {
				for (const { id, displayName } of values) {
					it(`should map "${id}" to schema-valid "${displayName}"`, async () => {
						const result = map({ [field]: id });

						assert.strictEqual(result[output], displayName);
						await assertSchemaValid(result);
					});
				}

				it('should throw for an unknown id', () => {
					assert.throws(() => map({ [field]: 'bogus' }), {
						message: `Unknown ${field}: bogus`
					});
				});
			});
		}

		it('should reject a represented type unsupported on Crown development', () => {
			assert.throws(() => map({ representedTypeId: REPRESENTED_TYPE_ID.GROUP }), {
				message: 'Represented type not supported on Crown development: A group of people'
			});
		});
	});

	describe('withdrawal reasons', () => {
		for (const { id, displayName } of WITHDRAWAL_REASON) {
			if (id === WITHDRAWAL_REASON_ID.WRONG_CASE) continue;

			it(`should map "${id}" to schema-valid "${displayName}"`, async () => {
				const result = map({ withdrawalReasonId: id });

				assert.strictEqual(result.withdrawalReason, displayName);
				await assertSchemaValid(result);
			});
		}

		it('should throw for an unknown withdrawal reason', () => {
			assert.throws(() => map({ withdrawalReasonId: 'bogus' }), {
				message: 'Unknown withdrawalReasonId: bogus'
			});
		});

		it('should reject a withdrawal reason unsupported by ODW', () => {
			assert.throws(() => map({ withdrawalReasonId: WITHDRAWAL_REASON_ID.WRONG_CASE }), {
				message: 'Withdrawal reason not supported on Crown development: Added to the wrong case'
			});
		});
	});
	describe('contacts', () => {
		it('should map submitted-by and represented contacts', async () => {
			const result = map({
				SubmittedByContact: buildContact(),
				RepresentedContact: buildContact({
					id: 'EEEEEEEE-1234-1234-1234-EEEEEEEEEEEE',
					contactPreferenceId: 'post',
					orgName: null,
					jobTitleOrRole: null
				})
			});

			assert.deepStrictEqual(result.submittedByContact, [
				{
					contactId: 'CCCCCCCC-1234-1234-1234-CCCCCCCCCCCC',
					contactPreference: 'email',
					writtenRepOrgName: 'Example organisation',
					writtenRepJobTitleorRole: 'Agent'
				}
			]);
			assert.deepStrictEqual(result.representedContact, [
				{
					contactId: 'EEEEEEEE-1234-1234-1234-EEEEEEEEEEEE',
					contactPreference: 'post',
					writtenRepOrgName: null,
					writtenRepJobTitleorRole: null
				}
			]);

			await assertSchemaValid(result);
		});

		it('should allow a null contact preference', async () => {
			const result = map({
				SubmittedByContact: buildContact({ contactPreferenceId: null })
			});

			assert.strictEqual(result.submittedByContact?.[0].contactPreference, null);
			await assertSchemaValid(result);
		});

		it('should reject an unknown contact preference', () => {
			assert.throws(() => map({ SubmittedByContact: buildContact({ contactPreferenceId: 'unknown' }) }), {
				message: 'Unknown contactPreferenceId: unknown'
			});
		});
	});

	describe('representation documents', () => {
		it('should map document details and redacted details', async () => {
			const result = map({
				Attachments: [
					buildDocument({
						redactedItemId: 'redacted-item-1',
						redactedFileName: 'redacted.pdf'
					})
				]
			});

			assert.deepStrictEqual(result.representationDocuments, [
				{
					id: 'DDDDDDDD-1234-1234-1234-DDDDDDDDDDDD',
					representationId: 'AAAAAAAA-1234-1234-1234-AAAAAAAAAAAA',
					itemId: 'item-1',
					fileName: 'document.pdf',
					redactedItemId: 'redacted-item-1',
					redactedFileName: 'redacted.pdf',
					status: 'Awaiting review'
				}
			]);

			await assertSchemaValid(result);
		});

		for (const { id, displayName } of REPRESENTATION_STATUS) {
			it(`should map document status "${id}" to "${displayName}"`, async () => {
				const result = map({
					Attachments: [buildDocument({ statusId: id })]
				});

				assert.strictEqual(result.representationDocuments?.[0].status, displayName);
				await assertSchemaValid(result);
			});
		}

		it('should reject an unknown document status', () => {
			assert.throws(() => map({ Attachments: [buildDocument({ statusId: 'unknown' })] }), {
				message: 'Unknown statusId: unknown'
			});
		});

		it('should reject a document without a filename', () => {
			assert.throws(() => map({ Attachments: [buildDocument({ fileName: null })] }), {
				message: 'Missing fileName for representation document: DDDDDDDD-1234-1234-1234-DDDDDDDDDDDD'
			});
		});
	});
});
