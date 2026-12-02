import { isValidUuidFormat } from '@pins/crowndev-lib/util/uuid.ts';
import { isPreviewableMimeType } from '@pins/crowndev-lib/documents/preview.ts';
import { notFoundHandler } from '@pins/crowndev-lib/middleware/errors.ts';
import { fetchPublishedS62aApplication } from '@pins/crowndev-lib/util/applications.ts';
import { REPRESENTATION_STATUS_ID } from '@pins/crowndev-database/src/seed/data-static.ts';
import { bytesToUnit } from '@pins/crowndev-lib/util/numbers.ts';
import { mapMimeTypeToDisplayName } from '@pins/crowndev-lib/documents/view-model.js';
import { isValidUniqueReference } from '@pins/crowndev-lib/util/random-reference.js';
import { getStringParam } from '@pins/crowndev-lib/util/params.ts';
import { buildWrittenRepresentationsReadMorePage } from '@pins/crowndev-lib/written-representations/read-more/controller.ts';
import { areRepresentationsPublished, publicRepresentationWhere } from '@pins/crowndev-lib/util/representations.ts';
import type { Service } from '@pins/crowndev-lib/app/base-service.ts';
import type { AsyncRequestHandler } from '@planning-inspectorate/core/util';
import type { DocumentViewModel } from '@pins/crowndev-lib/documents/types.d.ts';
import type { Prisma } from '@pins/crowndev-database/src/client/client.ts';
import { tabText } from '../../view-model.ts';
import { getPublicFileName } from './public-document.ts';

const representationSelect = {
	id: true,
	reference: true,
	submittedDate: true,
	comment: true,
	commentRedacted: true,
	submittedByAgentOrgName: true,
	submittedForId: true,
	representedTypeId: true,
	representedGroupName: true,
	containsAttachments: true,
	distressingContentInRepresentation: true,
	SubmittedFor: { select: { displayName: true } },
	SubmittedByContact: { select: { firstName: true, lastName: true } },
	RepresentedContacts: { select: { orgName: true, firstName: true, lastName: true } },
	Category: { select: { displayName: true } },
	withholdName: true,
	Attachments: {
		where: { statusId: REPRESENTATION_STATUS_ID.ACCEPTED },
		select: {
			id: true,
			statusId: true,
			fileName: true,
			redactedBlobName: true,
			redactedFileName: true,
			size: true,
			mimeType: true
		}
	}
} satisfies Prisma.S62aRepresentationSelect;

/**
 * Render written representation read more page
 */
export function buildS62AWrittenRepresentationsReadMorePage({ db, logger }: Service): AsyncRequestHandler {
	return async (req, res) => {
		const id = getStringParam(req.params, 'applicationId');
		if (!isValidUuidFormat(id)) {
			return notFoundHandler(req, res);
		}

		const s62aCase = await fetchPublishedS62aApplication({
			id,
			db,
			args: {
				select: {
					reference: true,
					representationsPeriodStartDate: true,
					representationsPeriodEndDate: true,
					representationsPublishDate: true
				}
			}
		});

		if (!s62aCase) {
			return notFoundHandler(req, res);
		}

		const representationsPublishDate = s62aCase.representationsPublishDate;
		if (!areRepresentationsPublished(representationsPublishDate)) {
			return notFoundHandler(req, res);
		}

		const { reference } = s62aCase;

		const representationReference = req.params.representationReference;
		if (typeof representationReference !== 'string' || !isValidUniqueReference(representationReference)) {
			return notFoundHandler(req, res);
		}

		const representation = await db.s62aRepresentation.findUnique({
			where: {
				reference: representationReference,
				...publicRepresentationWhere(id)
			},
			select: representationSelect
		});

		if (!representation) {
			return notFoundHandler(req, res);
		}

		let documents: DocumentViewModel[] = [];
		if (representation.containsAttachments === true) {
			const documentsToFetch = representation.Attachments;

			if (documentsToFetch.length === 0) {
				logger.warn(
					{ representationReference, caseReference: reference, representationId: representation.id },
					'No documents found for the representation, but representation contains attachments'
				);
				documents = [];
			} else {
				documents = documentsToFetch.map((document) => ({
					id: document.id,
					name: getPublicFileName(document),
					fileName: document.fileName,
					fileType: document.mimeType,
					size: bytesToUnit(Number(document.size), 0),
					type: mapMimeTypeToDisplayName(document.mimeType),
					date: representation.submittedDate,
					caseId: id,
					caseReference: reference,
					representationId: representation.id,
					isPreview: isPreviewableMimeType(document.mimeType)
				}));
			}
		}

		return buildWrittenRepresentationsReadMorePage(
			s62aCase,
			representation,
			representationReference,
			false,
			documents,
			tabText,
			true
		)(req, res);
	};
}
