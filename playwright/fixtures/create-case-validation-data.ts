// Keep invalid inputs out of the reusable case creation journeys.
export const malformedEmails = [
	'ryan@',
	'@example.com',
	'ryan.example.com',
	'ryan@@example.com',
	'ryan smith@example.com'
];
export const malformedPhones = ['07123456ABC', '07123@45678', '07+12345678'];
export const maximumContact = {
	firstName: "O'Connor".padEnd(250, 'a'),
	lastName: 'Smith-Jones'.padEnd(250, 'b'),
	email: 'a'.repeat(61) + '@' + ('b'.repeat(60) + '.').repeat(3) + 'co.uk',
	telephoneNumber: '+' + '1'.repeat(14)
};

export const invalidCoordinates = [
	['123456', ''],
	['', '654321'],
	['12345', '12345'],
	['1234567', '1234567'],
	['ABCDEF', 'ABCDEF'],
	['12345A', '12345B'],
	['@12345', '@12345']
] as const;
export const invalidAreas = [
	['0', 'be greater than 0'],
	['0.00', 'be greater than 0'],
	...['-10', 'ABC', '10A', '10.5.5', '10,5', '10.', '.5', '10@'].map(
		(value) => [value, 'only contain numbers'] as const
	)
] as const;

const dayError = 'day must be a real day';
const monthError = 'month must be between 1 and 12';
const yearError = 'year must include 4 numbers';
// Each tuple contains day, month, year and the expected validation message suffix.
export const invalidDates = [
	['', '12', '2026', 'must include a day'],
	['12', '', '2026', 'must include a month'],
	['12', '12', '', 'must include a year'],
	['', '', '2026', 'must include a day and month'],
	['', '12', '', 'must include a day and year'],
	['12', '', '', 'must include a month and year'],
	['32', '12', '2026', dayError],
	['12', '14', '2026', monthError],
	['32', '14', '2026', dayError],
	['31', '02', '2026', dayError],
	['29', '02', '2027', dayError],
	['00', '00', '2026', dayError],
	['123', '12', '2026', dayError],
	['12', '123', '2026', monthError],
	['12', '12', '26', yearError],
	['12', '12', '20267', yearError],
	['AA', '12', '2026', dayError],
	['12', 'BB', '2026', monthError],
	['12', '12', 'CCCC', yearError],
	['@', '#', '!!!!', dayError]
] as const;
