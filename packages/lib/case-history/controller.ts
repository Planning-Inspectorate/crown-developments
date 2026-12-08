import { notFoundHandler } from '../middleware/errors.ts';
import type { AsyncRequestHandler } from '@planning-inspectorate/core/util';
import { wrapPrismaError } from '@planning-inspectorate/core/util';
import {
	buildUserDisplayNameMap,
	type EntraGroupIds,
	getEntraGroupMembers,
	getUserDisplayName
} from '../util/entra-groups.ts';
import { createCaseHistoryViewModel } from './view-model.ts';
import { getPaginationParams, createPaginationParams } from '../views/pagination/pagination-utils.ts';
import { getStringParam } from '../util/params.ts';
import { getBaseUrl } from '../util/uuid.ts';

import type { AuditService } from '../audit/index.js';
import type { InitEntraClient } from '../graph/types.js';
import type { Logger } from 'pino';
import type { PrismaClient } from '@pins/crowndev-database/src/client/client.ts';

import { CASE_MODELS, type CaseDataModel } from '../util/types.ts';
import type { AuditTemplates } from '../audit/actions.ts';
import { SYSTEM_USER_ID } from '../audit/user.ts';
import { isDefined } from '../util/boolean.ts';

export interface CaseHistoryService {
	db: PrismaClient;
	logger: Logger;
	audit: AuditService;
	getEntraClient: InitEntraClient;
	entraGroupIds: EntraGroupIds;
}

export function buildViewCaseHistory(
	service: CaseHistoryService,
	dataModel: CaseDataModel,
	templates: AuditTemplates
): AsyncRequestHandler {
	const { db, audit, logger, getEntraClient } = service;
	const groupIds = service.entraGroupIds;

	const model = CASE_MODELS[dataModel];
	if (!model) throw new Error(`Unsupported data model: ${String(dataModel)}`);

	return async (req, res) => {
		const id = getStringParam(req.params, 'id');

		let caseRow;

		try {
			caseRow = await model.delegate(db).findUnique({
				select: {
					reference: true
				},
				where: { id }
			});

			if (!caseRow) {
				return notFoundHandler(req, res);
			}
		} catch (error: unknown) {
			wrapPrismaError({
				error,
				logger,
				message: 'fetching case for history',
				logParams: {}
			});
		}

		if (!caseRow) {
			return notFoundHandler(req, res);
		}

		const { pageSize, skipSize } = getPaginationParams(req);

		const [events, totalCount] = await Promise.all([
			audit.getAllForCase(id, dataModel, { take: pageSize, skip: skipSize }),
			audit.countForCase(id, dataModel)
		]);

		const paginationParams = createPaginationParams(req, totalCount);

		const groupMembers = await getEntraGroupMembers({
			logger,
			initClient: getEntraClient,
			session: req.session,
			groupIds
		});

		const userIds = events.map((event) => event.userId).filter(isDefined);

		const userMap = await buildUserDisplayNameMap(groupMembers, userIds, {
			logger,
			initClient: getEntraClient,
			session: req.session
		});

		const eventsWithUserNames = events.map((event) => ({
			...event,
			userName: event.userId === SYSTEM_USER_ID ? 'System' : getUserDisplayName(userMap, event.userId)
		}));

		const rows = createCaseHistoryViewModel(eventsWithUserNames, templates);

		return res.render('view.njk', {
			pageHeading: 'View application history',
			reference: caseRow.reference,
			backLinkUrl: `${getBaseUrl(req.baseUrl)}${id}`,
			backLinkText: 'Back to case details',
			rows,
			paginationParams,
			baseUrl: req.baseUrl + req.path,
			queryParams: req.query
		});
	};
}
