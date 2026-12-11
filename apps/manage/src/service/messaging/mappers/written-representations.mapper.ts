import type { Schemas } from '@planning-inspectorate/data-model';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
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

type CaseworkRepresentation = Schemas.CaseworkRepresentationSchema;

export const representationOdwInclude = {
	Application: { select: { reference: true } },
	SubmittedByContact: true,
	RepresentedContact: true,
	Attachments: true
} as const satisfies Prisma.RepresentationInclude;

export type RepresentationOdwPayload = Prisma.RepresentationGetPayload<{
	include: typeof representationOdwInclude;
}>;

export function mapRepresentationToOdwSchema(representation: RepresentationOdwPayload): CaseworkRepresentation {
	return {
		id: representation.id,
		reference: representation.reference,
		caseReference: representation.Application.reference,
		caseId: representation.applicationId,
		caseType: CASE_TYPE.crown,
		representationStatus: findDisplayName(REPRESENTATION_STATUS, representation.statusId, 'statusId'),
		submittedFor: findDisplayName(REPRESENTATION_SUBMITTED_FOR, representation.submittedForId, 'submittedForId'),
		submittedByAgent: representation.submittedByAgent,
		submittedByAgentOrgName: representation.submittedByAgentOrgName,
		submittedDate: representation.submittedDate.toISOString(),
		submittedReceivedMethod: findOptionalDisplayName(
			RECEIVED_METHOD,
			representation.submittedReceivedMethodId,
			'submittedReceivedMethodId'
		),
		submissionMethodReason: representation.submissionMethodReason,
		comment: representation.comment,
		commentRedacted: representation.commentRedacted,
		representedType: toRepresentedType(representation.representedTypeId),
		representedCategory: findOptionalDisplayName(REPRESENTATION_CATEGORY, representation.categoryId, 'categoryId'),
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
	contact: NonNullable<RepresentationOdwPayload['SubmittedByContact']>
): NonNullable<CaseworkRepresentation['submittedByContact']>[number] {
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
		status: findDisplayName(REPRESENTATION_STATUS, document.statusId, 'statusId')
	};
}

function findDisplayName<T extends string>(
	list: readonly { id: string; displayName: T }[],
	id: string,
	field: string
): T {
	const item = list.find((i) => i.id === id);
	if (!item) {
		throw new Error(`Unknown ${field}: ${id}`);
	}
	return item.displayName;
}

function findOptionalDisplayName<T extends string>(
	list: readonly { id: string; displayName: T }[],
	id: string | null,
	field: string
): T | null {
	return id === null ? null : findDisplayName(list, id, field);
}

// Crown does not support groups, so reject this S62A-only value.
function toRepresentedType(id: string | null): CaseworkRepresentation['representedType'] {
	if (id === null) {
		return null;
	}
	const displayName = findDisplayName(REPRESENTED_TYPE, id, 'representedTypeId');
	if (displayName === 'A group of people') {
		throw new Error(`Represented type not supported on Crown development: ${displayName}`);
	}
	return displayName;
}
// Convert Crown withdrawal reasons to ODW wording and reject S62A-only values.
function toWithdrawalReason(id: string | null): CaseworkRepresentation['withdrawalReason'] {
	if (id === null) {
		return null;
	}
	const displayName = findDisplayName(WITHDRAWAL_REASON, id, 'withdrawalReasonId');
	if (displayName === 'Added to the wrong case') {
		throw new Error(`Withdrawal reason not supported on Crown development: ${displayName}`);
	}
	return displayName;
}
