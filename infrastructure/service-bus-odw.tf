## RBAC for service bus Manage
resource "azurerm_role_assignment" "app_manage_odw_service_bus_sender" {
  for_each = var.odw_config.disabled ? {} : {
    app     = module.app_manage.principal_id
    staging = module.app_manage.staging_principal_id
  }

  scope                = data.azurerm_servicebus_namespace.odw[0].id
  role_definition_name = "Azure Service Bus Data Sender"
  principal_id         = each.value

  provider = azurerm.odw
}

## RBAC for service bus Portal
resource "azurerm_role_assignment" "app_portal_odw_service_bus_sender" {
  for_each = var.odw_config.disabled ? {} : {
    app     = module.app_portal.principal_id
    staging = module.app_portal.staging_principal_id
  }

  scope                = data.azurerm_servicebus_namespace.odw[0].id
  role_definition_name = "Azure Service Bus Data Sender"
  principal_id         = each.value

  provider = azurerm.odw
}
