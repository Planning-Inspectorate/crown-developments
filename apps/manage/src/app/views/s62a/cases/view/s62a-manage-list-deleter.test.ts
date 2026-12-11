import { describe, it, mock, beforeEach } from 'node:test';
import assert from 'node:assert';
import { ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { S62aManageListDeleter } from './s62a-manage-list-deleter.ts';
import type { ManageService } from '../../../../service.js';

/** List items belong to the shared details of the case being edited */
const caseSharedDetails = { is: { Cases: { some: { id: 'case-1' } } } };

describe('S62aManageListDeleter', () => {
	let mockDb: any;
	let mockLogger: any;
	let mockService: ManageService;
	let deleter: S62aManageListDeleter;

	beforeEach(() => {
		mockDb = {
			s62aToApplicant: {
				deleteMany: mock.fn(async () => {}),
				findFirst: mock.fn(async () => null)
			},
			organisation: {
				findUnique: mock.fn(async () => ({ addressId: 'addr-123' })),
				delete: mock.fn(async () => {})
			},
			organisationToContact: {
				findMany: mock.fn(async () => [{ contactId: 'contact-1' }, { contactId: 'contact-2' }]),
				deleteMany: mock.fn(async () => {})
			},
			address: {
				delete: mock.fn(async () => {})
			},
			contact: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aCaseInspector: {
				deleteMany: mock.fn(async () => {})
			},
			s62aVehicleParking: {
				deleteMany: mock.fn(async () => {})
			},
			user: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aCaseWasteType: {
				deleteMany: mock.fn(async () => {})
			},
			s62aWasteType: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aWasteUnit: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aResidentialHousing: {
				deleteMany: mock.fn(async () => {})
			},
			s62aResidential: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aOccupancyType: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aUnitType: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aNonResidentialFloorspace: {
				deleteMany: mock.fn(async () => {})
			},
			s62aNonResidentialFloorspaceArea: {
				deleteMany: mock.fn(async () => {})
			},
			s62aNonResidential: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aUseClass: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aUseClassSubtype: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			s62aFloorspaceSet: {
				delete: mock.fn(async () => {}),
				deleteMany: mock.fn(async () => {})
			},
			$transaction: mock.fn(async (ops: any[]) => Promise.all(ops))
		};

		mockLogger = {
			warn: mock.fn(),
			info: mock.fn()
		};

		mockService = {
			db: mockDb,
			logger: mockLogger
		} as unknown as ManageService;

		deleter = new S62aManageListDeleter(mockService);
	});

	describe('deleteApplicantOrganisations', () => {
		it('deletes the link, organisation, address, and orphaned contacts when not referenced elsewhere', async () => {
			await deleter.deleteApplicantOrganisations('case-1', 'org-1');

			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aToApplicant.deleteMany.mock.calls[0].arguments[0], {
				where: { SharedDetails: caseSharedDetails, organisationId: 'org-1', roleId: ORGANISATION_ROLES_ID.APPLICANT }
			});

			assert.strictEqual(mockDb.s62aToApplicant.findFirst.mock.callCount(), 1);

			assert.strictEqual(mockDb.$transaction.mock.callCount(), 1);
			assert.strictEqual(mockDb.organisationToContact.deleteMany.mock.callCount(), 1);
			assert.strictEqual(mockDb.organisation.delete.mock.callCount(), 1);

			assert.strictEqual(mockDb.address.delete.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.address.delete.mock.calls[0].arguments[0], {
				where: { id: 'addr-123' }
			});

			assert.strictEqual(mockDb.contact.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.contact.deleteMany.mock.calls[0].arguments[0], {
				where: {
					id: { in: ['contact-1', 'contact-2'] },
					OrganisationToContact: { none: {} }
				}
			});
		});

		it('returns early and only deletes the case link if the organisation is still referenced elsewhere', async () => {
			mockDb.s62aToApplicant.findFirst = mock.fn(async () => ({ id: 'other-link' }));

			await deleter.deleteApplicantOrganisations('case-1', 'org-1');

			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 1);
			assert.strictEqual(mockDb.s62aToApplicant.findFirst.mock.callCount(), 1);

			assert.strictEqual(mockDb.organisation.findUnique.mock.callCount(), 0);
			assert.strictEqual(mockDb.$transaction.mock.callCount(), 0);
			assert.strictEqual(mockDb.address.delete.mock.callCount(), 0);
			assert.strictEqual(mockDb.contact.deleteMany.mock.callCount(), 0);
		});

		it('logs a warning and continues if address deletion fails', async () => {
			const testError = new Error('Address constraint failed');
			mockDb.address.delete = mock.fn(() => Promise.reject(testError));

			await deleter.deleteApplicantOrganisations('case-1', 'org-1');

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.strictEqual(mockLogger.warn.mock.calls[0].arguments[1], 'Unable to delete address record.');

			assert.strictEqual(mockDb.contact.deleteMany.mock.callCount(), 1);
		});

		it('logs a warning if the main cleanup block throws an error', async () => {
			const testError = new Error('Transaction failed');
			mockDb.$transaction = mock.fn(() => Promise.reject(testError));

			await deleter.deleteApplicantOrganisations('case-1', 'org-1');

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.strictEqual(
				mockLogger.warn.mock.calls[0].arguments[1],
				'Unable to delete Organisation record (may still be referenced)'
			);
		});
	});

	describe('deleteApplicantContactDetails', () => {
		it('deletes case-to-contact link, org-to-contact link, and attempts to delete contact', async () => {
			await deleter.deleteApplicantContactDetails('case-1', 'contact-1');

			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aToApplicant.deleteMany.mock.calls[0].arguments[0], {
				where: { SharedDetails: caseSharedDetails, contactId: 'contact-1', roleId: ORGANISATION_ROLES_ID.APPLICANT }
			});

			assert.strictEqual(mockDb.organisationToContact.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.organisationToContact.deleteMany.mock.calls[0].arguments[0], {
				where: {
					contactId: 'contact-1',
					Organisation: {
						S62aToApplicants: { some: { SharedDetails: caseSharedDetails, roleId: ORGANISATION_ROLES_ID.APPLICANT } }
					}
				}
			});

			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.contact.delete.mock.calls[0].arguments[0], {
				where: { id: 'contact-1' }
			});
		});

		it('logs a warning if contact deletion fails due to being referenced elsewhere', async () => {
			const testError = new Error('Foreign key constraint');
			mockDb.contact.delete = mock.fn(() => Promise.reject(testError));

			await deleter.deleteApplicantContactDetails('case-1', 'contact-1');

			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 1);

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.strictEqual(
				mockLogger.warn.mock.calls[0].arguments[1],
				'Unable to delete Contact record (may still be referenced)'
			);
		});
	});

	describe('deleteAgentContactDetails', () => {
		it('deletes org-to-contact link for agent and attempts to delete contact', async () => {
			await deleter.deleteAgentContactDetails('case-1', 'contact-1');

			assert.strictEqual(mockDb.organisationToContact.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.organisationToContact.deleteMany.mock.calls[0].arguments[0], {
				where: {
					contactId: 'contact-1',
					Organisation: {
						S62aToApplicants: { some: { SharedDetails: caseSharedDetails, roleId: ORGANISATION_ROLES_ID.AGENT } }
					}
				}
			});

			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.contact.delete.mock.calls[0].arguments[0], {
				where: { id: 'contact-1' }
			});
		});

		it('logs a warning if agent contact deletion fails', async () => {
			mockDb.contact.delete = mock.fn(() => Promise.reject(new Error('Constraint')));

			await deleter.deleteAgentContactDetails('case-1', 'contact-1');

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.strictEqual(
				mockLogger.warn.mock.calls[0].arguments[1],
				'Unable to delete Contact record (may still be referenced)'
			);
		});
	});

	describe('deleteAdditionalContact', () => {
		it('deletes the link (excluding applicant/agent roles) and attempts to delete the contact', async () => {
			await deleter.deleteAdditionalContact('case-1', 'contact-1');

			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aToApplicant.deleteMany.mock.calls[0].arguments[0], {
				where: {
					SharedDetails: caseSharedDetails,
					contactId: 'contact-1',
					roleId: {
						notIn: [ORGANISATION_ROLES_ID.APPLICANT, ORGANISATION_ROLES_ID.AGENT]
					}
				}
			});

			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.contact.delete.mock.calls[0].arguments[0], {
				where: { id: 'contact-1' }
			});
		});

		it('logs a warning if additional contact deletion fails', async () => {
			mockDb.contact.delete = mock.fn(() => Promise.reject(new Error('Constraint')));

			await deleter.deleteAdditionalContact('case-1', 'contact-1');

			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 1);

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.strictEqual(
				mockLogger.warn.mock.calls[0].arguments[1],
				'Unable to delete Additional Contact record (may still be referenced)'
			);
		});
	});

	describe('deleteVehicleParking', () => {
		it('deletes the vehicle parking row for the case', async () => {
			await deleter.deleteVehicleParking('case-1', 'vehicle-parking-1');

			assert.strictEqual(mockDb.s62aVehicleParking.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aVehicleParking.deleteMany.mock.calls[0].arguments[0], {
				where: { id: 'vehicle-parking-1', SharedDetails: caseSharedDetails }
			});
		});

		it('logs a warning if delete fails', async () => {
			const error = new Error('Foreign key constraint');
			mockDb.s62aVehicleParking.deleteMany = mock.fn(() => Promise.reject(error));

			await deleter.deleteVehicleParking('case-1', 'vehicle-parking-1');

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.deepStrictEqual(
				mockLogger.warn.mock.calls[0].arguments[1],
				'Unable to delete vehicle parking record (may still be referenced)'
			);
		});
	});

	describe('deleteCaseTeamInspector', () => {
		it('deletes the join row scoped to the case', async () => {
			await deleter.deleteCaseTeamInspector('case-1', 'inspector-row-1');

			assert.strictEqual(mockDb.s62aCaseInspector.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aCaseInspector.deleteMany.mock.calls[0].arguments[0], {
				where: { id: 'inspector-row-1', SharedDetails: caseSharedDetails }
			});
		});

		it('leaves the User record alone, as it is shared across cases', async () => {
			await deleter.deleteCaseTeamInspector('case-1', 'inspector-row-1');

			assert.strictEqual(mockDb.user.delete.mock.callCount(), 0);
			assert.strictEqual(mockDb.user.deleteMany.mock.callCount(), 0);
		});

		it('does not touch the applicant/agent join table', async () => {
			await deleter.deleteCaseTeamInspector('case-1', 'inspector-row-1');

			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 0);
			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 0);
		});
	});

	describe('deleteWasteType', () => {
		it('deletes the join row scoped to the case', async () => {
			await deleter.deleteWasteType('case-1', 'waste-row-1');

			assert.strictEqual(mockDb.s62aCaseWasteType.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aCaseWasteType.deleteMany.mock.calls[0].arguments[0], {
				where: { id: 'waste-row-1', SharedDetails: caseSharedDetails }
			});
		});

		it('leaves the waste type and unit lookups alone, as they are reference data', async () => {
			await deleter.deleteWasteType('case-1', 'waste-row-1');

			assert.strictEqual(mockDb.s62aWasteType?.delete?.mock.callCount() ?? 0, 0);
			assert.strictEqual(mockDb.s62aWasteUnit?.delete?.mock.callCount() ?? 0, 0);
		});

		it('does not touch the inspector or applicant join tables', async () => {
			await deleter.deleteWasteType('case-1', 'waste-row-1');

			assert.strictEqual(mockDb.s62aCaseInspector.deleteMany.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 0);
		});
	});

	describe('deleteResidentialHousing', () => {
		it('deletes the entry scoped to the case through its parent', async () => {
			await deleter.deleteResidentialHousing('case-1', 'housing-row-1');

			assert.strictEqual(mockDb.s62aResidentialHousing.deleteMany.mock.callCount(), 1);
			// Scoped via S62aResidential so a crafted URL cannot delete another case's row
			assert.deepStrictEqual(mockDb.s62aResidentialHousing.deleteMany.mock.calls[0].arguments[0], {
				where: { id: 'housing-row-1', S62aResidential: { SharedDetails: caseSharedDetails } }
			});
		});

		it('leaves the parent residential record alone, as it holds the tab booleans', async () => {
			await deleter.deleteResidentialHousing('case-1', 'housing-row-1');

			assert.strictEqual(mockDb.s62aResidential.delete.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aResidential.deleteMany.mock.callCount(), 0);
		});

		it('leaves the occupancy and unit type lookups alone, as they are reference data', async () => {
			await deleter.deleteResidentialHousing('case-1', 'housing-row-1');

			assert.strictEqual(mockDb.s62aOccupancyType.delete.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aUnitType.delete.mock.callCount(), 0);
		});

		it('does not touch the waste, inspector or applicant join tables', async () => {
			await deleter.deleteResidentialHousing('case-1', 'housing-row-1');

			assert.strictEqual(mockDb.s62aCaseWasteType.deleteMany.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aCaseInspector.deleteMany.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 0);
		});
	});
	describe('deleteNonResidentialFloorspace', () => {
		it('deletes the entry scoped to the case through its parent', async () => {
			await deleter.deleteNonResidentialFloorspace('case-1', 'floorspace-row-1');

			assert.strictEqual(mockDb.s62aNonResidentialFloorspace.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aNonResidentialFloorspace.deleteMany.mock.calls[0].arguments[0], {
				where: { id: 'floorspace-row-1', S62aNonResidential: { SharedDetails: caseSharedDetails } }
			});
		});

		it('deletes the area rows, scoped through the entry and the case', async () => {
			await deleter.deleteNonResidentialFloorspace('case-1', 'floorspace-row-1');

			assert.strictEqual(mockDb.s62aNonResidentialFloorspaceArea.deleteMany.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aNonResidentialFloorspaceArea.deleteMany.mock.calls[0].arguments[0], {
				where: { FloorspaceEntry: { id: 'floorspace-row-1', S62aNonResidential: { SharedDetails: caseSharedDetails } } }
			});
		});

		it('runs both deletes in one transaction, so a failure leaves neither half done', async () => {
			await deleter.deleteNonResidentialFloorspace('case-1', 'floorspace-row-1');

			assert.strictEqual(mockDb.$transaction.mock.callCount(), 1);
			assert.strictEqual(mockDb.$transaction.mock.calls[0].arguments[0].length, 2);
		});

		it('deletes the area rows before the entry, as the foreign key is NoAction', async () => {
			const order: string[] = [];
			mockDb.s62aNonResidentialFloorspaceArea.deleteMany = mock.fn(async () => {
				order.push('areas');
			});
			mockDb.s62aNonResidentialFloorspace.deleteMany = mock.fn(async () => {
				order.push('entry');
			});

			await deleter.deleteNonResidentialFloorspace('case-1', 'floorspace-row-1');

			assert.deepStrictEqual(order, ['areas', 'entry']);
		});

		it('leaves the parent non-residential record alone, as it holds the tab boolean', async () => {
			await deleter.deleteNonResidentialFloorspace('case-1', 'floorspace-row-1');

			assert.strictEqual(mockDb.s62aNonResidential.delete.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aNonResidential.deleteMany.mock.callCount(), 0);
		});

		it('leaves the use class, subtype and set lookups alone, as they are reference data', async () => {
			await deleter.deleteNonResidentialFloorspace('case-1', 'floorspace-row-1');

			assert.strictEqual(mockDb.s62aUseClass.delete.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aUseClassSubtype.delete.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aFloorspaceSet.delete.mock.callCount(), 0);
		});

		it('does not touch the housing, waste, inspector or applicant tables', async () => {
			await deleter.deleteNonResidentialFloorspace('case-1', 'floorspace-row-1');

			assert.strictEqual(mockDb.s62aResidentialHousing.deleteMany.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aCaseWasteType.deleteMany.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aCaseInspector.deleteMany.mock.callCount(), 0);
			assert.strictEqual(mockDb.s62aToApplicant.deleteMany.mock.callCount(), 0);
		});
	});
	describe('deleteGroupNameDetails', () => {
		beforeEach(() => {
			mockDb.s62aRepresentation = {
				update: mock.fn(async () => {})
			};
		});

		it('disconnects the contact from the representation and deletes the contact', async () => {
			await deleter.deleteGroupNameDetails('rep-ref-123', 'contact-1');

			assert.strictEqual(mockDb.s62aRepresentation.update.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.s62aRepresentation.update.mock.calls[0].arguments[0], {
				where: { reference: 'rep-ref-123' },
				data: {
					RepresentedContacts: { disconnect: { id: 'contact-1' } }
				}
			});

			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 1);
			assert.deepStrictEqual(mockDb.contact.delete.mock.calls[0].arguments[0], {
				where: { id: 'contact-1' }
			});
		});

		it('logs a warning if the contact deletion fails (due to other constraints)', async () => {
			const testError = new Error('Foreign key constraint on contact');
			mockDb.contact.delete = mock.fn(() => Promise.reject(testError));

			await deleter.deleteGroupNameDetails('rep-ref-123', 'contact-1');

			assert.strictEqual(mockDb.s62aRepresentation.update.mock.callCount(), 1);
			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 1);

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.strictEqual(
				mockLogger.warn.mock.calls[0].arguments[1],
				'Unable to delete Contact record (may still be referenced)'
			);
		});

		it('logs a warning and skips contact deletion if representation update fails', async () => {
			const testError = new Error('Record not found');
			mockDb.s62aRepresentation.update = mock.fn(() => Promise.reject(testError));

			await deleter.deleteGroupNameDetails('rep-ref-123', 'contact-1');

			assert.strictEqual(mockDb.s62aRepresentation.update.mock.callCount(), 1);
			assert.strictEqual(mockDb.contact.delete.mock.callCount(), 0);

			assert.strictEqual(mockLogger.warn.mock.callCount(), 1);
			assert.strictEqual(mockLogger.warn.mock.calls[0].arguments[1], 'Unable to remove contact from group details');
		});
	});
});
