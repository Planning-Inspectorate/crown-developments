module "app_manage" {
  #checkov:skip=CKV_TF_1: Use of commit hash are not required for our Terraform modules
  source = "github.com/Planning-Inspectorate/infrastructure-modules.git//modules/node-app-service?ref=1.57"

  resource_group_name = azurerm_resource_group.primary.name
  location            = module.primary_region.location

  # naming
  app_name        = "manage"
  resource_suffix = var.environment
  service_name    = local.service_name

  tags = merge(
    local.tags,
    var.environment == "prod" ? local.resource_tags["linux_web_app_manage"] : {}
  )

  # service plan & scaling
  app_service_plan_id                  = azurerm_service_plan.apps.id
  app_service_plan_resource_group_name = azurerm_resource_group.primary.name
  worker_count                         = 1 # don't need to scale this app

  # container
  container_registry_name = var.tooling_config.container_registry_name
  container_registry_rg   = var.tooling_config.container_registry_rg
  image_name              = "crown/manage"

  # networking
  app_service_private_dns_zone_id = data.azurerm_private_dns_zone.app_service.id
  inbound_vnet_connectivity       = var.apps_config.private_endpoint_enabled
  integration_subnet_id           = azurerm_subnet.apps.id
  endpoint_subnet_id              = azurerm_subnet.main.id
  outbound_vnet_connectivity      = true
  # public access via Front Door
  front_door_restriction = true
  public_network_access  = true

  # monitoring
  action_group_ids                  = local.action_group_ids
  log_analytics_workspace_id        = azurerm_log_analytics_workspace.main.id
  monitoring_alerts_enabled         = var.alerts_enabled
  health_check_path                 = "/health"
  health_check_eviction_time_in_min = var.health_check_eviction_time_in_min

  app_settings = {
    APPLICATIONINSIGHTS_CONNECTION_STRING      = local.key_vault_refs["app-insights-connection-string"]
    ApplicationInsightsAgent_EXTENSION_VERSION = "~3"
    NODE_ENV                                   = var.apps_config.node_environment
    ENVIRONMENT                                = var.environment

    APP_HOSTNAME                          = var.web_domains.manage
    PORTAL_HOSTNAME                       = "https://${var.web_domains.portal}"
    S62A_PORTAL_HOSTNAME                  = "https://${var.web_domains.s62a_portal}"
    AZURE_CLIENT_ID                       = var.apps_config.auth.client_id
    AZURE_CLIENT_SECRET                   = local.key_vault_refs["crown-client-secret"]
    AUTH_GROUP_APPLICATION_ACCESS         = var.apps_config.auth.group_application_access
    AZURE_TENANT_ID                       = data.azurerm_client_config.current.tenant_id
    ENTRA_GROUP_ID_CASE_OFFICERS          = var.apps_config.entra.group_ids.case_officers
    ENTRA_GROUP_ID_INSPECTORS             = var.apps_config.entra.group_ids.inspectors
    ENTRA_GROUP_ID_S62A_INSPECTORS        = var.apps_config.entra.group_ids.s62a_inspectors
    ENTRA_GROUP_ID_S62A_READERS           = var.apps_config.entra.group_ids.s62a_readers
    ENTRA_GROUP_ID_S62A_PLANNING_OFFICERS = var.apps_config.entra.group_ids.planning_officers

    #Sharepoint
    SHAREPOINT_DISABLED         = var.apps_config.sharepoint.disabled
    SHAREPOINT_DRIVE_ID         = local.key_vault_refs["crown-sharepoint-drive-id"]
    SHAREPOINT_ROOT_ID          = local.key_vault_refs["crown-sharepoint-root-id"]
    SHAREPOINT_CASE_TEMPLATE_ID = local.key_vault_refs["crown-sharepoint-template-folder-id"]

    # logging
    LOG_LEVEL = var.apps_config.logging.level

    # database connection
    SQL_CONNECTION_STRING = local.key_vault_refs["sql-app-connection-string"]

    # sessions
    REDIS_CONNECTION_STRING = local.key_vault_refs["redis-connection-string"]
    SESSION_SECRETS         = local.key_vault_refs["manage-session-secrets"]

    #Auth
    MICROSOFT_PROVIDER_AUTHENTICATION_SECRET = local.key_vault_refs["microsoft-provider-authentication-secret"]
    WEBSITE_AUTH_AAD_ALLOWED_TENANTS         = data.azurerm_client_config.current.tenant_id

    # gov notify
    GOV_NOTIFY_DISABLED                        = var.apps_config.gov_notify.disabled
    GOV_NOTIFY_API_KEY                         = local.key_vault_refs["crown-gov-notify-api-key"]
    GOV_NOTIFY_WEBHOOK_TOKEN                   = local.key_vault_refs["crown-gov-notify-webhook-token"]
    GOV_NOTIFY_TEST_TEMPLATE_ID                = var.apps_config.gov_notify.templates.test_template_id
    GOV_NOTIFY_PRE_ACK_TEMPLATE_ID             = var.apps_config.gov_notify.templates.pre_ack_template_id
    GOV_NOTIFY_ACK_REP_TEMPLATE_ID             = var.apps_config.gov_notify.templates.ack_rep_template_id
    GOV_NOTIFY_LPA_QNR_TEMPLATE_ID             = var.apps_config.gov_notify.templates.lpa_qnr_template_id
    GOV_NOTIFY_APP_REC_WITH_FEE_TEMPLATE_ID    = var.apps_config.gov_notify.templates.app_rec_with_fee_template_id
    GOV_NOTIFY_APP_REC_WITHOUT_FEE_TEMPLATE_ID = var.apps_config.gov_notify.templates.app_rec_without_fee_template_id
    GOV_NOTIFY_APP_NOT_NAT_IMP_TEMPLATE_ID     = var.apps_config.gov_notify.templates.app_not_nat_imp_template_id
    GOV_NOTIFY_LPA_QUEST_SENT_TEMPLATE_ID      = var.apps_config.gov_notify.templates.lpa_quest_sent_template_id

    # s62a gov notify
    S62A_GOV_NOTIFY_DISABLED                                = var.apps_config.s62a_gov_notify.disabled
    S62A_GOV_NOTIFY_API_KEY                                 = local.key_vault_refs["s62a-gov-notify-api-key"]
    S62A_GOV_NOTIFY_REPRESENTATIONS_TOKEN                   = local.key_vault_refs["s62a-gov-notify-representations-token"]
    S62A_GOV_NOTIFY_TEST_TEMPLATE_ID                        = var.apps_config.s62a_gov_notify.templates.test_template_id
    S62A_GOV_NOTIFY_PRE_ACK_TEMPLATE_ID                     = var.apps_config.s62a_gov_notify.templates.pre_ack_template_id
    S62A_GOV_NOTIFY_PRE_ACK_PRE_APP_TEMPLATE_ID             = var.apps_config.s62a_gov_notify.templates.pre_ack_pre_app_template_id
    S62A_GOV_NOTIFY_ACK_PRE_APP_TEMPLATE_ID                 = var.apps_config.s62a_gov_notify.templates.ack_pre_app_template_id
    S62A_GOV_NOTIFY_APP_DECISION_TEMPLATE_ID                = var.apps_config.s62a_gov_notify.templates.app_decision_template_id
    S62A_GOV_NOTIFY_LPA_DECISION_TEMPLATE_ID                = var.apps_config.s62a_gov_notify.templates.lpa_decision_template_id
    S62A_GOV_NOTIFY_REP_PUBLISHED_TEMPLATE_ID               = var.apps_config.s62a_gov_notify.templates.rep_published_template_id
    S62A_GOV_NOTIFY_APPLICATION_RECEIVED_FEE_TEMPLATE_ID    = var.apps_config.s62a_gov_notify.templates.application_received_fee_template_id
    S62A_GOV_NOTIFY_APPLICATION_RECEIVED_NO_FEE_TEMPLATE_ID = var.apps_config.s62a_gov_notify.templates.application_received_no_fee_template_id
    S62A_GOV_NOTIFY_IP_DECISION_TEMPLATE_ID                 = var.apps_config.s62a_gov_notify.templates.ip_decision_template_id
    S62A_GOV_NOTIFY_HEARING_PRINCIPAL_PARTIES_TEMPLATE_ID   = var.apps_config.s62a_gov_notify.templates.hearing_principal_parties_template_id
    S62A_GOV_NOTIFY_HEARING_OTHER_PARTIES_TEMPLATE_ID       = var.apps_config.s62a_gov_notify.templates.hearing_other_parties_template_id
    S62A_GOV_NOTIFY_SITE_VISIT_ACCESS_REQUIRED_TEMPLATE_ID  = var.apps_config.s62a_gov_notify.templates.site_visit_access_required_template_id
    S62A_GOV_NOTIFY_SITE_VISIT_UNACCOMPANIED_TEMPLATE_ID    = var.apps_config.s62a_gov_notify.templates.site_visit_unaccompanied_template_id

    S62A_MAJOR_CONTACT_EMAIL     = var.apps_config.s62a_major_contact_email
    S62A_NON_MAJOR_CONTACT_EMAIL = var.apps_config.s62a_non_major_contact_email

    #feature flags
    FEATURE_FLAG_S62A_MANAGE_NOT_LIVE           = var.apps_config.feature_flags.s62a_manage_not_live
    FEATURE_FLAG_CASE_NOTES_NOT_LIVE            = var.apps_config.feature_flags.case_notes_not_live
    FEATURE_FLAG_S62A_PORTAL_NOT_LIVE           = var.apps_config.feature_flags.s62a_portal_not_live
    FEATURE_FLAG_S62A_NOTIFY_CALL_BACK_NOT_LIVE = var.apps_config.feature_flags.s62a_notify_call_back_not_live
    FEATURE_FLAG_AUDIT_NOT_LIVE                 = var.apps_config.feature_flags.audit_not_live
    FEATURE_FLAG_RETRY_NOT_LIVE                 = var.apps_config.feature_flags.retry_not_live
    FEATURE_FLAG_SNOW_MODE                      = var.apps_config.feature_flags.snow_mode
    # Azure Language Service
    AZURE_AI_LANGUAGE_ENDPOINT = local.text_analytics_endpoint

    # blob store
    BLOB_STORE_DISABLED  = var.apps_config.blob_store.disabled
    BLOB_STORE_HOST      = azurerm_storage_account.crown_documents.primary_blob_endpoint
    BLOB_STORE_CONTAINER = azurerm_storage_container.documents.name

    # ODW Service Bus
    ODW_SERVICE_BUS_DISABLED = var.odw_config.disabled
    ODW_SERVICE_BUS_ENDPOINT = var.odw_config.disabled ? "" : "${var.odw_config.service_bus_name}.servicebus.windows.net"
  }

  providers = {
    azurerm         = azurerm
    azurerm.tooling = azurerm.tooling
  }
}

