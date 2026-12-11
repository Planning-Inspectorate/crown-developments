/**
 * S62A only: used by the manage and s62a-portal apps.
 *
 * A case with its shared details alongside its own fields. The case's own fields win, so `id` is the case's.
 */
export type WithSharedDetails<T extends { SharedDetails: object }> = Omit<T['SharedDetails'], 'id'> &
	Omit<T, 'SharedDetails'>;

/**
 * Puts a case's shared details alongside its own fields, which is how the flat view models read them.
 * The case's fields are spread last, so its `id` replaces the shared details' `id`.
 */
export function flattenSharedDetails<T extends { SharedDetails: object }>(s62aCase: T): WithSharedDetails<T> {
	const { SharedDetails, ...caseFields } = s62aCase;
	// TypeScript can't follow a spread of generic types, so the result is typed by hand
	return { ...SharedDetails, ...caseFields } as WithSharedDetails<T>;
}
