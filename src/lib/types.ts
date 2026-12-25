export type UserRole =
  | 'SUPER_ADMIN'
  | 'SUPPORT_ADMIN'
  | 'TENANT_OWNER'
  | 'TENANT_MANAGER'
  | 'OUTLET_MANAGER'
  | 'CASHIER';

export type LicenseStatus =
  | 'PENDING_ACTIVATION'
  | 'ACTIVE'
  | 'GRACE_PERIOD'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'CANCELLED';

export type DeviceRole = 'MASTER_PC' | 'SECONDARY_PC' | 'CAPTAIN' | 'KDS';

export interface UserProfile {
  id: string;
  tenant_id: string | null;
  tenant_name: string | null;
  email: string;
  phone: string | null;
  full_name: string;
  role: UserRole;
}

export interface AuthResponse {
  access_token: string;
  expires_in_secs: number;
  user: UserProfile;
}

export interface PlanDto {
  id: string;
  code: string;
  name: string;
  description: string;
  billing_cycle: string;
  price_minor: number;
  currency_code: string;
  is_tax_applicable: boolean;
  gst_rate_bps: number;
  paid_months: number;
  bonus_months: number;
  total_months: number;
  grace_days: number;
  max_master_terminals: number | null;
  max_secondary_terminals: number | null;
  max_captain_devices: number | null;
  max_kds_devices: number | null;
  is_active: boolean;
}

export interface LicenseSummary {
  id: string;
  status: LicenseStatus;
  stored_status: LicenseStatus;
  allows_pos_access: boolean;
  plan_id: string | null;
  plan_code: string | null;
  plan_name: string | null;
  price_minor: number | null;
  paid_months: number | null;
  bonus_months: number | null;
  starts_at: string | null;
  valid_until: string | null;
  grace_until: string | null;
  days_remaining: number;
  license_version: number;
  suspended_reason: string | null;
  admin_notes: string | null;
}

export interface OutletDto {
  id: string;
  tenant_id: string;
  outlet_code: string;
  trade_name: string;
  legal_name: string;
  gstin: string | null;
  gst_state_code: string | null;
  pan_number: string | null;
  fssai_number: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state_name: string;
  pincode: string;
  phone: string;
  email: string | null;
  timezone: string;
  financial_year_start: number;
  day_cutoff_hour: number;
  is_active: boolean;
  active_devices_count: number;
  license: LicenseSummary;
  created_at: string;
}

export interface CreatedSyncCodeResponse {
  id: string;
  outlet_id: string;
  code: string;
  code_masked: string;
  target_role: DeviceRole;
  qr_payload: string;
  expires_at: string;
}

export interface SyncCodeDto {
  id: string;
  outlet_id: string;
  code_masked: string;
  target_role: DeviceRole;
  status: 'ACTIVE' | 'USED' | 'EXPIRED' | 'REVOKED';
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface DeviceDto {
  id: string;
  outlet_id: string;
  device_code: string;
  device_name: string;
  role: DeviceRole;
  status: 'ACTIVE' | 'REVOKED' | 'UNLINKED';
  os_info: string | null;
  app_version: string | null;
  last_ip: string | null;
  last_seen_at: string | null;
  paired_at: string;
  revoked_at: string | null;
}

export interface LicenseTransactionDto {
  id: string;
  outlet_id: string;
  plan_code: string | null;
  plan_name: string | null;
  action: string;
  paid_months: number;
  bonus_months: number;
  extra_days: number;
  base_amount_minor: number;
  gst_amount_minor: number;
  total_amount_minor: number;
  payment_mode: string | null;
  payment_reference: string | null;
  receipt_number: string | null;
  prev_valid_until: string | null;
  new_valid_until: string | null;
  notes: string | null;
  created_at: string;
}

export interface AdminOverviewResponse {
  total_tenants: number;
  total_outlets: number;
  active_outlets: number;
  pending_activation_outlets: number;
  grace_period_outlets: number;
  expired_outlets: number;
  suspended_outlets: number;
  expiring_in_7_days: number;
  active_devices: number;
  mrr_minor: number;
  arr_minor: number;
}

export interface AdminTenantItem {
  id: string;
  code: string;
  legal_name: string;
  display_name: string;
  primary_email: string;
  primary_phone: string;
  outlets_count: number;
  active_outlets_count: number;
  is_active: boolean;
  created_at: string;
}

export interface AdminOutletListItem {
  id: string;
  tenant_id: string;
  tenant_name: string;
  outlet_code: string;
  trade_name: string;
  city: string;
  state_name: string;
  gstin: string | null;
  phone: string;
  active_devices_count: number;
  license: LicenseSummary;
  created_at: string;
}

export interface AdminOutletDetailResponse {
  outlet: {
    id: string;
    tenant_id: string;
    tenant_name: string;
    outlet_code: string;
    trade_name: string;
    legal_name: string;
    gstin: string | null;
    gst_state_code: string | null;
    pan_number: string | null;
    fssai_number: string | null;
    address_line1: string;
    city: string;
    state_name: string;
    pincode: string;
    phone: string;
    email: string | null;
    created_at: string;
  };
  license: LicenseSummary;
  history: LicenseTransactionDto[];
  devices: DeviceDto[];
}

export interface AuditLogDto {
  id: string;
  tenant_id: string | null;
  outlet_id: string | null;
  actor_user_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata_json: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}
