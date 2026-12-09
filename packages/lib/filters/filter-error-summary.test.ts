import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mapDateFilterErrorSummary } from './filter-error-summary.ts';
import {
	CONSOLIDATED_RANGE_ERROR,
	FROM_BEFORE_TO_ERROR,
	TO_AFTER_FROM_ERROR
} from '../validators/date-filter-validator.js';
import type { DateFilterInput } from '@pins/crowndev-lib/filters/date-filter.ts';

const createDateInput = (idPrefix: string, errorText?: string, title?: string): DateFilterInput =>
	({
		idPrefix,
		...(title && { title }),
		...(errorText && { errorMessage: { text: errorText } })
	}) as DateFilterInput;

describe('mapDateFilterErrorSummary', () => {
	it('should extract a single date error with default desktop href format', () => {
		const filters = [
			{
				title: 'Date published',
				dateInputs: [createDateInput('publishedDateFrom', 'From date must include a day')]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date published' });
		assert.deepStrictEqual(result, [{ text: 'From date must include a day', href: '#publishedDateFrom-day' }]);
	});

	it('should generate mobile href format when formType is mobile', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [createDateInput('submittedDateFrom', 'From date must include a day')]
			}
		];
		const result = mapDateFilterErrorSummary({
			filters,
			formType: 'mobile',
			sectionTitle: 'Date submitted'
		});
		assert.deepStrictEqual(result, [{ text: 'From date must include a day', href: '#submittedDateFrom-mobile-day' }]);
	});

	it('should generate desktop href format when formType is desktop', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [createDateInput('submittedDateFrom', 'From date must include a day')]
			}
		];
		const result = mapDateFilterErrorSummary({
			filters,
			formType: 'desktop',
			sectionTitle: 'Date submitted'
		});
		assert.deepStrictEqual(result, [{ text: 'From date must include a day', href: '#submittedDateFrom-day' }]);
	});

	it('should extract non-range errors from both From and To date inputs', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [
					createDateInput('submittedDateFrom', 'From date is invalid'),
					createDateInput('submittedDateTo', 'To date is invalid')
				]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.deepStrictEqual(result, [
			{ text: 'From date is invalid', href: '#submittedDateFrom-day' },
			{ text: 'To date is invalid', href: '#submittedDateTo-day' }
		]);
	});

	it('should consolidate FROM_BEFORE_TO_ERROR and TO_AFTER_FROM_ERROR into a single range error linking to From', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [
					createDateInput('submittedDateFrom', FROM_BEFORE_TO_ERROR, 'From'),
					createDateInput('submittedDateTo', TO_AFTER_FROM_ERROR, 'To')
				]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.deepStrictEqual(result, [{ text: CONSOLIDATED_RANGE_ERROR, href: '#submittedDateFrom-day' }]);
	});

	it('should consolidate when only TO_AFTER_FROM_ERROR is present and link to the From input by title', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [
					createDateInput('submittedDateTo', TO_AFTER_FROM_ERROR, 'To'),
					createDateInput('submittedDateFrom', undefined, 'From')
				]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.deepStrictEqual(result, [{ text: CONSOLIDATED_RANGE_ERROR, href: '#submittedDateFrom-day' }]);
	});

	it('should fall back to the first dateInput href when consolidating without FROM_BEFORE_TO_ERROR or From title', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [createDateInput('submittedDateFrom'), createDateInput('submittedDateTo', TO_AFTER_FROM_ERROR)]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.deepStrictEqual(result, [{ text: CONSOLIDATED_RANGE_ERROR, href: '#submittedDateFrom-day' }]);
	});

	it('should place consolidated range error first and keep other non-range errors', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [
					createDateInput('submittedDateFrom', FROM_BEFORE_TO_ERROR, 'From'),
					createDateInput('submittedDateTo', 'To date must include a year', 'To')
				]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.deepStrictEqual(result, [
			{ text: CONSOLIDATED_RANGE_ERROR, href: '#submittedDateFrom-day' },
			{ text: 'To date must include a year', href: '#submittedDateTo-day' }
		]);
	});

	it('should format consolidated range error href for mobile formType', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [
					createDateInput('submittedDateFrom', FROM_BEFORE_TO_ERROR, 'From'),
					createDateInput('submittedDateTo', TO_AFTER_FROM_ERROR, 'To')
				]
			}
		];
		const result = mapDateFilterErrorSummary({
			filters,
			formType: 'mobile',
			sectionTitle: 'Date submitted'
		});
		assert.deepStrictEqual(result, [{ text: CONSOLIDATED_RANGE_ERROR, href: '#submittedDateFrom-mobile-day' }]);
	});

	it('should only extract errors from the specified section title', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [createDateInput('submittedDate', 'Submitted date error')]
			},
			{
				title: 'Date decided',
				dateInputs: [createDateInput('decidedDate', 'Decided date error')]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.strictEqual(result.length, 1);
		assert.strictEqual(result[0].text, 'Submitted date error');
	});

	it('should skip dateInputs that have no error', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [createDateInput('submittedDateFrom'), createDateInput('submittedDateTo', 'To date is required')]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.strictEqual(result.length, 1);
		assert.strictEqual(result[0].text, 'To date is required');
	});

	it('should return empty array when dateInputs have no errors', () => {
		const filters = [
			{
				title: 'Date submitted',
				dateInputs: [createDateInput('submittedDateFrom'), createDateInput('submittedDateTo')]
			}
		];
		const result = mapDateFilterErrorSummary({ filters, sectionTitle: 'Date submitted' });
		assert.deepStrictEqual(result, []);
	});
});
