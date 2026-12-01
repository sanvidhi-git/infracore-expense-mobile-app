export type Project = {
  name: string;
  project_name: string;
  project_type?: string | null;
  cost_center?: string | null;
};

export type Equipment = {
  name: string;
  equipment_name: string;
  equipment_type?: string | null;
  default_cost_center?: string | null;
};

export type Employee = {
  name: string;
  employee_name: string;
  company: string;
  department?: string | null;
  designation?: string | null;
  expense_approver?: string | null;
};

export type Boot = {
  user: string;
  full_name: string;
  roles: string[];
  employee: Employee | null;
  company: string;
  currency: string;
  is_manager: boolean;
  can_approve_expenses: boolean;
  projects: Project[];
  equipment: Equipment[];
  expense_types: string[];
  activities: string[];
  uoms: string[];
  settings: {
    require_work_photo: number;
    require_receipt_photo: number;
    max_photos: number;
    min_app_version?: string | null;
    apk_download_url?: string | null;
  };
  backend_version: string;
  server_time: string;
  csrf_token?: string;
};

export type LocalPhoto = {
  uri: string; // file:// inside the app's outbox folder
  takenAt: string;
  latitude?: number | null;
  longitude?: number | null;
  caption?: string;
};

export type WorkUpdatePayload = {
  client_ref: string;
  posting_date: string;
  shift: 'Day' | 'Night';
  project: string;
  project_name?: string;
  equipment_unit?: string | null;
  site_location?: string;
  latitude?: number | null;
  longitude?: number | null;
  activity: string;
  quantity?: number | null;
  uom?: string;
  pipe_size?: string;
  soil_type?: string;
  start_hour_meter?: number | null;
  end_hour_meter?: number | null;
  diesel_litres?: number | null;
  manpower?: number | null;
  work_done?: string;
  hindrances?: string;
};

export type ExpenseLine = {
  expense_date: string;
  expense_type: string;
  amount: number;
  description?: string;
  receipts: LocalPhoto[];
};

export type ExpensePayload = {
  client_ref: string;
  project?: string | null;
  project_name?: string;
  equipment_unit?: string | null;
  remark?: string;
  expenses: Omit<ExpenseLine, 'receipts'>[];
};

export type OutboxItem =
  | {
      id: string;
      kind: 'work';
      createdAt: string;
      payload: WorkUpdatePayload;
      photos: LocalPhoto[];
      state: 'pending' | 'sending' | 'failed';
      error?: string;
      attempts: number;
    }
  | {
      id: string;
      kind: 'expense';
      createdAt: string;
      payload: ExpensePayload;
      receipts: { line: number; photo: LocalPhoto }[];
      state: 'pending' | 'sending' | 'failed';
      error?: string;
      attempts: number;
    };

export type WorkUpdateRow = {
  name: string;
  posting_date: string;
  shift: string;
  project: string;
  project_name: string;
  activity: string;
  quantity: number;
  uom: string;
  equipment_unit?: string | null;
  employee_name?: string | null;
  docstatus: number;
  owner: string;
};

export type ExpenseClaimRow = {
  name: string;
  posting_date: string;
  employee_name: string;
  project?: string | null;
  total_claimed_amount: number;
  total_sanctioned_amount: number;
  approval_status: string;
  status: string;
  docstatus: number;
};
