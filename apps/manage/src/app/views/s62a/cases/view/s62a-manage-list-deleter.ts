import { ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import type { ManageService } from '#service';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';

/**
 * Matches the shared details of the case being edited. List items (applicants, inspectors,
 * parking, waste and so on) belong to the shared details rather than the case.
 */
function caseSharedDetails(caseId: string): Prisma.S62aSharedCaseDetailsScalarRelationFilter {
	return { is: { Cases: { some: { id: caseId } } } };
}

/**
 * Class that handles the deleting of complicated contacts / organisation joins.
 *
 * E.g. If you delete an organisation that has some contacts, we make sure
 * to break the joins and delete the contacts as well.
 *
 * If you want to delete just a contact linked to an agent org, we make sure
 * to break the links and delete the contact but keep the original organisation.
 */
export class S62aManageListDeleter {
	private db: ManageService['db'];
	private logger: ManageService['logger'];

	constructor(service: ManageService) {
		this.db = service.db;
		this.logger = service.logger;
	}

	/**
	 * Handles the deletion of the organisations and their contacts.
	 * Deletes the join, the organisation, the address, and then the contacts,
	 * in that order.
	 */
	public async deleteApplicantOrganisations(id: string, manageListItemId: string): Promise<void> {
		await this.db.s62aToApplicant.deleteMany({
			where: {
				SharedDetails: caseSharedDetails(id),
				organisationId: manageListItemId,
				roleId: ORGANISATION_ROLES_ID.APPLICANT
			}
		});

		try {
			const stillReferenced = await this.db.s62aToApplicant.findFirst({ where: { organisationId: manageListItemId } });
			if (stillReferenced) return;

			const organisation = await this.db.organisation.findUnique({
				where: { id: manageListItemId },
				select: { addressId: true }
			});

			const contacts = await this.db.organisationToContact.findMany({
				where: { organisationId: manageListItemId },
				select: { contactId: true }
			});

			await this.db.$transaction([
				this.db.organisationToContact.deleteMany({ where: { organisationId: manageListItemId } }),
				this.db.organisation.delete({ where: { id: manageListItemId } })
			]);

			if (organisation?.addressId) {
				await this.db.address
					.delete({ where: { id: organisation.addressId } })
					.catch((err) =>
						this.logger.warn(
							{ id, manageListItemId, addressId: organisation.addressId, err },
							'Unable to delete address record.'
						)
					);
			}

			const contactIds = contacts.map((c) => c.contactId);
			if (contactIds.length) {
				await this.db.contact
					.deleteMany({
						where: { id: { in: contactIds }, OrganisationToContact: { none: {} } }
					})
					.catch((err) =>
						this.logger.warn({ id, manageListItemId, err }, 'Unable to delete contact record linked to organisation.')
					);
			}
		} catch (error) {
			this.logger.warn(
				{ id, manageListItemId, err: error },
				'Unable to delete Organisation record (may still be referenced)'
			);
		}
	}

	/**
	 * Deletes the joins when an applicant contact is deleted. Handles both the scenarios where
	 * this item was a contact associated via an organisation, and where the contact was a direct
	 * association with the case.
	 *
	 * And then deletes the contact.
	 */
	public async deleteApplicantContactDetails(id: string, manageListItemId: string): Promise<void> {
		await this.db.s62aToApplicant.deleteMany({
			where: {
				SharedDetails: caseSharedDetails(id),
				contactId: manageListItemId,
				roleId: ORGANISATION_ROLES_ID.APPLICANT
			}
		});

		await this.db.organisationToContact.deleteMany({
			where: {
				contactId: manageListItemId,
				Organisation: {
					S62aToApplicants: { some: { SharedDetails: caseSharedDetails(id), roleId: ORGANISATION_ROLES_ID.APPLICANT } }
				}
			}
		});

		try {
			await this.db.contact.delete({ where: { id: manageListItemId } });
		} catch (error) {
			this.logger.warn(
				{ id, manageListItemId, err: error },
				'Unable to delete Contact record (may still be referenced)'
			);
		}
	}

	/**
	 * Handles the deletion of the agent contacts joins then contact. Simpler than others
	 * because agent contacts must be associated with a single organisation.
	 */
	public async deleteAgentContactDetails(id: string, manageListItemId: string): Promise<void> {
		await this.db.organisationToContact.deleteMany({
			where: {
				contactId: manageListItemId,
				Organisation: {
					S62aToApplicants: { some: { SharedDetails: caseSharedDetails(id), roleId: ORGANISATION_ROLES_ID.AGENT } }
				}
			}
		});

		try {
			await this.db.contact.delete({ where: { id: manageListItemId } });
		} catch (error) {
			this.logger.warn(
				{ id, manageListItemId, err: error },
				'Unable to delete Contact record (may still be referenced)'
			);
		}
	}

	/**
	 * Handles the deletion of additional contacts. Simpler than applicant/agent contacts
	 * because additional contacts are directly linked to the case without an intermediate Organisation.
	 */
	public async deleteAdditionalContact(id: string, manageListItemId: string): Promise<void> {
		await this.db.s62aToApplicant.deleteMany({
			where: {
				SharedDetails: caseSharedDetails(id),
				contactId: manageListItemId,
				roleId: {
					notIn: [ORGANISATION_ROLES_ID.APPLICANT, ORGANISATION_ROLES_ID.AGENT]
				}
			}
		});

		try {
			await this.db.contact.delete({ where: { id: manageListItemId } });
		} catch (error) {
			this.logger.warn(
				{ id, manageListItemId, err: error },
				'Unable to delete Additional Contact record (may still be referenced)'
			);
		}
	}

	/**
	 * Deletes a vehicle parking entry for the case.
	 */
	public async deleteVehicleParking(id: string, manageListItemId: string): Promise<void> {
		try {
			await this.db.s62aVehicleParking.deleteMany({
				where: { id: manageListItemId, SharedDetails: caseSharedDetails(id) }
			});
		} catch (error) {
			this.logger.warn(
				{ id, manageListItemId, err: error },
				'Unable to delete vehicle parking record (may still be referenced)'
			);
		}
	}

	/**
	 * Deletes a single inspector assignment.
	 */
	public async deleteCaseTeamInspector(id: string, manageListItemId: string): Promise<void> {
		await this.db.s62aCaseInspector.deleteMany({
			where: { id: manageListItemId, SharedDetails: caseSharedDetails(id) }
		});
	}

	/**
	 * Deletes a single waste type entry. The waste type and unit lookups are
	 * reference data and must survive.
	 */
	public async deleteWasteType(id: string, manageListItemId: string): Promise<void> {
		await this.db.s62aCaseWasteType.deleteMany({
			where: { id: manageListItemId, SharedDetails: caseSharedDetails(id) }
		});
	}

	/**
	 * Removes a housing entry. Scoped through the parent so a crafted URL can't
	 * delete another case's row.
	 */
	public async deleteResidentialHousing(s62aCaseId: string, id: string): Promise<void> {
		await this.db.s62aResidentialHousing.deleteMany({
			where: { id, S62aResidential: { SharedDetails: caseSharedDetails(s62aCaseId) } }
		});
	}

	/**
	 * Removes a floorspace entry and its area rows. Scoped through the parent so
	 * a crafted URL can't delete another case's row.
	 */
	public async deleteNonResidentialFloorspace(s62aCaseId: string, id: string): Promise<void> {
		await this.db.$transaction([
			this.db.s62aNonResidentialFloorspaceArea.deleteMany({
				where: { FloorspaceEntry: { id, S62aNonResidential: { SharedDetails: caseSharedDetails(s62aCaseId) } } }
			}),
			this.db.s62aNonResidentialFloorspace.deleteMany({
				where: { id, S62aNonResidential: { SharedDetails: caseSharedDetails(s62aCaseId) } }
			})
		]);
	}

	/**
	 * Removes a single contact from a representation's group members.
	 * Disconnects the join using the representation reference, then attempts to safely delete
	 * the contact if it is no longer referenced elsewhere.
	 */
	public async deleteGroupNameDetails(representationRef: string | null, id: string): Promise<void> {
		if (!representationRef) return;
		try {
			await this.db.s62aRepresentation.update({
				where: { reference: representationRef },
				data: {
					RepresentedContacts: { disconnect: { id } }
				}
			});

			try {
				await this.db.contact.delete({ where: { id } });
			} catch (error) {
				this.logger.warn(
					{ representationRef, id, err: error },
					'Unable to delete Contact record (may still be referenced)'
				);
			}
		} catch (error) {
			this.logger.warn({ representationRef, id, err: error }, 'Unable to remove contact from group details');
		}
	}
}
