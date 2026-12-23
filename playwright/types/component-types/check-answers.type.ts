import type { PageValidation } from '../page-options.type.ts';
export type CheckYourAnswersAction = 'Change' | 'Answer';
export type CheckYourAnswersRowRule = 'mandatory' | 'optional';

export type CheckAnswersPageOptions = {
	expectedTitle?: string;
	expectedUrlContains?: string | string[];
	expectedKeys?: readonly string[];
	// null requires the warning to be absent. Omit to skip the warning check.
	expectedWarningText?: string | null;
	submitButtonText?: string;
	pageValidation?: PageValidation;
	timeout?: number;
};

export type ValidateCheckYourAnswersRowsOptions = {
	mandatoryKeys?: readonly string[];
	optionalKeys?: readonly string[];
};

export type CheckAnswersRowLookupOptions = {
	actionHrefContains?: string;
};

export type CheckAnswersRow = {
	key: string;
	// Each item represents one contact, organisation or single answer.
	values: readonly string[];
	action: CheckYourAnswersAction;
	path: string;
};
