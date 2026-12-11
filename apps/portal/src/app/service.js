import { Client } from '@microsoft/microsoft-graph-client';
import { DefaultAzureCredential } from '@azure/identity';
import { TokenCredentialAuthenticationProvider } from '@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials/index.js';
import { SharePointDrive } from '@pins/crowndev-sharepoint/src/sharepoint/drives/drives.js';
import { initCrownGovNotify } from '@pins/crowndev-lib/govnotify/crown/index.ts';
import { Service } from '@pins/crowndev-lib/app/base-service.ts';
import { publicAssetOptions } from '@pins/crowndev-lib/util/public-asset-options.ts';
import { ServiceBus } from '@pins/crowndev-lib/service-bus/service-bus.ts';
import { OdwPublisher } from '@pins/crowndev-lib/odw/odw-publisher.ts';
import { sharedMessageRegistry } from '@pins/crowndev-lib/odw/shared-message-registry.ts';

/**
 * This class encapsulates all the services and clients for the application
 */
export class PortalService extends Service {
	/**
	 * @type {import('./config-types.js').Config}
	 */
	#config;
	/**
	 * @type {import('@pins/crowndev-sharepoint/src/sharepoint/drives/drives.js').SharePointDrive}
	 */
	sharePointDrive;
	/**
	 * @type {import('@pins/crowndev-lib/govnotify/gov-notify-client.js').GovNotifyClient|null}
	 */
	notifyClient;
	/**
	 * @type {OdwPublisher<import('@pins/crowndev-lib/odw/shared-message-registry.ts').SharedMessageRegistry>}
	 */
	odwPublisher;

	/**
	 * @param {import('./config-types.js').Config} config
	 */
	constructor(config) {
		super(config);
		this.#config = config;

		const graphClient = Client.initWithMiddleware({
			authProvider: new TokenCredentialAuthenticationProvider(new DefaultAzureCredential(), {
				scopes: ['https://graph.microsoft.com/.default']
			})
		});

		this.sharePointDrive = new SharePointDrive(graphClient, config.sharePoint.driveId);
		this.notifyClient = initCrownGovNotify(config.govNotify, this.logger);
		this.odwPublisher = new OdwPublisher(
			config.serviceBus.odw.isLive ? new ServiceBus(config.serviceBus.odw.namespace) : null,
			this.logger,
			sharedMessageRegistry
		);
	}

	get appName() {
		return this.#config.appName;
	}

	get appHostname() {
		return this.#config.appHostname;
	}

	get cacheControl() {
		return publicAssetOptions(super.cacheControl ?? {});
	}

	get dynamicCacheControl() {
		return this.#config.dynamicCacheControl;
	}

	get contactEmail() {
		return this.#config.crownDevContactInfo?.email;
	}

	get isLive() {
		return this.#config.featureFlags?.isLive;
	}

	get googleAnalyticsId() {
		return this.#config.googleAnalyticsId;
	}

	get microsoftClarityId() {
		return this.#config.microsoftClarityId;
	}
}
