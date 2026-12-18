export type UkAddress = {
	line1: string;
	line2: string;
	town: string;
	county: string;
	postcode: string;
};

export type AddressFieldIds = {
	line1: string;
	line2: string;
	town: string;
	county: string;
	postcode: string;
};

export type AddressErrorHrefIds = {
	line1: string;
	line2: string;
	town: string;
	county: string;
	postcode: string;
};

export type AddressInlineErrorIds = {
	line1: string;
	line2: string;
	town: string;
	county: string;
	postcode: string;
};

export type AddressErrorType =
	'line1TooLong' | 'line2TooLong' | 'townTooLong' | 'countyTooLong' | 'postcodeLength' | 'invalidPostcodeFormat';

export type AddressUtilityOptions = {
	fieldIds?: Partial<AddressFieldIds>;
	errorHrefIds?: Partial<AddressErrorHrefIds>;
	inlineErrorIds?: Partial<AddressInlineErrorIds>;
};
