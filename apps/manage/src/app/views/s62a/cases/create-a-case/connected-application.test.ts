import { describe, it } from 'node:test';
import assert from 'node:assert';
import { APPLICATION_SUB_TYPE_ID, APPLICATION_TYPE_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { PRE_APPLICATION_OR_APPLICATION_ID } from '@pins/crowndev-database/src/seed/s62a/data-static.ts';
import {
	CONNECTED_APPLICATION_WARNING,
	getCheckYourAnswersWarning,
	isConnectedApplication,
	toConnectedLbcCreateInput,
	toConnectedPlanningCreateInput,
	toLbcReference
} from './connected-application.ts';

const { APPLICATION, PRE_APPLICATION } = PRE_APPLICATION_OR_APPLICATION_ID;
const CONNECTED_TYPE = APPLICATION_TYPE_ID.PLANNING_AND_LISTED_BUILDING_CONSENT;

describe('create a connected application', () => {
	describe('isConnectedApplication', () => {
		it('should be true for an application with the planning permission and LBC type', () => {
			assert.strictEqual(
				isConnectedApplication({ applicationPhase: APPLICATION, applicationType: CONNECTED_TYPE }),
				true
			);
		});

		it('should be false for a pre-application with the planning permission and LBC type', () => {
			assert.strictEqual(
				isConnectedApplication({ applicationPhase: PRE_APPLICATION, applicationType: CONNECTED_TYPE }),
				false
			);
		});

		it('should be false for any other type', () => {
			assert.strictEqual(
				isConnectedApplication({
					applicationPhase: APPLICATION,
					applicationType: APPLICATION_TYPE_ID.PLANNING_PERMISSION
				}),
				false
			);
		});

		it('should be false with no answers', () => {
			assert.strictEqual(isConnectedApplication({}), false);
			assert.strictEqual(isConnectedApplication(undefined), false);
		});
	});

	describe('getCheckYourAnswersWarning', () => {
		it('should warn that a second case will be created', () => {
			assert.strictEqual(
				getCheckYourAnswersWarning({ applicationPhase: APPLICATION, applicationType: CONNECTED_TYPE }),
				'This will create a second case as part of the connected application.'
			);
			assert.strictEqual(
				CONNECTED_APPLICATION_WARNING,
				'This will create a second case as part of the connected application.'
			);
		});

		it('should not warn for a single case', () => {
			assert.strictEqual(
				getCheckYourAnswersWarning({
					applicationPhase: APPLICATION,
					applicationType: APPLICATION_TYPE_ID.PLANNING_PERMISSION
				}),
				undefined
			);
			assert.strictEqual(
				getCheckYourAnswersWarning({ applicationPhase: PRE_APPLICATION, applicationType: CONNECTED_TYPE }),
				undefined
			);
		});
	});

	describe('toConnectedPlanningCreateInput', () => {
		it('should keep every answer and add the planning permission sub type', () => {
			const input = {
				reference: 'S62A/2026/0000001',
				Type: { connect: { id: CONNECTED_TYPE } },
				SharedDetails: { create: { description: 'A description', Lpa: { connect: { id: 'lpa-1' } } } }
			};

			assert.deepStrictEqual(toConnectedPlanningCreateInput(input), {
				...input,
				SubType: { connect: { id: APPLICATION_SUB_TYPE_ID.PLANNING_PERMISSION } }
			});
		});
	});

	describe('toLbcReference', () => {
		it('should add /LBC to the planning permission case reference', () => {
			assert.strictEqual(toLbcReference('S62A/2026/0000001'), 'S62A/2026/0000001/LBC');
		});
	});

	describe('toConnectedLbcCreateInput', () => {
		const input = {
			reference: 'S62A/2026/0000001/LBC',
			Type: { connect: { id: CONNECTED_TYPE } },
			expectedSubmissionDate: new Date('2026-03-01T00:00:00Z'),
			SharedDetails: { create: { description: 'A description', Lpa: { connect: { id: 'lpa-1' } } } }
		};

		it("should use the planning permission case's shared details instead of creating its own", () => {
			const result = toConnectedLbcCreateInput(input, 'shared-details-1');

			assert.deepStrictEqual(result.SharedDetails, { connect: { id: 'shared-details-1' } });
		});

		it('should keep its own fields, with the LBC sub type and no fee', () => {
			assert.deepStrictEqual(toConnectedLbcCreateInput(input, 'shared-details-1'), {
				reference: 'S62A/2026/0000001/LBC',
				Type: { connect: { id: CONNECTED_TYPE } },
				expectedSubmissionDate: new Date('2026-03-01T00:00:00Z'),
				SubType: { connect: { id: APPLICATION_SUB_TYPE_ID.LISTED_BUILDING_CONSENT } },
				SharedDetails: { connect: { id: 'shared-details-1' } },
				S62aFees: { create: { hasApplicationFee: false } }
			});
		});
	});
});
