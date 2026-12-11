import path from 'node:path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from 'node:process';
import { parseSessionSecrets } from '@pins/crowndev-lib/util/session.ts';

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
	try {
		loadEnvFile();
	} catch {
		/* ignore errors here */
	}

	// get values from the environment
	const {
		APP_HOSTNAME,
		AZURE_CLIENT_ID, // required for SharePoint
		AZURE_CLIENT_SECRET, // required for SharePoint
		AZURE_TENANT_ID, // required for SharePoint
		STATIC_CACHE_CONTROL_MAX_AGE,
		DYNAMIC_CACHE_CONTROL_ENABLED,
		DYNAMIC_CACHE_CONTROL_MAX_AGE,
		FEATURE_FLAG_PORTAL_NOT_LIVE,
		FEATURE_FLAG_RETRY_NOT_LIVE,
		GIT_SHA,
		GOOGLE_ANALYTICS_ID,
		MICROSOFT_CLARITY_ID,
		LOG_LEVEL,
		PORT,
		NODE_ENV,
		ODW_SERVICE_BUS_DISABLED,
		ODW_SERVICE_BUS_ENDPOINT,
		REDIS_CONNECTION_STRING,
		SESSION_SECRETS,
		SHAREPOINT_DISABLED,
		SHAREPOINT_DRIVE_ID,
		SQL_CONNECTION_STRING,
		GOV_NOTIFY_DISABLED,
		GOV_NOTIFY_API_KEY,
		GOV_NOTIFY_TEST_TEMPLATE_ID,
		GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
		GOV_NOTIFY_ACK_REP_TEMPLATE_ID,
		CROWN_DEV_CONTACT_EMAIL
	} = process.env;

	const buildConfig = loadBuildConfig();

	const secrets = parseSessionSecrets(SESSION_SECRETS);

	let httpPort = 8080;
	if (PORT) {
		const port = parseInt(PORT);
		if (isNaN(port)) {
			throw new Error('PORT must be an integer');
		}
		httpPort = port;
	}

	const govNotifyDisabled = GOV_NOTIFY_DISABLED === 'true';
	const isRetryLive = FEATURE_FLAG_RETRY_NOT_LIVE !== 'true';
	if (!govNotifyDisabled) {
		const props = {
			GOV_NOTIFY_API_KEY,
			GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
			GOV_NOTIFY_ACK_REP_TEMPLATE_ID
		};
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}
	}

	const sharePointDisabled = SHAREPOINT_DISABLED === 'true';
	if (!sharePointDisabled) {
		const props = { SHAREPOINT_DRIVE_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_TENANT_ID };
		for (const [k, v] of Object.entries(props)) {
			if (v === undefined || v === '') {
				throw new Error(k + ' must be a non-empty string');
			}
		}
	}

	const odwServiceBusDisabled = ODW_SERVICE_BUS_DISABLED === 'true';
	if (!odwServiceBusDisabled && !ODW_SERVICE_BUS_ENDPOINT) {
		throw new Error('ODW_SERVICE_BUS_ENDPOINT must be a non-empty string');
	}

	if (!SQL_CONNECTION_STRING) {
		throw new Error('SQL_CONNECTION_STRING is required');
	}

	if (!APP_HOSTNAME) {
		throw new Error('APP_HOSTNAME is required');
	}

	config = {
		appName: 'portal',
		appHostname: APP_HOSTNAME,
		cacheControl: {
			maxAge: STATIC_CACHE_CONTROL_MAX_AGE || '30d'
		},
		dynamicCacheControl: {
			// by default, dynamic cache control is disabled
			enabled: DYNAMIC_CACHE_CONTROL_ENABLED === 'true',
			maxAge: DYNAMIC_CACHE_CONTROL_MAX_AGE || 600 // 10 minutes in seconds
		},
		database: {
			connectionString: SQL_CONNECTION_STRING
		},
		featureFlags: {
			// by default with no feature flag set, the portal is live
			isLive: FEATURE_FLAG_PORTAL_NOT_LIVE !== 'true',
			isRetryLive
		},
		gitSha: GIT_SHA,
		googleAnalyticsId: GOOGLE_ANALYTICS_ID,
		microsoftClarityId: MICROSOFT_CLARITY_ID,
		// the log level to use
		logLevel: LOG_LEVEL || 'info',
		NODE_ENV: NODE_ENV || 'development',
		// the HTTP port to listen on
		httpPort: httpPort,
		// the src directory
		srcDir: buildConfig.srcDir,
		session: {
			redisPrefix: 'portal:',
			redis: REDIS_CONNECTION_STRING,
			secret: secrets
		},
		// the static directory to serve assets from (images, css, etc..)
		staticDir: buildConfig.staticDir,
		govNotify: {
			disabled: govNotifyDisabled,
			apiKey: GOV_NOTIFY_API_KEY,
			templateIds: {
				test: GOV_NOTIFY_TEST_TEMPLATE_ID,
				acknowledgePreNotification: GOV_NOTIFY_PRE_ACK_TEMPLATE_ID,
				acknowledgementOfRepresentation: GOV_NOTIFY_ACK_REP_TEMPLATE_ID
			},
			retryConfig: {
				enabled: isRetryLive
			}
		},
		crownDevContactInfo: {
			email: CROWN_DEV_CONTACT_EMAIL
		},
		sharePoint: {
			disabled: sharePointDisabled,
			driveId: SHAREPOINT_DRIVE_ID
		},
		serviceBus: {
			odw: {
				isLive: !odwServiceBusDisabled,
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
