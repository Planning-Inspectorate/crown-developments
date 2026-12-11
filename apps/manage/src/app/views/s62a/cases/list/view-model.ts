import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { addressToViewModel } from '@pins/crowndev-lib/util/address.ts';
import { ORGANISATION_ROLES_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { insertWbr, formatStatusTag } from '@pins/crowndev-lib/util/string.ts';
import { flattenSharedDetails } from '@pins/crowndev-lib/util/s62a-shared-details.ts';

export interface S62ACaseView {
	id: string;
	createdDate: Date;
	reference: string;
	lpaName: string | undefined;
	applicationType?: string;
	applicationSubType?: string;
	applicantOrganisations: string[];
	location: string;
	type?: string;
	status?: string;
	withdrawnDate?: Date | null;
}

export const s62aCaseSelect = {
	id: true,
	createdDate: true,
	reference: true,
	Type: { select: { displayName: true } },
	S62aStatus: true,
	SharedDetails: {
		select: {
			Lpa: { select: { name: true } },
			description: true,
			S62aToApplicants: { include: { Organisation: { select: { name: true } } } },
			SecondaryLpa: true,
			SiteAddress: true,
			siteEasting: true,
			siteNorthing: true
		}
	}
} satisfies Prisma.S62aCaseSelect;

export type S62ACasePayload = Prisma.S62aCaseGetPayload<{
	select: typeof s62aCaseSelect;
}>;

export function s62aToViewModel(s62aCases: S62ACasePayload) {
	const s62aCase = flattenSharedDetails(s62aCases);
	const fields = {
		id: s62aCase.id,
		createdDate: s62aCase.createdDate,
		reference: s62aCase.reference,
		lpaName: s62aCase.Lpa?.name,
		status: formatStatusTag(s62aCase.S62aStatus?.displayName),
		type: s62aCase.Type?.displayName ?? undefined,
		applicantOrganisations:
			s62aCase.S62aToApplicants?.filter(
				(relation) =>
					relation.roleId === ORGANISATION_ROLES_ID.APPLICANT && typeof relation.Organisation?.name === 'string'
			).map((item) => item.Organisation!.name) ?? [],
		location: '',
		referenceLink:
			'<a class="govuk-link" href="/s62a/cases/' + s62aCase.id + '">' + insertWbr(s62aCase.reference) + '</a>'
	};
	if (s62aCase.SiteAddress) {
		const address = addressToViewModel(s62aCase.SiteAddress);
		fields.location = [
			address?.addressLine1,
			address?.addressLine2,
			address?.townCity,
			address?.county,
			address?.postcode
		]
			.filter(Boolean)
			.join(', ');
	} else if (s62aCase.siteEasting || s62aCase.siteNorthing) {
		fields.location = `Easting: ${s62aCase.siteEasting?.toString().padStart(6, '0') || '-'}\n`;
		fields.location += `Northing: ${s62aCase.siteNorthing?.toString().padStart(6, '0') || '-'}`;
	}

	return fields;
}
