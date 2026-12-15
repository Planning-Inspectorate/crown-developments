# A-Z
apps_config = {
  app_service_plan = {
    sku                      = "P1v3"
    per_site_scaling_enabled = true
    worker_count             = 3
    zone_balancing_enabled   = true
  }
  node_environment         = "production"
  private_endpoint_enabled = true

  auth = {
    client_id                = "30a34d1a-473e-4a7f-ad6d-fa574c52a509"
    group_application_access = "1abf7720-2ea6-479e-822d-218917d3d0ee"
  }

  contact_email                = "crownapplications@planninginspectorate.gov.uk"
  s62a_major_contact_email     = "section62a@planninginspectorate.gov.uk"
  s62a_non_major_contact_email = "section62anonmajor@planninginspectorate.gov.uk"

  entra = {
    group_ids = {
      case_officers     = "1abf7720-2ea6-479e-822d-218917d3d0ee"
      inspectors        = "dfcab300-f268-4eb3-820e-1758fa69c150"
      planning_officers = "f2a3f0dc-6a84-4ad4-82b6-a29162e01af3"
      s62a_inspectors   = "304182b9-0b66-4a87-82e6-89e172719743"
      s62a_readers      = "653e6be2-8e06-42a1-984d-14690331f671"
    }
  }

  feature_flags = {
    portal_not_live                = false
    s62a_portal_not_live           = false
    s62a_manage_not_live           = false
    s62a_notify_call_back_not_live = false
    case_notes_not_live            = false
    audit_not_live                 = true
    upload_docs_not_live           = false
    retry_not_live                 = false
    snow_mode                      = false
  }

  dynamic_cache_control = {
    enabled = true
    max_age = 300
  }

  google_analytics_id      = "G-HP9Q7SY3N8"
  s62a_google_analytics_id = "G-5KRCNM0RGC"
  microsoft_clarity_id     = "xqzh1o2453"

  logging = {
    level = "warn"
  }

  redis = {
    capacity = 1
    family   = "C"
    sku_name = "Standard"
  }

  gov_notify = {
    disabled = false
    templates = {
      test_template_id                = "" #TODO
      pre_ack_template_id             = "c61134de-6fb5-4fd5-8f4a-d3707a9c15df"
      ack_rep_template_id             = "90c0595a-31f6-41b0-ab32-c046a23570c3"
      lpa_qnr_template_id             = "5bf5ac71-2498-4144-80e9-12b9d7cbd3de"
      app_rec_with_fee_template_id    = "6b7e7f49-e0da-4dc7-82dd-2faf033921d3"
      app_rec_without_fee_template_id = "c544f588-fdb2-449f-82ad-cf3f96c8aa43"
      app_not_nat_imp_template_id     = "8c8c5976-ddad-4837-8af5-b7a9ba0db4a4"
      lpa_quest_sent_template_id      = "1cd9d371-61d4-4643-aadf-3d1d98d9b6d4"
    }
  }

  s62a_gov_notify = {
    disabled = false
    templates = {
      test_template_id                        = ""
      pre_ack_template_id                     = "c01e9c05-ecb9-4517-a7ee-a8f971b7f7ff"
      pre_ack_pre_app_template_id             = "fc28268d-5ac5-405d-a4ad-c7efa7b3efea"
      ack_rep_template_id                     = "4911468b-5275-4ec6-9160-e5effe3b9ac0"
      ack_pre_app_template_id                 = "d521a5ac-c49b-49d7-a8eb-45e17f9ed8cb"
      app_decision_template_id                = "80d65b13-7db2-485f-9c2f-0f7f1436f9ed"
      lpa_decision_template_id                = "2c554a29-fbf1-4589-b51d-fac4a9d10a35"
      rep_published_template_id               = "e0223361-9b68-4105-9da7-8d1f475929a2"
      application_received_fee_template_id    = "96ac4456-b872-4246-9207-3b04bfcbb725"
      application_received_no_fee_template_id = "65d172ce-b89e-432a-86df-fcbbd73cc9ec"
      ip_decision_template_id                 = "0c925a98-0311-4239-b43d-90a784773b77"
      hearing_principal_parties_template_id   = "f6423842-8196-47d5-928f-9a5cb5917e26"
      hearing_other_parties_template_id       = "d6ba8be2-ed98-41c2-9134-dd4383124e43"
      site_visit_access_required_template_id  = "44b77af2-b0ae-4ff4-a562-54845f34fc30"
      site_visit_unaccompanied_template_id    = "9d806273-eeb4-4cef-b86d-c2b5573ea520"
    }
  }

  sharepoint = {
    disabled = false
  }

  blob_store = {
    disabled = false
  }
}

auth_config_portal = {
  auth_enabled   = false
  auth_client_id = "8e64dbf3-99f8-4b31-94ee-b621ad68c56f"
  application_id = "da6cd57b-3b80-49f3-afdf-ab76bf1a6d1b"
}

common_config = {
  resource_group_name = "pins-rg-common-prod-ukw-001"
  action_group_names = {
    iap      = "pins-ag-odt-iap-prod"
    its      = "pins-ag-odt-its-prod"
    info_sec = "pins-ag-odt-info-sec-prod"
  }
}

environment = "prod"

front_door_config = {
  name        = "pins-fd-common-prod"
  rg          = "pins-rg-common-prod"
  ep_name     = "pins-fde-crowndev-prod"
  use_tooling = false
}

monitoring_config = {
  app_insights_web_test_enabled             = true
  manage_app_insights_web_test_enabled      = true
  s62a_portal_app_insights_web_test_enabled = true
  log_daily_cap                             = 0.5
}

odw_config = {
  disabled                    = true
  network_resource_group_name = "pins-rg-network-odw-prod-uks"
  network_name                = "vnet-odw-prod-uks"
  subscription_id             = "a82fd28d-5989-4e06-a0bb-1a5d859f9e0c"
  resource_group_name         = "pins-rg-ingestion-odw-prod-uks"
  service_bus_name            = "pins-sb-odw-prod-uks-mwzecc"
}

sql_config = {
  admin = {
    login_username = "pins-crown-sql-prod"
    object_id      = "00d052c3-0a51-4f7d-93fc-7c366877aed6"
  }
  sku_name    = "S3"
  max_size_gb = 100
  retention = {
    audit_days             = 7
    short_term_days        = 7
    long_term_weekly       = "P1W"
    long_term_monthly      = "P1M"
    long_term_yearly       = "P1Y"
    long_term_week_of_year = 1
  }
  public_network_access_enabled = false
}

text_analytics_config = {
  deploy = true
}

web_domains = { portal = "find-crown-development.planninginspectorate.gov.uk", s62a_portal = "find-s62a-application.planninginspectorate.gov.uk", manage = "crown-developments-manage.planninginspectorate.gov.uk" }

vnet_config = {
  address_space                       = "10.20.12.0/22"
  apps_subnet_address_space           = "10.20.12.0/24"
  main_subnet_address_space           = "10.20.13.0/24"
  secondary_address_space             = "10.20.28.0/22"
  secondary_apps_subnet_address_space = "10.20.28.0/24"
  secondary_subnet_address_space      = "10.20.29.0/24"
}

waf_rate_limits = {
  enabled             = true
  duration_in_minutes = 5
  threshold           = 1500
}
