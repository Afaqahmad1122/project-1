"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { backend, BackendError, requireTeamSession } from "@/lib/backend";
import type { ActionState, Appointment } from "@/lib/contracts";
import { fromCalendarTime } from "@/lib/schedule";

function text(fields: FormData, key: string) {
  const value = fields.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function appointmentError(error: unknown): ActionState {
  if (!(error instanceof BackendError)) throw error;
  if (error.status === 401) redirect("/login");
  return { error: error.message };
}

export async function saveAppointment(id: number | null, key: string | undefined, _previous: ActionState, fields: FormData): Promise<ActionState> {
  const { token } = await requireTeamSession();
  const time = text(fields, "startsAt");
  const duration = text(fields, "durationMinutes");
  const startsAt = fromCalendarTime(time);
  const durationMinutes = Number(duration);
  if (!startsAt || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) {
    return { error: "Enter a valid start time and a duration of 1 to 1,440 minutes." };
  }

  const schedule = { startsAt, durationMinutes };
  let appointment: Appointment;
  let notice = "rescheduled";
  try {
    if (fields.get("intent") === "availability") {
      const query = new URLSearchParams({ startsAt, durationMinutes: String(durationMinutes) });
      const slot = await backend<{ available: boolean }>(`/appointments/availability?${query}`, { token });
      return {
        slot: `${time}:${duration}`,
        available: slot.available,
        message: slot.available ? "This time slot is available." : "This time overlaps an existing appointment.",
      };
    }

    if (id === null) {
      appointment = await backend("/appointments", {
        token, method: "POST", idempotencyKey: key,
        body: {
          ...schedule,
          customerName: text(fields, "customerName"),
          customerEmail: text(fields, "customerEmail") || undefined,
          customerPhone: text(fields, "customerPhone") || undefined,
          reason: text(fields, "reason"),
        },
      });
      notice = "created";
    } else {
      appointment = await backend(`/appointments/${id}/schedule`, { token, method: "PATCH", body: schedule });
    }
  } catch (error) {
    return appointmentError(error);
  }

  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  redirect(`/appointments/${appointment.id}?notice=${notice}`);
}

export async function changeAppointment(id: number, action: "cancel" | "complete"): Promise<ActionState> {
  const { token } = await requireTeamSession();
  try {
    await backend(`/appointments/${id}/${action}`, { token, method: "POST" });
  } catch (error) {
    return appointmentError(error);
  }
  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  redirect(`/appointments/${id}?notice=${action === "cancel" ? "cancelled" : "completed"}`);
}
