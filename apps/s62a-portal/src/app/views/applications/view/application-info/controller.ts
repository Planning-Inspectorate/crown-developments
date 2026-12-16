import type { S62APortalService } from '#service';
import { buildTabTitle } from '@pins/crowndev-lib/util/page-title.ts';
import { fetchPublishedS62aApplication } from '@pins/crowndev-lib/util/applications.ts';
import { notFoundHandler } from '@planning-inspectorate/core/middleware';
import type { AsyncRequestHandler } from '@planning-inspectorate/core/util';
import { getStringParam } from '@pins/crowndev-lib/util/params.ts';
import { isValidUuidFormat } from '@pins/crowndev-lib/util/uuid.ts';
import { applicationLinks } from '@pins/crowndev-lib/util/shared-view-model.ts';
import {
	getAboutThisApplicationSectionItems,
	getDecisionSectionItems,
	getHearingSectionItems,
	getKeyDatesSectionItems
} from './section-items.ts';
import { getHaveYourSayDeadline, getHaveYourSayStatus } from '@pins/crowndev-lib/util/have-your-say.ts';
import { s62aCaseToViewModel, type S62aCaseWithRelations } from '../view-model.ts';
import { tabText } from '../view-model.ts';
import { buildApplicationStages } from './application-stage/controller.ts';
import { BannerBuilder } from '@pins/crowndev-lib/views/banner/banner-builder.ts';
import { buildPublishedWhere } from '../../list/search.ts';
import { getConnectedApplicationBannerLink } from './connected-application.ts';

export function buildApplicationInformationPage(service: S62APortalService): AsyncRequestHandler {
	const { db } = service;
	return async (req, res) => {
		const id = getStringParam(req.params, 'applicationId');

		if (!isValidUuidFormat(id)) {
			return notFoundHandler(req, res);
		}

		const s62aCase = await fetchPublishedS62aApplication({
			id,
			db,
			args: {
				include: {
					S62aDates: true,
					Type: true,
					DecisionOutcome: true,
					SharedDetails: {
						include: {
							Lpa: true,
							SecondaryLpa: true,
							S62aToApplicants: {
								include: {
									Organisation: true,
									Contact: true
								}
							},
							ApplicantType: true,
							SiteAddress: true,
							Procedure: true,
							S62aEvent: true,
							S62aSharedDates: true,
							// For a connected application (planning permission + LBC), the published cases sharing these details
							Cases: {
								where: buildPublishedWhere(new Date()),
								select: { id: true },
								orderBy: { reference: 'asc' }
							}
						}
					}
				}
			}
		});

		if (!s62aCase) {
			return notFoundHandler(req, res);
		}

		const haveYourSayPeriod = {
			start: s62aCase.representationsPeriodStartDate,
			end: s62aCase.representationsPeriodEndDate
		} as { start: Date; end: Date };
		const representationsPublishDate = s62aCase.representationsPublishDate as Date;

		// We cast here because we know it will include a S62aDates join
		const s62aFields = s62aCaseToViewModel(s62aCase as S62aCaseWithRelations);

		const applicationStatus = s62aFields.applicationStatus;
		const representationPublishDate = s62aCase.representationsPublishDate;

		const links = applicationLinks(
			id,
			haveYourSayPeriod,
			representationPublishDate,
			false,
			applicationStatus,
			tabText,
			true
		);

		const reference = s62aFields.reference;

		const stagesItems = buildApplicationStages(s62aCase as S62aCaseWithRelations);

		const contactEmail = s62aFields.isMajor ? service.majorContactEmail : service.nonMajorContactEmail;

		const bannerBuilder = new BannerBuilder();
		// We cast here because we know it will include the published cases sharing the details
		const { SharedDetails } = s62aCase as unknown as { SharedDetails: { Cases: { id: string }[] } };
		const connectedApplicationLink = getConnectedApplicationBannerLink({
			id: s62aCase.id,
			subTypeId: s62aCase.subTypeId,
			publishedCases: SharedDetails.Cases
		});
		if (connectedApplicationLink) {
			bannerBuilder.addLinkedCase(connectedApplicationLink);
		}

		return res.render('views/applications/view/application-info/view.njk', {
			pageCaption: reference,
			pageTitle: 'Application information',
			tabTitle: buildTabTitle('Application information', reference),
			applicationReference: reference,
			aboutThisApplicationSectionItems: getAboutThisApplicationSectionItems(s62aFields),
			keyDatesSectionItems: getKeyDatesSectionItems(s62aFields),
			hearingSectionItems: getHearingSectionItems(s62aFields),
			decisionSectionItems: getDecisionSectionItems(s62aFields),
			links,
			currentUrl: req.originalUrl,
			s62aFields,
			haveYourSayStatus: getHaveYourSayStatus(haveYourSayPeriod, representationsPublishDate),
			currentStage: stagesItems.getCurrentStage(),
			applicationStages: stagesItems.stages,
			haveYourSayDeadline: getHaveYourSayDeadline(haveYourSayPeriod),
			contactEmail,
			banner: bannerBuilder.build()
		});
	};
}
