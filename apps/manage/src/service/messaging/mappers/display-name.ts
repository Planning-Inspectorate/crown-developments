export function formatIdToDisplayName<T extends readonly { id: string; displayName: string }[]>(
	id: string,
	values: T,
	fieldName: string
): T[number]['displayName'] {
	const value = values.find((item) => item.id === id);
	if (!value) {
		throw new Error(`Unknown ${fieldName}: ${id}`);
	}
	return value.displayName;
}

export function formatNullableIdToDisplayName<T extends readonly { id: string; displayName: string }[]>(
	id: string | null,
	values: T,
	fieldName: string
): T[number]['displayName'] | null {
	return id === null ? null : formatIdToDisplayName(id, values, fieldName);
}
