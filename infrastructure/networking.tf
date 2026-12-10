resource "azurerm_virtual_network" "main" {
  name                = "${local.org}-vnet-${local.resource_suffix}"
  location            = module.primary_region.location
  resource_group_name = azurerm_resource_group.primary.name
  address_space       = [var.vnet_config.address_space]

  tags = merge(
    local.tags,
    var.environment == "prod" ? local.resource_tags["virtual_network_main"] : {}
  )
}

resource "azurerm_subnet" "apps" {
  name                              = "${local.org}-snet-${local.service_name}-apps-${var.environment}"
  resource_group_name               = azurerm_resource_group.primary.name
  virtual_network_name              = azurerm_virtual_network.main.name
  address_prefixes                  = [var.vnet_config.apps_subnet_address_space]
  private_endpoint_network_policies = "Enabled"

  delegation {
    name = "delegation"

    service_delegation {
      name = "Microsoft.Web/serverFarms"
      actions = [
        "Microsoft.Network/virtualNetworks/subnets/action"
      ]
    }
  }
}

resource "azurerm_subnet" "main" {
  name                              = "${local.org}-snet-${local.resource_suffix}"
  resource_group_name               = azurerm_resource_group.primary.name
  virtual_network_name              = azurerm_virtual_network.main.name
  address_prefixes                  = [var.vnet_config.main_subnet_address_space]
  private_endpoint_network_policies = "Enabled"
}

## peer to tooling VNET for DevOps agents
resource "azurerm_virtual_network_peering" "crown_to_tooling" {
  name                      = "${local.org}-peer-${local.service_name}-to-tooling-${var.environment}"
  remote_virtual_network_id = data.azurerm_virtual_network.tooling.id
  resource_group_name       = azurerm_virtual_network.main.resource_group_name
  virtual_network_name      = azurerm_virtual_network.main.name
}

resource "azurerm_virtual_network_peering" "tooling_to_crown" {
  name                      = "${local.org}-peer-tooling-to-${local.service_name}-${var.environment}"
  remote_virtual_network_id = azurerm_virtual_network.main.id
  resource_group_name       = var.tooling_config.network_rg
  virtual_network_name      = var.tooling_config.network_name

  provider = azurerm.tooling
}

resource "azurerm_virtual_network_peering" "peas_to_odw" {
  count                     = var.odw_config.disabled ? 0 : 1
  name                      = "${local.org}-peer-${local.service_name}-to-odw-${var.environment}"
  remote_virtual_network_id = data.azurerm_virtual_network.odw[0].id
  resource_group_name       = azurerm_virtual_network.main.resource_group_name
  virtual_network_name      = azurerm_virtual_network.main.name
}

resource "azurerm_virtual_network_peering" "odw_to_peas" {
  count                     = var.odw_config.disabled ? 0 : 1
  name                      = "${local.org}-peer-odw-to-${local.service_name}-${var.environment}"
  remote_virtual_network_id = azurerm_virtual_network.main.id
  resource_group_name       = var.odw_config.network_resource_group_name
  virtual_network_name      = var.odw_config.network_name

  provider = azurerm.odw
}

# Virtual Network Links to Private DNS Zones in the Tooling subscription
resource "azurerm_private_dns_zone_virtual_network_link" "app_config" {
  name                = "${local.org}-vnetlink-app-config-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.app_config.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}

resource "azurerm_private_dns_zone_virtual_network_link" "app_service" {
  name                = "${local.org}-vnetlink-app-service-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.app_service.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}

resource "azurerm_private_dns_zone_virtual_network_link" "cognitive" {
  name                = "${local.org}-vnetlink-cognitive-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.cognitive.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}

resource "azurerm_private_dns_zone_virtual_network_link" "database" {
  name                = "${local.org}-vnetlink-db-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.database.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}

resource "azurerm_private_dns_zone_virtual_network_link" "redis_cache" {
  name                = "${local.org}-vnetlink-redis-cache-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.redis_cache.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}

resource "azurerm_private_dns_zone_virtual_network_link" "keyvault" {
  name                = "${local.org}-vnetlink-keyvault-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.keyvault.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}

resource "azurerm_private_dns_zone_virtual_network_link" "service_bus" {
  name                = "${local.org}-vnetlink-service-bus-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.service_bus.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}

resource "azurerm_private_dns_zone_virtual_network_link" "storage" {
  name                = "${local.org}-vnetlink-storage-${local.resource_suffix}"
  private_dns_zone_id = data.azurerm_private_dns_zone.storage.id
  virtual_network_id  = azurerm_virtual_network.main.id

  provider = azurerm.tooling
}
