import type { PageManager } from '../../page-objects/page-manager.index.ts';
import { APPLICANT_TYPE, CHECK_ANSWERS } from '../../page-strings/create-case.strings.ts';
import type { CheckAnswersRow } from '../../types/component-types/check-answers.type.ts';
import type { UkAddress } from '../../types/component-types/address.type.ts';
import type { ApplicantContact, CreateCaseCapturedAnswers } from '../../types/create-case-answers.type.ts';
import type { CreateCaseJourney } from '../../types/create-case-journey.type.ts';
import type { DateField } from '../generate.utility.ts';

function displayDate(date: DateField) {
	return new Date(Date.UTC(+date.year, +date.month - 1, +date.day)).toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	});
}

function address(value: UkAddress) {
	return [value.line1, value.line2, value.town, value.county, value.postcode].filter(Boolean).join(' ');
}

function contact(value: ApplicantContact) {
	return [value.firstName, value.lastName, value.email, value.telephoneNumber, value.organisationName]
		.filter(Boolean)
		.join(' ');
}

function required<T>(value: T | undefined, label: string): T {
	if (value === undefined || value === '') throw new Error('Missing captured answer for ' + label);
	return value;
}

// The chosen route determines which questions must appear. The independently
// captured answers supply their values, including the original list order.
export function expectedSummaryRows(journey: CreateCaseJourney, answers: CreateCaseCapturedAnswers): CheckAnswersRow[] {
	const site = required(answers.site, 'site details');
	const rows: CheckAnswersRow[] = [];
	function add(id: keyof typeof CHECK_ANSWERS.rows, value: string | readonly string[], emptyText = '') {
		const { key, question } = CHECK_ANSWERS.rows[id];
		const values = typeof value === 'string' ? (value.trim() ? [value] : []) : value;
		rows.push({
			key,
			values: values.length ? values : [emptyText],
			action: values.length ? 'Change' : 'Answer',
			path: CHECK_ANSWERS.questions + question
		});
	}
	add('phase', answers.applicationStage);
	if (journey.variant === 'application') {
		add('advice', required(answers.adviceRequested, 'advice'));
		if (journey.adviceRequested !== 'no') add('reference', required(answers.preApplicationReference, 'reference'));
		add('classification', required(answers.applicationClassification, 'classification'));
	}
	add('type', answers.applicationType);
	add('primary', answers.localPlanningAuthority);
	add('primaryContact', contact(answers.lpaContactDetails));
	add('secondary', answers.hasSecondaryLocalPlanningAuthority);
	if (journey.hasSecondaryLocalPlanningAuthority === 'yes') {
		add('secondaryName', required(answers.secondaryLocalPlanningAuthority, 'secondary authority'));
		add('secondaryContact', contact(required(answers.secondaryLpaContactDetails, 'secondary contact')));
	}
	add('agent', answers.hasAgent);
	if (journey.hasAgent === 'yes') {
		add('agentName', required(answers.agentOrganisationName, 'agent organisation'));
		add('agentAddress', address(required(answers.agentOrganisationAddress, 'agent address')));
		add('agentContacts', required(answers.agentContacts, 'agent contacts').map(contact));
	}
	add('applicantType', APPLICANT_TYPE.options[required(answers.applicantType, 'applicant type')]);
	if (journey.applicantType === 'organisation') {
		const organisations = required(answers.applicantOrganisations, 'applicant organisations');
		add(
			'organisations',
			organisations.map((o) => [o.name, address(o.address)].filter(Boolean).join(' '))
		);
	}
	add(
		'applicantContacts',
		required(answers.applicantContacts, 'applicant contacts').map(contact),
		CHECK_ANSWERS.notStarted
	);
	add('address', address(site.address));
	const { easting, northing } = site.coordinates;
	add('coordinates', easting || northing ? 'Easting: ' + easting + ' Northing: ' + northing : '');
	add('area', site.area ? (site.area.unit === 'hectares' ? 'Hectares: ' : 'Square metres: ') + site.area.value : '');
	add('description', site.description.charAt(0).toUpperCase() + site.description.slice(1));
	add('notification', site.notification ? displayDate(site.notification) : '', CHECK_ANSWERS.notStarted);
	add('expected', displayDate(site.expectedSubmission));
	return rows;
}

export async function checkAnswers(
	manager: PageManager,
	journey: CreateCaseJourney,
	answers: CreateCaseCapturedAnswers,
	validate: boolean
) {
	const summary = manager.checkAnswers.assertions;
	const connected =
		journey.variant === 'application' && journey.applicationType === 'planningPermissionAndListedBuildingConsent';
	await summary.isPageDisplayed({
		expectedTitle: CHECK_ANSWERS.title,
		expectedUrlContains: CHECK_ANSWERS.url,
		pageValidation: validate ? 'fullValidation' : 'basicValidation',
		expectedWarningText: connected ? CHECK_ANSWERS.connectedWarning : null,
		submitButtonText: CHECK_ANSWERS.submit
	});
	if (validate) await summary.hasExactRows(expectedSummaryRows(journey, answers));
}
