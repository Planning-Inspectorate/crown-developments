import type { AuditEntry } from './types.ts';

/**
 * Metadata key on an entry recorded on a connected case, holding the reference of the case the change was made from.
 * A change to details that cases share (e.g. both cases of an S62A connected application) is recorded on each case,
 * so each case's history shows it.
 */
export const CONNECTED_CASE_REFERENCE = 'connectedCaseReference';

/**
 * Copies entries for a change made from one case onto a connected case, noting the case the change was made from.
 */
export function toConnectedCaseEntries(
	entries: readonly AuditEntry[],
	connectedCaseId: string,
	madeFromReference: string
): AuditEntry[] {
	return entries.map((entry) => ({
		...entry,
		caseId: connectedCaseId,
		metadata: { ...entry.metadata, [CONNECTED_CASE_REFERENCE]: madeFromReference }
	}));
}

/**
 * Adds 'via connected case (reference)' to the end of an entry's details, if it was recorded on a connected case.
 * Goes before a closing full stop, so the details still read as one sentence.
 */
export function withConnectedCaseSuffix(details: string, metadata?: Record<string, unknown> | null): string {
	const reference = metadata?.[CONNECTED_CASE_REFERENCE];
	if (typeof reference !== 'string' || !reference) {
		return details;
	}

	const suffix = ` via connected case (${reference})`;
	return details.endsWith('.') ? `${details.slice(0, -1)}${suffix}.` : `${details}${suffix}`;
}
