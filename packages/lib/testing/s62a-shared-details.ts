import { Prisma } from '@pins/crowndev-database/src/client/client.ts';

/**
 * Test helper for S62A cases, whose details that aren't specific to one case are stored on their
 * shared details (S62aSharedCaseDetails).
 *
 * Fixtures are easier to read written flat, as a case used to be. This builds the shape the database
 * returns: the case's own fields, with everything else under `SharedDetails`.
 */

const SHARED_DETAILS_RELATIONS = [
	'Classification',
	'Specialism',
	'Category',
	'Procedure',
	'ApplicantType',
	'Lpa',
	'LpaContact',
	'SecondaryLpa',
	'SecondaryLpaContact',
	'S62aToApplicants',
	'InspectorBand',
	'SiteAddress',
	'SiteAreaOriginalUnit',
	'Inspectors',
	'CaseOfficer',
	'PlanningOfficer',
	'Reader',
	'PreApplicationAdvice',
	'PreApplicationCase',
	'WasteTypes',
	'S62aEvent',
	'S62aResidential',
	'S62aNonResidential',
	'VehicleParking',
	'S62aSharedDates',
	'Cases'
] as const satisfies readonly (keyof Prisma.S62aSharedCaseDetailsInclude)[];

/** Every field stored on the shared details, apart from its id */
export const S62A_SHARED_DETAILS_FIELDS: ReadonlySet<string> = new Set(
	[...Object.keys(Prisma.S62aSharedCaseDetailsScalarFieldEnum), ...SHARED_DETAILS_RELATIONS].filter(
		(field) => field !== 'id'
	)
);

/** Every date stored in the shared details' S62aSharedDates */
export const S62A_SHARED_DATE_FIELDS: ReadonlySet<string> = new Set(
	Object.keys(Prisma.S62aSharedDatesScalarFieldEnum).filter((field) => field !== 'id' && field !== 'sharedDetailsId')
);

/**
 * Builds an S62A case as the database returns it from a flat fixture:
 * - shared details fields are moved under `SharedDetails`
 * - shared dates (in `S62aDates` or at the top level) are moved under `SharedDetails.S62aSharedDates`
 *
 * The shared details get their own id, as they do in the app, so a test fails if code mixes up the case id
 * and the shared details id. A fixture that already has a `SharedDetails` (or a missing case) is returned as it is.
 */
export function nestSharedDetails<T>(flatCase: object | null | undefined): T {
	const fixture = flatCase as Record<string, unknown> | null | undefined;
	if (!fixture || 'SharedDetails' in fixture) {
		return fixture as T;
	}

	const sharedDetailsId = `shared-details-${String(fixture.id)}`;
	const caseFields: Record<string, unknown> = { sharedDetailsId };
	const sharedDetails: Record<string, unknown> = { id: sharedDetailsId };
	const sharedDates: Record<string, unknown> = {};

	for (const [field, value] of Object.entries(fixture)) {
		if (field === 'S62aDates' && value && typeof value === 'object') {
			const ownDates: Record<string, unknown> = {};
			for (const [dateField, date] of Object.entries(value)) {
				if (S62A_SHARED_DATE_FIELDS.has(dateField)) {
					sharedDates[dateField] = date;
				} else {
					ownDates[dateField] = date;
				}
			}
			caseFields.S62aDates = ownDates;
		} else if (S62A_SHARED_DATE_FIELDS.has(field)) {
			sharedDates[field] = value;
		} else if (S62A_SHARED_DETAILS_FIELDS.has(field)) {
			sharedDetails[field] = value;
		} else {
			caseFields[field] = value;
		}
	}

	// A case is always one of its shared details' cases
	if (!('Cases' in sharedDetails)) {
		sharedDetails.Cases = [{ id: fixture.id, reference: fixture.reference }];
	}

	if (Object.keys(sharedDates).length > 0) {
		sharedDetails.S62aSharedDates = { ...(sharedDetails.S62aSharedDates as object | undefined), ...sharedDates };
	}

	return { ...caseFields, SharedDetails: sharedDetails } as T;
}
