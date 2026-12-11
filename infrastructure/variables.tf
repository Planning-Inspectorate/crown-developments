# variables should be sorted A-Z

variable "alerts_enabled" {
  description = "Whether to enable Azure Monitor alerts"
  type        = string
  default     = true
}

variable "apps_config" {
  description = "Config for the apps"
  type = object({
    app_service_plan = object({
      sku                      = string
      per_site_scaling_enabled = bool
      worker_count             = number
      zone_balancing_enabled   = bool
    })
    node_environment         = string
    private_endpoint_enabled = bool

    auth = object({
      client_id                = string
      group_application_access = string
    })

    contact_email                = string
    s62a_major_contact_email     = string
    s62a_non_major_contact_email = string

    entra = object({
      group_ids = object({
        case_officers     = string
        inspectors        = string
        s62a_inspectors   = string
        s62a_readers      = string
        planning_officers = string
      })
    })

    feature_flags = object({
      portal_not_live                = bool
      s62a_portal_not_live           = bool
      s62a_manage_not_live           = bool
      s62a_notify_call_back_not_live = bool
      case_notes_not_live            = bool
      audit_not_live                 = bool
      upload_docs_not_live           = bool
      retry_not_live                 = bool
      snow_mode                      = bool
    })

    dynamic_cache_control = object({
      enabled = bool
      max_age = number
    })

    google_analytics_id      = string
    s62a_google_analytics_id = string
    microsoft_clarity_id     = string

    logging = object({
      level = string
    })

    redis = object({
      capacity = number
      family   = string
      sku_name = string
    })

    gov_notify = object({
      disabled = bool
      templates = object({
        test_template_id                = string
        pre_ack_template_id             = string
        ack_rep_template_id             = string
        lpa_qnr_template_id             = string
        app_rec_with_fee_template_id    = string
        app_rec_without_fee_template_id = string
        app_not_nat_imp_template_id     = string
        lpa_quest_sent_template_id      = string
      })
    })

    s62a_gov_notify = object({
      disabled = bool
      templates = object({
        test_template_id                        = string
        pre_ack_template_id                     = string
        pre_ack_pre_app_template_id             = string
        ack_rep_template_id                     = string
        ack_pre_app_template_id                 = string
        app_decision_template_id                = string
        lpa_decision_template_id                = string
        rep_published_template_id               = string
        application_received_fee_template_id    = string
        application_received_no_fee_template_id = string
        ip_decision_template_id                 = string
        hearing_principal_parties_template_id   = string
        hearing_other_parties_template_id       = string
        site_visit_access_required_template_id  = string
        site_visit_unaccompanied_template_id    = string
      })
    })

    sharepoint = object({
      disabled = bool
    })

    blob_store = object({
      disabled = bool
    })

  })
}

variable "auth_config_portal" {
  description = "Config for the azure authentication crown portal"
  type = object({
    auth_enabled   = bool
    auth_client_id = string
    application_id = string
  })
}

variable "common_config" {
  description = "Config for the common resources, such as action groups"
  type = object({
    resource_group_name = string
    action_group_names = object({
      iap      = string
      its      = string
      info_sec = string
    })
  })
}

variable "environment" {
  description = "The name of the environment in which resources will be deployed"
  type        = string
}

variable "front_door_config" {
  description = "Config for the frontdoor in tooling subscription"
  type = object({
    name        = string
    rg          = string
    ep_name     = string
    use_tooling = bool
  })
}

variable "health_check_eviction_time_in_min" {
  description = "The eviction time in minutes for the health check"
  type        = number
  default     = 10
}

variable "monitoring_config" {
  description = "Config for monitoring"
  type = object({
    app_insights_web_test_enabled             = bool
    manage_app_insights_web_test_enabled      = bool
    s62a_portal_app_insights_web_test_enabled = bool
    log_daily_cap                             = number
  })
}

variable "odw_config" {
  description = "Config for ODW resources - Service Bus integration"
  type = object({
    disabled                    = bool
    network_resource_group_name = optional(string)
    network_name                = optional(string)
    subscription_id             = optional(string)
    resource_group_name         = optional(string)
    service_bus_name            = optional(string)
  })
}

variable "sql_config" {
  description = "Config for SQL Server and DB"
  type = object({
    admin = object({
      login_username = string
      object_id      = string
    })
    sku_name    = string
    max_size_gb = number
    retention = object({
      audit_days             = number
      short_term_days        = number
      long_term_weekly       = string
      long_term_monthly      = string
      long_term_yearly       = string
      long_term_week_of_year = number
    })
    public_network_access_enabled = bool
  })
}

variable "system_asset_owner" {
  description = "tagging - value extracted from ADO library secret"
  type        = string
  sensitive   = true
}

variable "tags" {
  description = "A collection of tags to assign to taggable resources"
  type        = map(string)
  default     = {}
}

variable "text_analytics_config" {
  description = "Config for the text analytics (language) service"
  type = object({
    deploy = bool # whether to deploy the resource or using the shared instance
  })
}

variable "tooling_config" {
  description = "Config for the tooling subscription resources"
  type = object({
    container_registry_name = string
    container_registry_rg   = string
    network_name            = string
    network_rg              = string
    subscription_id         = string
    text_analytics_name     = string
  })
}

variable "vnet_config" {
  description = "VNet configuration"
  type = object({
    address_space                       = string
    apps_subnet_address_space           = string
    main_subnet_address_space           = string
    secondary_address_space             = string
    secondary_apps_subnet_address_space = string
    secondary_subnet_address_space      = string
  })
}

variable "waf_rate_limits" {
  description = "Config for WAF rate limiting"
  type = object({
    enabled             = bool
    duration_in_minutes = number
    threshold           = number
  })
}

variable "web_domains" {
  description = "Settings for the web app"
  type = object({
    manage      = string,
    s62a_portal = string,
    portal      = string
  })
}
