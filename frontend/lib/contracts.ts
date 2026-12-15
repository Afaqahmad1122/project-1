export type AppointmentStatus = "scheduled" | "completed" | "cancelled";
export type Role = "staff" | "admin" | "customer";

export interface User { id: number; email: string; role: Role }

export interface Account extends User {
  createdAt: string;
  disabledAt: string | null;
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
