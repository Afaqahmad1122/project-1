export const appointmentStatuses = ["scheduled", "completed", "cancelled"] as const;
export const maxDurationMinutes = 24 * 60;
export const minuteMs = 60_000;

export type AppointmentStatus = typeof appointmentStatuses[number];

export interface Appointment {
  id: number;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  reason: string;
  startsAt: Date;
  endsAt: Date;
  status: AppointmentStatus;
  createdAt: Date;
  updatedAt: Date;
}
