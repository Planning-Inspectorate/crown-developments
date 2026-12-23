import type { Schemas } from '@planning-inspectorate/data-model';
import type { RepresentationOdwPayload } from '@pins/crowndev-lib/odw/representation-include.ts';
import {
	REPRESENTATION_STATUS,
	REPRESENTATION_SUBMITTED_FOR,
	RECEIVED_METHOD,
	REPRESENTED_TYPE,
	REPRESENTATION_CATEGORY,
	WITHDRAWAL_REASON,
	CONTACT_PREFERENCE_ID
} from '@pins/crowndev-database/src/seed/data-static.ts';
import { CASE_TYPE } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import { formatIdToDisplayName, formatNullableIdToDisplayName } from './display-name.ts';

type CaseworkRepresentation = Schemas.CaseworkRepresentationSchema;

export function mapRepresentationToOdwSchema(representation: RepresentationOdwPayload): CaseworkRepresentation {
	return {
		id: representation.id,
		reference: representation.reference,
		caseReference: representation.Application.reference,
		caseId: representation.applicationId,
		caseType: CASE_TYPE.crown,
		representationStatus: formatIdToDisplayName(representation.statusId, REPRESENTATION_STATUS, 'statusId'),
		submittedFor: formatIdToDisplayName(representation.submittedForId, REPRESENTATION_SUBMITTED_FOR, 'submittedForId'),
		submittedByAgent: representation.submittedByAgent,
		submittedByAgentOrgName: representation.submittedByAgentOrgName,
		submittedDate: representation.submittedDate.toISOString(),
		submittedReceivedMethod: formatNullableIdToDisplayName(
			representation.submittedReceivedMethodId,
			RECEIVED_METHOD,
			'submittedReceivedMethodId'
		),
		submissionMethodReason: representation.submissionMethodReason,
		comment: representation.comment,
		commentRedacted: representation.commentRedacted,
		representedType: toRepresentedType(representation.representedTypeId),
		representedCategory: formatNullableIdToDisplayName(
			representation.categoryId,
			REPRESENTATION_CATEGORY,
			'categoryId'
		),
		wantsToBeHeard: representation.wantsToBeHeard,
		containsAttachments: representation.containsAttachments,
		sharePointFolderCreated: representation.sharePointFolderCreated,
		distressingContentInRepresentation: representation.distressingContentInRepresentation,
		withdrawalRequestDate: representation.withdrawalRequestDate?.toISOString() ?? null,
		withdrawalReason: toWithdrawalReason(representation.withdrawalReasonId),
		dateWithdrawn: representation.dateWithdrawn?.toISOString() ?? null,
		submittedByContact: representation.SubmittedByContact ? [mapContact(representation.SubmittedByContact)] : null,
		representedContact: representation.RepresentedContact ? [mapContact(representation.RepresentedContact)] : null,
		representationDocuments: representation.Attachments.map(mapRepresentationDocument)
	};
}

function mapContact(
	contact: NonNullable<RepresentationOdwPayload['RepresentedContact']>
): NonNullable<CaseworkRepresentation['representedContact']>[number] {
	const preference = contact.contactPreferenceId;

	if (preference !== null && preference !== CONTACT_PREFERENCE_ID.EMAIL && preference !== CONTACT_PREFERENCE_ID.POST) {
		throw new Error(`Unknown contactPreferenceId: ${preference}`);
	}

	return {
		contactId: contact.id,
		contactPreference: preference,
		writtenRepOrgName: contact.orgName,
		writtenRepJobTitleorRole: contact.jobTitleOrRole
	};
}

function mapRepresentationDocument(
	document: RepresentationOdwPayload['Attachments'][number]
): NonNullable<CaseworkRepresentation['representationDocuments']>[number] {
	if (document.fileName === null) {
		throw new Error(`Missing fileName for representation document: ${document.id}`);
	}

	return {
		id: document.id,
		representationId: document.representationId,
		itemId: document.itemId,
		fileName: document.fileName,
		redactedItemId: document.redactedItemId,
		redactedFileName: document.redactedFileName,
		status: formatIdToDisplayName(document.statusId, REPRESENTATION_STATUS, 'statusId')
	};
}

// Crown does not support groups, so reject this S62A-only value.
function toRepresentedType(id: string | null): CaseworkRepresentation['representedType'] {
	const displayName = formatNullableIdToDisplayName(id, REPRESENTED_TYPE, 'representedTypeId');
	if (displayName === 'A group of people') {
		throw new Error(`Represented type not supported on Crown development: ${displayName}`);
	}
	return displayName;
}
// Convert Crown withdrawal reasons to ODW wording and reject S62A-only values.
function toWithdrawalReason(id: string | null): CaseworkRepresentation['withdrawalReason'] {
	const displayName = formatNullableIdToDisplayName(id, WITHDRAWAL_REASON, 'withdrawalReasonId');
	if (displayName === 'Added to the wrong case') {
		throw new Error(`Withdrawal reason not supported on Crown development: ${displayName}`);
	}
	return displayName;
}
