import { createHash } from "node:crypto";
import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { PoolConnection } from "mysql2/promise";
import { minuteMs, type Appointment } from "../appointments/appointment";
import { AppointmentsRepository } from "../repositories/appointments.repository";
import type { AppointmentSchedule, CreateAppointment, ListAppointments } from "../validation/appointments.validation";

function futureEnd({ startsAt, durationMinutes }: AppointmentSchedule): Date {
  if (startsAt.getTime() <= Date.now()) {
    throw new BadRequestException("The appointment must start in the future.");
  }
  const endsAt = new Date(startsAt.getTime() + durationMinutes * minuteMs);
  if (endsAt.getUTCFullYear() > 9999) throw new BadRequestException("The appointment end is outside the supported range.");
  return endsAt;
}

@Injectable()
export class AppointmentsService {
  constructor(private readonly appointments: AppointmentsRepository) {}

  async get(id: number, options?: { connection?: PoolConnection; customerEmail?: string }): Promise<Appointment> {
    const appointment = await this.appointments.find(id, options);
    if (!appointment) throw new NotFoundException("Appointment not found.");
    return appointment;
  }

  async list(filters: ListAppointments, customerEmail?: string) {
    const now = new Date();
    const from = filters.upcoming && (!filters.from || filters.from < now) ? now : filters.from;
    const rows = await this.appointments.list({ ...filters, from }, customerEmail);
    const data = rows.slice(0, filters.limit);
    const last = data.at(-1);
    const nextCursor = rows.length > filters.limit && last
      ? Buffer.from(JSON.stringify([last.startsAt.toISOString(), last.id])).toString("base64url")
      : null;
    return { data, nextCursor };
  }

  async availability(schedule: AppointmentSchedule) {
    const endsAt = futureEnd(schedule);
    const occupied = await this.appointments.overlaps(schedule.startsAt, endsAt);
    return { startsAt: schedule.startsAt, endsAt, available: !occupied };
  }

  async create(input: CreateAppointment, key?: string) {
    const hash = key ? createHash("sha256").update(JSON.stringify([
      input.customerName, input.customerEmail ?? null, input.customerPhone ?? null,
      input.reason, input.startsAt.toISOString(), input.durationMinutes,
    ])).digest() : null;

    return this.appointments.write(async (connection) => {
      if (key && hash) {
        const previous = await this.appointments.findByCreationKey(connection, key);
        if (previous) {
          if (!hash.equals(previous.creationHash)) throw new ConflictException("This idempotency key was used for another request.");
          return this.get(previous.id, { connection });
        }
      }

      const endsAt = futureEnd(input);
      if (await this.appointments.overlaps(input.startsAt, endsAt, connection)) {
        throw new ConflictException("The requested appointment overlaps an existing booking.");
      }
      const id = await this.appointments.create(connection, input, endsAt, key ?? null, hash);
      return this.get(id, { connection });
    });
  }

  async reschedule(id: number, schedule: AppointmentSchedule) {
    return this.appointments.write(async (connection) => {
      const current = await this.get(id, { connection });
      if (current.status !== "scheduled" || current.startsAt.getTime() <= Date.now()) {
        throw new ConflictException("Only upcoming scheduled appointments can be rescheduled.");
      }
      const endsAt = futureEnd(schedule);
      if (current.startsAt.getTime() === schedule.startsAt.getTime() && current.endsAt.getTime() === endsAt.getTime()) {
        return current;
      }
      if (await this.appointments.overlaps(schedule.startsAt, endsAt, connection, id)) {
        throw new ConflictException("The requested appointment overlaps an existing booking.");
      }
      await this.appointments.reschedule(connection, id, schedule.startsAt, endsAt);
      return this.get(id, { connection });
    });
  }

  async changeStatus(id: number, status: "cancelled" | "completed") {
    return this.appointments.write(async (connection) => {
      const current = await this.get(id, { connection });
      if (current.status === status) return current;
      if (current.status !== "scheduled") throw new ConflictException("Only scheduled appointments can change status.");
      if (status === "completed" && current.endsAt.getTime() > Date.now()) {
        throw new ConflictException("The appointment can be completed after it ends.");
      }
      await this.appointments.setStatus(connection, id, status);
      return this.get(id, { connection });
    });
  }
}
