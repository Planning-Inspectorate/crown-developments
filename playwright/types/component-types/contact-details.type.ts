export type ContactEmailLocation = { role: 'agent' | 'applicant' | 'lpa' | 'secondarylpa'; number: number };
export type ContactDetails = {
	firstName: string;
	lastName: string;
	email: string;
	telephoneNumber: string;
};

export type ContactDetailsError =
	| 'firstNameRequired'
	| 'firstNameInvalidCharacters'
	| 'firstNameTooLong'
	| 'lastNameRequired'
	| 'lastNameInvalidCharacters'
	| 'lastNameTooLong'
	| 'emailRequired'
	| 'emailInvalid'
	| 'emailTooLong'
	| 'telephoneNumberInvalid'
	| 'telephoneNumberTooLong';

export type ContactDetailsErrorMessages = Partial<Record<ContactDetailsError, string>>;

export type ContactDetailsFieldIds = {
	firstName: string;
	lastName: string;
	email: string;
	telephoneNumber: string;
};
