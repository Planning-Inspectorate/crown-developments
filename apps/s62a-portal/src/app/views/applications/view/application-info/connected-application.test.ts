import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getConnectedApplicationBannerLink } from './connected-application.ts';
import { APPLICATION_SUB_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';

describe('getConnectedApplicationBannerLink', () => {
	const planningCase = { id: 'planning-id', subTypeId: APPLICATION_SUB_TYPE_ID.PLANNING_PERMISSION };
	const lbcCase = { id: 'lbc-id', subTypeId: APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT };
	const bothPublished = [{ id: 'planning-id' }, { id: 'lbc-id' }];

	it('links the planning permission case to its LBC case (Scenario 1)', () => {
		assert.strictEqual(
			getConnectedApplicationBannerLink({ ...planningCase, publishedCases: bothPublished }),
			'<a href="/applications/lbc-id/application-information" class="govuk-link govuk-link--no-visited-state">Listed Building Consent (LBC) application</a>'
		);
	});

	it('links the LBC case to its planning permission case (Scenario 2)', () => {
		assert.strictEqual(
			getConnectedApplicationBannerLink({ ...lbcCase, publishedCases: bothPublished }),
			'<a href="/applications/planning-id/application-information" class="govuk-link govuk-link--no-visited-state">planning permission application</a>'
		);
	});

	it('has no link until the other case is published', () => {
		assert.strictEqual(
			getConnectedApplicationBannerLink({ ...planningCase, publishedCases: [{ id: 'planning-id' }] }),
			undefined
		);
	});

	it('has no link for a case that is not connected', () => {
		assert.strictEqual(
			getConnectedApplicationBannerLink({ id: 'case-id', subTypeId: null, publishedCases: [{ id: 'case-id' }] }),
			undefined
		);
	});
});
