import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getConnectedApplicationBannerLink } from './connected-application.ts';
import { APPLICATION_SUB_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';

describe('connected application', () => {
	describe('getConnectedApplicationBannerLink', () => {
		it('should link the planning permission case to its LBC case', () => {
			assert.strictEqual(
				getConnectedApplicationBannerLink({
					connectedApplicationId: 'lbc-id',
					subTypeId: APPLICATION_SUB_TYPE_ID.PLANNING_PERMISSION
				}),
				'<a href="/s62a/cases/lbc-id" class="govuk-link govuk-link--no-visited-state">Listed Building Consent (LBC) application</a>'
			);
		});

		it('should link the LBC case to its planning permission case', () => {
			assert.strictEqual(
				getConnectedApplicationBannerLink({
					connectedApplicationId: 'parent-id',
					subTypeId: APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT
				}),
				'<a href="/s62a/cases/parent-id" class="govuk-link govuk-link--no-visited-state">planning permission application</a>'
			);
		});

		it('should encode the case ID in the link', () => {
			assert.match(
				getConnectedApplicationBannerLink({ connectedApplicationId: 'a"b<c', subTypeId: null }) ?? '',
				/href="\/s62a\/cases\/a%22b%3Cc"/
			);
		});

		it('should return nothing for a case that is not connected', () => {
			assert.strictEqual(getConnectedApplicationBannerLink({ subTypeId: null }), undefined);
			assert.strictEqual(getConnectedApplicationBannerLink({ connectedApplicationId: '' }), undefined);
			assert.strictEqual(getConnectedApplicationBannerLink(undefined), undefined);
		});
	});
});
