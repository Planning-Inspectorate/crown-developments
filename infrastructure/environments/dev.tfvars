# A-Z
apps_config = {
  app_service_plan = {
    sku                      = "P0v3"
    per_site_scaling_enabled = false
    worker_count             = 1
    zone_balancing_enabled   = false
  }
  node_environment         = "development"
  private_endpoint_enabled = true

  auth = {
    client_id                = "d53a5c3f-47e8-4f0b-bdf6-fb1a532f293b"
    group_application_access = "0041a68f-91cf-4d41-8b0d-0174cf2b2481"
  }

  contact_email                = "not.real@fake.example.com"
  s62a_major_contact_email     = "s62a.major@fake.example.com"
  s62a_non_major_contact_email = "s62a.non.major@fake.example.com"

  entra = {
    group_ids = {
      # use app access group for now
      case_officers     = "0041a68f-91cf-4d41-8b0d-0174cf2b2481"
      inspectors        = "0041a68f-91cf-4d41-8b0d-0174cf2b2481"
      planning_officers = "0041a68f-91cf-4d41-8b0d-0174cf2b2481"
      s62a_inspectors   = "0041a68f-91cf-4d41-8b0d-0174cf2b2481"
      s62a_readers      = "0041a68f-91cf-4d41-8b0d-0174cf2b2481"
    }
  }

  feature_flags = {
    portal_not_live                = false
    s62a_portal_not_live           = false
    s62a_manage_not_live           = false
    s62a_notify_call_back_not_live = false
    case_notes_not_live            = false
    audit_not_live                 = false
    upload_docs_not_live           = false
    retry_not_live                 = false
    snow_mode                      = true
  }

  dynamic_cache_control = {
    enabled = false
    max_age = 300
  }

  google_analytics_id      = "G-X08SNFE249"
  s62a_google_analytics_id = null
  microsoft_clarity_id     = "xqzjxstrmm"

  logging = {
    level = "info"
  }

  redis = {
    capacity = 0
    family   = "C"
    sku_name = "Basic"
  }

  gov_notify = {
    disabled = false
    templates = {
      test_template_id                = "4b8adfb1-1b7c-4333-b512-761eeedfdca2"
      pre_ack_template_id             = "298a986d-c142-46f5-804a-9cb853ba8b3d"
      ack_rep_template_id             = "52312d8e-2af8-4212-a280-bfc6106cc56d"
      lpa_qnr_template_id             = "fff17679-d63d-49e4-baaa-ccbf0bdfbf98"
      app_rec_with_fee_template_id    = "68ad45c9-3ea7-4670-a058-61383ee0bcfc"
      app_rec_without_fee_template_id = "ca391a7c-1f16-4d43-8cc9-f9a4007fa23f"
      app_not_nat_imp_template_id     = "b821dda1-839f-4093-b3d1-273f49a3b7eb"
      lpa_quest_sent_template_id      = "0930a936-73e0-4bc1-b000-5fe3061b564b"
    }
  }

  s62a_gov_notify = {
    disabled = false
    templates = {
      test_template_id                        = "d6d54cd2-291b-461e-9e18-5efa978b73e7"
      pre_ack_template_id                     = "37da3f28-9fd7-4801-b6e5-c4950552697e"
      pre_ack_pre_app_template_id             = "5a4419c2-c601-4bef-9b5d-9c43b84f553d"
      ack_rep_template_id                     = "aa5257cb-0076-4ad6-9692-abadce6b54ce"
      ack_pre_app_template_id                 = "b064475b-49f3-4c91-b93d-b9ef93b81d4a"
      app_decision_template_id                = "59ecc99b-686b-4b59-9403-4614e6b35a86"
      lpa_decision_template_id                = "77ea88a8-804c-4945-a8fb-88b7fc2aa1be"
      rep_published_template_id               = "6029c0fc-b8c3-48eb-bed2-badc1539b1e9"
      application_received_fee_template_id    = "068fe2da-2c0d-43d8-b9c8-de9e1b04bbb1"
      application_received_no_fee_template_id = "070f4cda-6175-4d7b-b6a1-73ea17d7ca2e"
      ip_decision_template_id                 = "b9f7ddc7-ff52-4239-b559-d1d2e8c3bc12"
      hearing_principal_parties_template_id   = "fe8bb637-7817-43b4-89a2-7116e471ac5a"
      hearing_other_parties_template_id       = "b75788ba-15d3-44e9-837d-f3daa06bb0a3"
      site_visit_access_required_template_id  = "5c5a33cf-20b3-4766-972e-475bd26d64f3"
      site_visit_unaccompanied_template_id    = "81e60b48-6bf5-4cf8-965f-175dab04ee9a"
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
  auth_enabled   = true
  auth_client_id = "8e64dbf3-99f8-4b31-94ee-b621ad68c56f"
  application_id = "55e382ee-7ea4-4b2b-bb57-204a3a0c9e09"
}

common_config = {
  resource_group_name = "pins-rg-common-dev-ukw-001"
  action_group_names = {
    iap      = "pins-ag-odt-iap-dev"
    its      = "pins-ag-odt-its-dev"
    info_sec = "pins-ag-odt-info-sec-dev"
  }
}

environment = "dev"

front_door_config = {
  name        = "pins-fd-common-tooling"
  rg          = "pins-rg-common-tooling"
  ep_name     = "pins-fde-crowndev"
  use_tooling = true
}

monitoring_config = {
  app_insights_web_test_enabled             = false
  manage_app_insights_web_test_enabled      = false
  s62a_portal_app_insights_web_test_enabled = false
  log_daily_cap                             = 0.2
}

odw_config = {
  disabled                    = false
  network_resource_group_name = "pins-rg-network-odw-dev-uks"
  network_name                = "vnet-odw-dev-uks"
  subscription_id             = "ff442a29-fc06-4a13-8e3e-65fd5da513b3"
  resource_group_name         = "pins-rg-ingestion-odw-dev-uks"
  service_bus_name            = "pins-sb-odw-dev-uks-b9rt9m"
}

sql_config = {
  admin = {
    login_username = "pins-crown-sql-dev"
    object_id      = "1c69f6a2-c0ef-42fa-b754-5da26608299f"
  }
  sku_name    = "Basic"
  max_size_gb = 2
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
  deploy = false # use tooling subscription shared instance
}

vnet_config = {
  address_space                       = "10.20.0.0/22"
  apps_subnet_address_space           = "10.20.0.0/24"
  main_subnet_address_space           = "10.20.1.0/24"
  secondary_address_space             = "10.20.16.0/22"
  secondary_apps_subnet_address_space = "10.20.16.0/24"
  secondary_subnet_address_space      = "10.20.17.0/24"
}

web_domains = { portal = "crown-dev.planninginspectorate.gov.uk", s62a_portal = "s62a-dev.planninginspectorate.gov.uk", manage = "crown-manage-dev.planninginspectorate.gov.uk" }

waf_rate_limits = {
  enabled             = true
  duration_in_minutes = 5
  threshold           = 1500
}