## RBAC for secrets
resource "azurerm_role_assignment" "app_manage_secrets_user" {
  scope                = azurerm_key_vault.main.id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = module.app_manage.principal_id
}

## RBAC for secrets (staging slot)
resource "azurerm_role_assignment" "app_manage_staging_secrets_user" {
  scope                = azurerm_key_vault.main.id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = module.app_manage.staging_principal_id
}

## sessions
# Two random passwords, one for each rotator, to be rotated by the rotators
resource "random_password" "manage_session_secret_a" {
  length  = 32
  special = true
  keepers = {
    rotation = time_rotating.session_secret_a.id
  }
}

resource "random_password" "manage_session_secret_b" {
  length  = 32
  special = true
  keepers = {
    rotation = time_rotating.session_secret_b.id
  }
}

resource "azurerm_key_vault_secret" "manage_session_secrets" {
  key_vault_id = azurerm_key_vault.main.id
  name         = "${local.service_name}-manage-session-secrets"
  value = jsonencode(
    local.session_secret_a_is_newer ? [
      random_password.manage_session_secret_a.result,
      random_password.manage_session_secret_b.result
      ] : [
      random_password.manage_session_secret_b.result,
      random_password.manage_session_secret_a.result
    ]
  )
  content_type = "session-secret"
  expiration_date = (
    local.session_secret_a_is_newer
    ? time_rotating.session_secret_b.rotation_rfc3339
    : time_rotating.session_secret_a.rotation_rfc3339
  )

  depends_on = [
    azurerm_private_endpoint.keyvault,
    azurerm_private_dns_zone_virtual_network_link.keyvault
  ]

  tags = merge(
    local.tags,
    var.environment == "prod" ? local.resource_tags["key_vault_secret_manage_session_secret"] : {}
  )
}
