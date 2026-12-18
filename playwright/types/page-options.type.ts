export type PageValidation = 'basicValidation' | 'fullValidation';

export type PageDisplayOptions = {
	pageValidation?: PageValidation;
	timeout?: number;
};
