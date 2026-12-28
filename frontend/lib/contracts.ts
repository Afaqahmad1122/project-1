export type AppointmentStatus = "scheduled" | "completed" | "cancelled";
type OrganizationRole = "staff" | "admin" | "customer";
export type Role = OrganizationRole | "super_admin";

export type User = { id: number } & (
  { email: string; username: null; role: OrganizationRole; organizationId: number; organizationName: string }
  | { email: null; username: string; role: "super_admin"; organizationId: null; organizationName: null }
);

export interface Account {
  id: number;
  email: string;
  role: OrganizationRole;
  createdAt: string;
  disabledAt: string | null;
}

export interface Organization {
  id: number;
  name: string;
  adminEmail: string | null;
}

export interface Medicine {
  id: number;
  name: string;
  strength: string;
  dosageForm: string;
  stockQuantity: number;
}

export interface MedicineStockChange {
  id: number;
  previousQuantity: number;
  newQuantity: number;
  changedAt: string;
  changedByEmail: string | null;
  note: string | null;
}

export interface Appointment {
  id: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  reason: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
}

export type UpcomingAppointment = Pick<Appointment, "id" | "customerName" | "startsAt" | "endsAt">;

export interface Dashboard {
  range: { from: string; to: string };
  appointments: Record<AppointmentStatus, number> & { total: number; upcoming: UpcomingAppointment[] };
  users: { total: number; active: number; disabled: number; admins: number; staff: number; customers: number; disabledCustomers: number };
}

export interface ActionState {
  error?: string;
  message?: string;
  slot?: string;
  available?: boolean;
}

export type SearchQuery = Record<string, string | string[] | undefined>;
