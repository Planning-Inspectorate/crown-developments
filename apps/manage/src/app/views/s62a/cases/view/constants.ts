import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { PRE_APPLICATION_OR_APPLICATION_ID } from '@pins/crowndev-database/src/seed/s62a/data-static.ts';

/**
 * Identical questions on the case details page can have
 * different text dependending on whether the case
 * is an application or pre-application.
 */
export const CASE_DETAILS_QUESTION_TEXT = {
	[PRE_APPLICATION_OR_APPLICATION_ID.PRE_APPLICATION]: {
		expectedSubmissionDateQuestion: 'What is the expected submission date for the pre-application?',
		expectedSubmissionDateTitle: 'Expected pre-application submission date',
		applicationReceivedDateTitle: 'Pre-application received date',
		applicationReceivedDateQuestion: 'When was the pre-application received?',
		applicationReceivedDateWarning: 'Adding a date will send a notification to the applicant / agent',
		applicationReceivedDateHint: 'You must first add the site address or site coordinates.'
	},
	[PRE_APPLICATION_OR_APPLICATION_ID.APPLICATION]: {
		expectedSubmissionDateQuestion: 'What is the expected submission date for the application?',
		expectedSubmissionDateTitle: 'Expected application submission date',
		applicationReceivedDateTitle: 'Application received date',
		applicationReceivedDateQuestion: 'When was the application received?',
		applicationReceivedDateWarning: 'Adding a date will send a notification to the applicant / agent',
		applicationReceivedDateHint: 'You must first add the application fee and the site address or site coordinates.'
	}
};

/**
 * The shared details loaded with a case: everything that isn't specific to one case.
 */
export const S62A_SHARED_DETAILS_VIEW_INCLUDE = {
	S62aSharedDates: true,
	Lpa: {
		include: {
			Address: true
		}
	},
	SecondaryLpa: {
		include: {
			Address: true
		}
	},
	SiteAddress: true,
	S62aEvent: true,
	S62aResidential: {
		include: {
			Housing: {
				include: {
					HousingType: true,
					OccupancyType: true,
					UnitType: true
				},
				orderBy: [{ OccupancyType: { order: 'asc' } }, { UnitType: { order: 'asc' } }]
			}
		}
	},
	S62aNonResidential: {
		include: {
			Floorspace: {
				include: {
					UseClass: true,
					UseClassSubtype: true,
					Areas: {
						include: { FloorspaceSet: true },
						orderBy: { FloorspaceSet: { order: 'asc' } }
					}
				},
				orderBy: [{ UseClass: { order: 'asc' } }, { UseClassSubtype: { order: 'asc' } }]
			}
		}
	},
	S62aToApplicants: {
		include: {
			Organisation: {
				include: {
					OrganisationToContact: {
						include: {
							Contact: {
								include: {
									Address: true
								}
							}
						}
					},
					Address: true
				}
			},
			Contact: {
				include: {
					Address: true
				}
			},
			Role: true
		}
	},
	LpaContact: {
		include: {
			Address: true
		}
	},
	SecondaryLpaContact: {
		include: {
			Address: true
		}
	},
	Inspectors: {
		include: { User: true },
		orderBy: { assignedDate: 'asc' }
	},
	WasteTypes: {
		include: { WasteType: true, VoidCapacityUnit: true, MaxAnnualThroughputUnit: true }
	},
	VehicleParking: {
		orderBy: { id: 'asc' }
	},
	CaseOfficer: true,
	PlanningOfficer: true,
	Reader: true,
	PreApplicationCase: {
		select: { id: true, reference: true }
	},
	// Every case that shares these details: the case itself and, for a connected application, the other case
	Cases: {
		select: { id: true, reference: true },
		orderBy: { reference: 'asc' }
	}
} as const satisfies Prisma.S62aSharedCaseDetailsInclude;

/**
 * The consistent select query that is used when generating
 * the view model for the case details page.
 */
export const S62A_VIEW_SELECT_INCLUDE = {
	S62aStatus: true,
	S62aDates: true,
	S62aFees: true,
	AssessorInspector: true,
	SharedDetails: {
		include: S62A_SHARED_DETAILS_VIEW_INCLUDE
	}
} as const satisfies Prisma.S62aCaseInclude;
