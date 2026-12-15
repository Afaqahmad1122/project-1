import { Injectable } from "@nestjs/common";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { maxDurationMinutes, minuteMs, type Appointment, type AppointmentStatus } from "../appointments/appointment";
import { DatabaseService, type SqlParameter } from "../db/database.service";
import type { CreateAppointment, ListAppointments } from "../validation/appointments.validation";

type AppointmentRow = RowDataPacket & Appointment;
type AppointmentIdentity = RowDataPacket & { id: number; creationHash: Buffer };

const fields = `id, customer_name AS customerName, customer_email AS customerEmail,
  customer_phone AS customerPhone, reason, starts_at AS startsAt, ends_at AS endsAt,
  status, created_at AS createdAt, updated_at AS updatedAt`;
const customerEmailMatches = "LOWER(customer_email) COLLATE utf8mb4_0900_bin = ?";

@Injectable()
export class AppointmentsRepository {
  constructor(private readonly database: DatabaseService) {}

  async write<T>(operation: (connection: PoolConnection) => Promise<T>): Promise<T> {
    return this.database.transaction(async (connection) => {
      // Every calendar write takes this row lock before its first appointment read.
      const [rows] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM appointment_calendar_lock WHERE id = 1 FOR UPDATE",
      );
      if (rows.length !== 1) throw new Error("The appointment calendar migration is incomplete.");
      return operation(connection);
    });
  }

  async find(id: number, { connection = this.database, customerEmail }: {
    connection?: DatabaseService | PoolConnection; customerEmail?: string;
  } = {}): Promise<Appointment | undefined> {
    const scope = customerEmail === undefined ? "" : ` AND ${customerEmailMatches}`;
    const parameters = customerEmail === undefined ? [id] : [id, customerEmail];
    const [rows] = await connection.execute<AppointmentRow[]>(
      `SELECT ${fields} FROM appointments WHERE id = ?${scope}`, parameters,
    );
    return rows.at(0);
  }

  async findByCreationKey(connection: PoolConnection, key: string) {
    const [rows] = await connection.execute<AppointmentIdentity[]>(
      "SELECT id, creation_hash AS creationHash FROM appointments WHERE creation_key = ?", [key],
    );
    return rows.at(0);
  }

  async overlaps(
    startsAt: Date,
    endsAt: Date,
    connection: DatabaseService | PoolConnection = this.database,
    excludeId = 0,
  ) {
    // The schema caps duration at one day, so earlier start times cannot overlap.
    const earliestStart = new Date(startsAt.getTime() - maxDurationMinutes * minuteMs);
    const [rows] = await connection.execute<RowDataPacket[]>(`
      SELECT id FROM appointments
      WHERE status = 'scheduled' AND starts_at >= ? AND starts_at < ? AND ends_at > ? AND id <> ?
      LIMIT 1
    `, [earliestStart, endsAt, startsAt, excludeId]);
    return rows.length > 0;
  }

  async create(connection: PoolConnection, input: CreateAppointment, endsAt: Date, key: string | null, hash: Buffer | null) {
    const [result] = await connection.execute<ResultSetHeader>(`
      INSERT INTO appointments (
        customer_name, customer_email, customer_phone, reason, starts_at, ends_at, creation_key, creation_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [input.customerName, input.customerEmail ?? null, input.customerPhone ?? null,
      input.reason, input.startsAt, endsAt, key, hash]);
    return result.insertId;
  }

  async reschedule(connection: PoolConnection, id: number, startsAt: Date, endsAt: Date) {
    await connection.execute(`
      UPDATE appointments SET starts_at = ?, ends_at = ?, updated_at = UTC_TIMESTAMP(3) WHERE id = ?
    `, [startsAt, endsAt, id]);
  }

  async setStatus(connection: PoolConnection, id: number, status: "cancelled" | "completed") {
    await connection.execute(`
      UPDATE appointments SET status = ?, updated_at = UTC_TIMESTAMP(3) WHERE id = ?
    `, [status, id]);
  }

  async countByStatus(from: Date, to: Date) {
    type CountRow = RowDataPacket & { status: AppointmentStatus; amount: number | string };
    const [rows] = await this.database.execute<CountRow[]>(`
      SELECT status, COUNT(*) AS amount FROM appointments
      WHERE starts_at >= ? AND starts_at < ? GROUP BY status
    `, [from, to]);
    const counts = { scheduled: 0, completed: 0, cancelled: 0 };
    for (const { status, amount } of rows) counts[status] = Number(amount);
    return { ...counts, total: counts.scheduled + counts.completed + counts.cancelled };
  }

  async list({ status, from, to, cursor, limit }: ListAppointments, customerEmail?: string): Promise<Appointment[]> {
    const predicates: string[] = [];
    const parameters: SqlParameter[] = [];
    if (customerEmail !== undefined) {
      predicates.push(customerEmailMatches);
      parameters.push(customerEmail);
    }
    if (status) {
      predicates.push("status = ?");
      parameters.push(status);
    }
    if (from) {
      predicates.push("starts_at >= ?");
      parameters.push(from);
    }
    if (to) {
      predicates.push("starts_at < ?");
      parameters.push(to);
    }
    if (cursor) {
      predicates.push("(starts_at > ? OR (starts_at = ? AND id > ?))");
      parameters.push(cursor.startsAt, cursor.startsAt, cursor.id);
    }
    const where = predicates.length ? `WHERE ${predicates.join(" AND ")}` : "";
    const [rows] = await this.database.execute<AppointmentRow[]>(`
      SELECT ${fields} FROM appointments ${where} ORDER BY starts_at, id LIMIT ?
    `, [...parameters, limit + 1]);
    return rows;
  }
}
