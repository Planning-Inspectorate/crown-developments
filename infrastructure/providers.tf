terraform {
  backend "azurerm" {
    subscription_id      = "edb1ff78-90da-4901-a497-7e79f966f8e2"
    resource_group_name  = "pins-rg-shared-terraform-uks"
    storage_account_name = "pinssttfstateukscrowndev"
    # per-environment key & container_name specified init step
  }

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "> 4"
    }
    time = {
      source  = "hashicorp/time"
      version = "0.14.2"
    }
    random = {
      source  = "hashicorp/random"
      version = "3.9.1"
    }
  }
  required_version = ">= 1.11.0, < 1.17.0"
}

provider "azurerm" {
  features {}
}

provider "azurerm" {
  # either tooling or prod for shared FD instance
  alias           = "front_door"
  subscription_id = var.front_door_config.use_tooling == true ? var.tooling_config.subscription_id : null

  features {}
}

provider "azurerm" {
  alias           = "tooling"
  subscription_id = var.tooling_config.subscription_id
  features {}
}

# TODO Required until ODW permissions are fixed CROWN-1817
# tflint-ignore: terraform_unused_declarations
provider "azurerm" {
  alias                           = "odw"
  subscription_id                 = var.odw_config.disabled ? null : var.odw_config.subscription_id
  resource_provider_registrations = "none"

  features {}
}
