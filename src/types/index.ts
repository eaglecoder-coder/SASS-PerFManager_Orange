export type Role = 'ORANGE_ADMIN' | 'ORANGE_REGIONAL' | 'PARTNER_ADMIN' | 'AGENCY_MANAGER';
export type KpiCategory = 'orange_money' | 'connectivite' | 'vente' | 'digital';
export type TargetLevel = 'outlet' | 'partner' | 'region';
export type PeriodType = 'annual' | 'quarterly' | 'monthly';
export type PlanPriority = 'low' | 'medium' | 'high' | 'critical';
export type PlanStatus = 'todo' | 'in_progress' | 'done' | 'cancelled';
export type KpiStatus = 'ok' | 'warn' | 'bad' | 'none';

export interface Region {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Partner {
  id: string;
  code: string;
  name: string;
  legal_name: string | null;
  region_id: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  contract_start_date: string | null;
  contract_end_date: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Outlet {
  id: string;
  code: string;
  name: string;
  partner_id: string;
  address: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  region_id: string | null;
  partner_id: string | null;
  outlet_id: string | null;
  regional_manager_id: string | null;
  password: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Profil applicatif dénormalisé, équivalent de get_user_profile() */
export interface Profile extends Omit<UserRecord, 'password'> {
  outlet_name: string | null;
  outlet_code: string | null;
  partner_name: string | null;
  partner_code: string | null;
  region_name: string | null;
  region_code: string | null;
  regional_manager_name: string | null;
}

export interface Indicator {
  id: string;
  code: string;
  name: string;
  category: KpiCategory;
  unit: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Objective {
  id: string;
  target_level: TargetLevel;
  outlet_id: string | null;
  partner_id: string | null;
  region_id: string | null;
  indicator_id: string;
  period_type: PeriodType;
  period_year: number;
  period_value: number | null;
  target_value: number;
  parent_objective_id: string | null;
  status: string;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Performance {
  id: string;
  outlet_id: string;
  indicator_id: string;
  performance_date: string;
  value: number;
  entered_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommissionScale {
  id: string;
  indicator_id: string;
  min_threshold: number;
  max_threshold: number | null;
  commission_rate: number;
  is_active: boolean;
  created_at: string;
}

export interface ActionPlan {
  id: string;
  outlet_id: string;
  title: string;
  problem: string | null;
  objective: string | null;
  action: string | null;
  responsible: string | null;
  start_date: string | null;
  end_date: string | null;
  priority: PlanPriority;
  status: PlanStatus;
  comments: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  table_name: string;
  record_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: 'missing_entry' | 'objective_risk' | 'trend_down' | 'forecast' | 'info';
  title: string;
  message: string | null;
  is_read: boolean;
  created_at: string;
}

export interface DB {
  regions: Region[];
  partners: Partner[];
  outlets: Outlet[];
  users: UserRecord[];
  indicators: Indicator[];
  objectives: Objective[];
  performances: Performance[];
  commission_scales: CommissionScale[];
  action_plans: ActionPlan[];
  audit_logs: AuditLog[];
  notifications: AppNotification[];
}

export interface KpiSummary {
  indicator: Indicator;
  realized: number;
  objective: number | null;
  gap: number | null;
  rate: number | null;
  status: KpiStatus;
}

export interface CommissionLine {
  indicator_id: string;
  code: string;
  name: string;
  unit: string;
  units: number;
  commission: number;
  has_scale: boolean;
}
