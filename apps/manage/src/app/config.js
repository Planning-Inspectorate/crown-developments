import path from 'node:path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from 'node:process';
import { parseSessionSecrets } from '@pins/crowndev-lib/util/session.ts';

/**
 * The environment names
 *
 * @type {Readonly<{PROD: string, DEV: string, TEST: string, TRAINING: string}>}
 */
export const ENVIRONMENT_NAME = Object.freeze({
	DEV: 'dev',
	TEST: 'test',
	TRAINING: 'training',
	PROD: 'prod'
});

// cache the config
/** @type {undefined|import('./config-types.js').Config} */
let config;

/**
 * @returns {import('./config-types.js').Config}
 */
export function loadConfig() {
	if (config) {
		return config;
	}
	// load configuration from .env file into process.env
	// prettier-ignore
	try { loadEnvFile() } catch { /* ignore errors here */ }

	// get values from the environment
	const {
		APP_HOSTNAME,
		PORTAL_HOSTNAME,
		S62A_PORTAL_HOSTNAME,
		AUTH_DISABLED,
		AZURE_CLIENT_ID, // required for SharePoint
		AZURE_CLIENT_SECRET, // required for SharePoint
		AZURE_TENANT_ID, // required for SharePoint
		AUTH_GROUP_APPLICATION_ACCESS,
		AZURE_AI_LANGUAGE_CATEGORIES,
		AZURE_AI_LANGUAGE_ENDPOINT,
		STATIC_CACHE_CONTROL_MAX_AGE,
		ENTRA_GROUP_CACHE_TTL,
		ENTRA_GROUP_ID_CASE_OFFICERS,
		ENTRA_GROUP_ID_INSPECTORS,
		ENTRA_GROUP_ID_S62A_INSPECTORS,
		ENTRA_GROUP_ID_S62A_READERS,
		ENTRA_GROUP_ID_S62A_PLANNING_OFFICERS,
		GIT_SHA,
		LOG_LEVEL,
		PORT,
		NODE_ENV,
		ODW_SERVICE_BUS_DISABLED,
		ODW_SERVICE_BUS_ENDPOINT,
		REDIS_CONNECTION_STRING,
		SESSION_SECRETS,
		SQL_CONNECTION_STRING,
		SHAREPOINT_DISABLED,
		SHAREPOINT_DRIVE_ID,
		SHAREPOINT_ROOT_ID,
		SHAREPOINT_CASE_TEMPLATE_ID,
		GOV_NOTIFY_DISABLED,
		GOV_NOTIFY_API_KEY,
		GOV_NOTIFY_WEBHOOK_TOKEN,
		GOV_NOTIFY_TEST_TEMPLATE_ID,
		GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
		GOV_NOTIFY_ACK_REP_TEMPLATE_ID,
		GOV_NOTIFY_LPA_QNR_TEMPLATE_ID,
		GOV_NOTIFY_APP_REC_WITH_FEE_TEMPLATE_ID,
		GOV_NOTIFY_APP_REC_WITHOUT_FEE_TEMPLATE_ID,
		GOV_NOTIFY_APP_NOT_NAT_IMP_TEMPLATE_ID,
		GOV_NOTIFY_LPA_QUEST_SENT_TEMPLATE_ID,
		S62A_GOV_NOTIFY_DISABLED,
		S62A_GOV_NOTIFY_API_KEY,
		S62A_GOV_NOTIFY_TEST_TEMPLATE_ID,
		S62A_GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
		S62A_GOV_NOTIFY_PRE_ACK_PRE_APP_TEMPLATE_ID,
		S62A_GOV_NOTIFY_ACK_PRE_APP_TEMPLATE_ID,
		S62A_GOV_NOTIFY_APP_DECISION_TEMPLATE_ID,
		S62A_GOV_NOTIFY_LPA_DECISION_TEMPLATE_ID,
		S62A_GOV_NOTIFY_REP_PUBLISHED_TEMPLATE_ID,
		S62A_GOV_NOTIFY_REPRESENTATIONS_TOKEN,
		S62A_GOV_NOTIFY_APPLICATION_RECEIVED_FEE_TEMPLATE_ID,
		S62A_GOV_NOTIFY_APPLICATION_RECEIVED_NO_FEE_TEMPLATE_ID,
		S62A_GOV_NOTIFY_IP_DECISION_TEMPLATE_ID,
		S62A_GOV_NOTIFY_HEARING_PRINCIPAL_PARTIES_TEMPLATE_ID,
		S62A_GOV_NOTIFY_HEARING_OTHER_PARTIES_TEMPLATE_ID,
		S62A_GOV_NOTIFY_SITE_VISIT_ACCESS_REQUIRED_TEMPLATE_ID,
		S62A_GOV_NOTIFY_SITE_VISIT_UNACCOMPANIED_TEMPLATE_ID,
		FEATURE_FLAG_S62A_MANAGE_NOT_LIVE,
		FEATURE_FLAG_S62A_PORTAL_NOT_LIVE,
		FEATURE_FLAG_S62A_NOTIFY_CALL_BACK_NOT_LIVE,
		FEATURE_FLAG_CASE_NOTES_NOT_LIVE,
		FEATURE_FLAG_AUDIT_NOT_LIVE,
		FEATURE_FLAG_RETRY_NOT_LIVE,
		FEATURE_FLAG_SNOW_MODE,
		BLOB_STORE_DISABLED,
		BLOB_STORE_HOST,
		BLOB_STORE_CONTAINER,
		BLOB_STORE_CONNECTION_STRING,
		S62A_MAJOR_CONTACT_EMAIL,
		S62A_NON_MAJOR_CONTACT_EMAIL
	} = process.env;

	const buildConfig = loadBuildConfig();

	// Express-session can take an array of secrets to use
	// It assigns [0] but considers any valid
	const secrets = parseSessionSecrets(SESSION_SECRETS);

	let httpPort = 8090;
	if (PORT) {
		// PORT is set by App Service
		const port = parseInt(PORT);
		if (isNaN(port)) {
			throw new Error('PORT must be an integer');
		}
		httpPort = port;
	}

	const isProduction = NODE_ENV === 'production';

	const authDisabled = AUTH_DISABLED === 'true' && !isProduction;
	if (!authDisabled) {
		const props = {
			AZURE_CLIENT_ID,
			AZURE_CLIENT_SECRET,
			AUTH_GROUP_APPLICATION_ACCESS,
			AZURE_TENANT_ID,
			ENTRA_GROUP_ID_CASE_OFFICERS,
			ENTRA_GROUP_ID_INSPECTORS,
			ENTRA_GROUP_ID_S62A_INSPECTORS,
			ENTRA_GROUP_ID_S62A_READERS,
			ENTRA_GROUP_ID_S62A_PLANNING_OFFICERS
		};
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}
	}

	const sharePointDisabled = authDisabled || SHAREPOINT_DISABLED === 'true';
	if (!sharePointDisabled) {
		const props = { SHAREPOINT_DRIVE_ID, SHAREPOINT_ROOT_ID, SHAREPOINT_CASE_TEMPLATE_ID };
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}
	}

	const govNotifyDisabled = GOV_NOTIFY_DISABLED === 'true';
	const isRetryLive = FEATURE_FLAG_RETRY_NOT_LIVE !== 'true';
	if (!govNotifyDisabled) {
		const props = {
			GOV_NOTIFY_API_KEY,
			GOV_NOTIFY_WEBHOOK_TOKEN,
			GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
			GOV_NOTIFY_ACK_REP_TEMPLATE_ID,
			GOV_NOTIFY_LPA_QNR_TEMPLATE_ID,
			GOV_NOTIFY_APP_REC_WITH_FEE_TEMPLATE_ID,
			GOV_NOTIFY_APP_REC_WITHOUT_FEE_TEMPLATE_ID,
			GOV_NOTIFY_APP_NOT_NAT_IMP_TEMPLATE_ID,
			GOV_NOTIFY_LPA_QUEST_SENT_TEMPLATE_ID
		};
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}
	}

	const s62aGovNotifyDisabled = S62A_GOV_NOTIFY_DISABLED === 'true';
	if (!s62aGovNotifyDisabled) {
		const props = {
			S62A_GOV_NOTIFY_API_KEY,
			S62A_GOV_NOTIFY_REPRESENTATIONS_TOKEN,
			S62A_GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
			S62A_GOV_NOTIFY_PRE_ACK_PRE_APP_TEMPLATE_ID,
			S62A_GOV_NOTIFY_ACK_PRE_APP_TEMPLATE_ID,
			S62A_GOV_NOTIFY_APP_DECISION_TEMPLATE_ID,
			S62A_GOV_NOTIFY_LPA_DECISION_TEMPLATE_ID,
			S62A_GOV_NOTIFY_REP_PUBLISHED_TEMPLATE_ID,
			S62A_GOV_NOTIFY_APPLICATION_RECEIVED_FEE_TEMPLATE_ID,
			S62A_GOV_NOTIFY_APPLICATION_RECEIVED_NO_FEE_TEMPLATE_ID,
			S62A_GOV_NOTIFY_IP_DECISION_TEMPLATE_ID,
			S62A_GOV_NOTIFY_HEARING_PRINCIPAL_PARTIES_TEMPLATE_ID,
			S62A_GOV_NOTIFY_HEARING_OTHER_PARTIES_TEMPLATE_ID,
			S62A_GOV_NOTIFY_SITE_VISIT_ACCESS_REQUIRED_TEMPLATE_ID,
			S62A_GOV_NOTIFY_SITE_VISIT_UNACCOMPANIED_TEMPLATE_ID
		};
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}
	}

	const protocol = APP_HOSTNAME?.startsWith('localhost') ? 'http://' : 'https://';

	if (!SQL_CONNECTION_STRING) {
		throw new Error('SQL_CONNECTION_STRING is required');
	}

	// Blob store is used for S62A files
	const blobStoreDisabled = BLOB_STORE_DISABLED === 'true';
	if (!blobStoreDisabled) {
		const props = {
			BLOB_STORE_HOST,
			BLOB_STORE_CONTAINER
		};
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}

		if (NODE_ENV === 'production' && BLOB_STORE_CONNECTION_STRING) {
			throw new Error('BLOB_STORE_CONNECTION_STRING must only be used for local development');
		}
	}

	// Service bus
	const odwServiceBusDisabled = ODW_SERVICE_BUS_DISABLED === 'true';
	if (!odwServiceBusDisabled) {
		const props = {
			ODW_SERVICE_BUS_ENDPOINT
		};
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}
	}

	config = {
		appName: 'manage',
		appHostname: APP_HOSTNAME,
		portalBaseUrl: PORTAL_HOSTNAME,
		s62aPortalBaseUrl: S62A_PORTAL_HOSTNAME,
		auth: {
			authority: `https://login.microsoftonline.com/${AZURE_TENANT_ID}`,
			clientId: AZURE_CLIENT_ID,
			clientSecret: AZURE_CLIENT_SECRET,
			disabled: authDisabled,
			groups: {
				applicationAccess: AUTH_GROUP_APPLICATION_ACCESS
			},
			redirectUri: `${protocol}${APP_HOSTNAME}/auth/redirect`,
			signoutUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/logout',
			tokenScopes: [
				'user.read',
				'User.ReadBasic.All', // for group membership displayName
				'GroupMember.Read.All', // for group memberships
				'Sites.ReadWrite.All' // for sharepoint sites
			]
		},
		azureLanguage: {
			categories: AZURE_AI_LANGUAGE_CATEGORIES,
			endpoint: AZURE_AI_LANGUAGE_ENDPOINT
		},
		blobStore: {
			disabled: BLOB_STORE_DISABLED === 'true',
			host: BLOB_STORE_HOST || '',
			container: BLOB_STORE_CONTAINER || '',
			connectionString: BLOB_STORE_CONNECTION_STRING || ''
		},
		cacheControl: {
			maxAge: STATIC_CACHE_CONTROL_MAX_AGE || '30d'
		},
		database: {
			connectionString: SQL_CONNECTION_STRING
		},
		entra: {
			// in minutes
			cacheTtl: parseInt(ENTRA_GROUP_CACHE_TTL || 15),
			groupIds: {
				caseOfficers: ENTRA_GROUP_ID_CASE_OFFICERS,
				inspectors: ENTRA_GROUP_ID_INSPECTORS,
				s62aInspectors: ENTRA_GROUP_ID_S62A_INSPECTORS,
				s62aReaders: ENTRA_GROUP_ID_S62A_READERS,
				s62aPlanningOfficers: ENTRA_GROUP_ID_S62A_PLANNING_OFFICERS
			}
		},
		featureFlags: {
			// Needed so that we can develop the changes to 'Manage' without interfering with 'Crown Developments' in general.
			isS62ALive: FEATURE_FLAG_S62A_MANAGE_NOT_LIVE !== 'true',
			// Publishing S62A cases/documents only makes sense once the S62A portal is live
			isS62APortalLive: FEATURE_FLAG_S62A_PORTAL_NOT_LIVE !== 'true',
			isCaseNotesLive: FEATURE_FLAG_CASE_NOTES_NOT_LIVE !== 'true',
			isAuditLive: FEATURE_FLAG_AUDIT_NOT_LIVE !== 'true',
			isRetryLive,
			isS62aNotifyCallBackEnabled: FEATURE_FLAG_S62A_NOTIFY_CALL_BACK_NOT_LIVE !== 'true',
			isSnowModeLive: FEATURE_FLAG_SNOW_MODE === 'true'
		},
		gitSha: GIT_SHA,
		// the log level to use
		logLevel: LOG_LEVEL || 'info',
		NODE_ENV: NODE_ENV || 'development',
		// the HTTP port to listen on
		httpPort: httpPort,
		// the src directory
		srcDir: buildConfig.srcDir,
		session: {
			redisPrefix: 'manage:',
			redis: REDIS_CONNECTION_STRING,
			secret: secrets
		},
		sharePoint: {
			disabled: sharePointDisabled,
			driveId: SHAREPOINT_DRIVE_ID,
			rootId: SHAREPOINT_ROOT_ID,
			caseTemplateId: SHAREPOINT_CASE_TEMPLATE_ID
		},
		// the static directory to serve assets from (images, css, etc..)
		staticDir: buildConfig.staticDir,
		govNotify: {
			disabled: govNotifyDisabled,
			apiKey: GOV_NOTIFY_API_KEY,
			webHookToken: GOV_NOTIFY_WEBHOOK_TOKEN,
			templateIds: {
				test: GOV_NOTIFY_TEST_TEMPLATE_ID,
				acknowledgePreNotification: GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
				acknowledgementOfRepresentation: GOV_NOTIFY_ACK_REP_TEMPLATE_ID,
				lpaAcknowledgeReceiptOfQuestionnaire: GOV_NOTIFY_LPA_QNR_TEMPLATE_ID,
				applicationReceivedDateWithFee: GOV_NOTIFY_APP_REC_WITH_FEE_TEMPLATE_ID,
				applicationReceivedDateWithoutFee: GOV_NOTIFY_APP_REC_WITHOUT_FEE_TEMPLATE_ID,
				applicationNotOfNationalImportance: GOV_NOTIFY_APP_NOT_NAT_IMP_TEMPLATE_ID,
				lpaQuestionnaireSentNotification: GOV_NOTIFY_LPA_QUEST_SENT_TEMPLATE_ID
			},
			retryConfig: {
				enabled: isRetryLive
			}
		},
		s62aGovNotify: {
			disabled: s62aGovNotifyDisabled,
			apiKey: S62A_GOV_NOTIFY_API_KEY,
			webHookToken: GOV_NOTIFY_WEBHOOK_TOKEN, // Note: same as Crown
			templateIds: {
				test: S62A_GOV_NOTIFY_TEST_TEMPLATE_ID,
				acknowledgePreNotification: S62A_GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
				acknowledgePreNotificationPreApplication: S62A_GOV_NOTIFY_PRE_ACK_PRE_APP_TEMPLATE_ID,
				acknowledgePreApplication: S62A_GOV_NOTIFY_ACK_PRE_APP_TEMPLATE_ID,
				applicantDecision: S62A_GOV_NOTIFY_APP_DECISION_TEMPLATE_ID,
				lpaDecision: S62A_GOV_NOTIFY_LPA_DECISION_TEMPLATE_ID,
				representationPublished: S62A_GOV_NOTIFY_REP_PUBLISHED_TEMPLATE_ID,
				acknowledgementOfApplicationReceivedFee: S62A_GOV_NOTIFY_APPLICATION_RECEIVED_FEE_TEMPLATE_ID,
				acknowledgementOfApplicationReceivedNoFee: S62A_GOV_NOTIFY_APPLICATION_RECEIVED_NO_FEE_TEMPLATE_ID,
				interestedPartyDecision: S62A_GOV_NOTIFY_IP_DECISION_TEMPLATE_ID,
				hearingPrincipalParties: S62A_GOV_NOTIFY_HEARING_PRINCIPAL_PARTIES_TEMPLATE_ID,
				hearingOtherParties: S62A_GOV_NOTIFY_HEARING_OTHER_PARTIES_TEMPLATE_ID,
				siteVisitAccessRequired: S62A_GOV_NOTIFY_SITE_VISIT_ACCESS_REQUIRED_TEMPLATE_ID,
				siteVisitUnaccompanied: S62A_GOV_NOTIFY_SITE_VISIT_UNACCOMPANIED_TEMPLATE_ID
			},
			retryConfig: {
				enabled: isRetryLive // Note: same as Crown
			},
			representationsToken: S62A_GOV_NOTIFY_REPRESENTATIONS_TOKEN
		},
		s62aDevContactInfo: {
			majorEmail: S62A_MAJOR_CONTACT_EMAIL,
			nonMajorEmail: S62A_NON_MAJOR_CONTACT_EMAIL
		},
		serviceBus: {
			odw: {
				isLive: ODW_SERVICE_BUS_DISABLED !== 'true',
				namespace: ODW_SERVICE_BUS_ENDPOINT
			}
		}
	};

	return config;
}

/**
 * Config required for the build script
 * @returns {{srcDir: string, staticDir: string}}
 */
export function loadBuildConfig() {
	// get the file path for the directory this file is in
	const dirname = path.dirname(fileURLToPath(import.meta.url));
	// get the file path for the src directory
	const srcDir = path.join(dirname, '..');
	// get the file path for the .static directory
	const staticDir = path.join(srcDir, '.static');

	return {
		srcDir,
		staticDir
	};
}

/**
 * Load the environment the application is running in. The value should be
 * one of the ENVIRONMENT_NAME values defined at the top of the file, and matches
 * the environment variable in the infrastructure code.
 *
 * @returns {string}
 */
export function loadEnvironmentConfig() {
	// load configuration from .env file into process.env
	// prettier-ignore
	try { loadEnvFile() } catch { /* ignore errors here */ }

	// get values from the environment
	const { ENVIRONMENT } = process.env;

	if (!ENVIRONMENT) {
		throw new Error('ENVIRONMENT is required');
	}

	if (!Object.values(ENVIRONMENT_NAME).includes(ENVIRONMENT)) {
		throw new Error(`ENVIRONMENT must be one of: ${Object.values(ENVIRONMENT_NAME)}`);
	}

	return ENVIRONMENT;
}
