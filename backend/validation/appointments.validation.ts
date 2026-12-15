import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { appointmentStatuses, maxDurationMinutes } from "../appointments/appointment";

const dateTime = z.iso.datetime({ offset: true })
  .refine((value) => !/\.\d{4,}/.test(value), "Use at most millisecond precision.")
  .transform((value) => new Date(value))
  .refine((value) => value.getUTCFullYear() >= 1000 && value.getUTCFullYear() <= 9999, "Date is outside the supported range.");

function queryInteger(max: number) {
  return z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().min(1).max(max));
}

export const appointmentId = queryInteger(4_294_967_295);

const schedule = {
  startsAt: dateTime,
  durationMinutes: z.number().int().min(1).max(maxDurationMinutes),
};

export const scheduleAppointment = z.strictObject(schedule);

export const appointmentAvailability = z.strictObject({
  startsAt: dateTime,
  durationMinutes: queryInteger(maxDurationMinutes),
});

export const createAppointment = z.strictObject({
  ...schedule,
  customerName: z.string().trim().min(1).max(120),
  customerEmail: z.string().trim().pipe(z.email().max(254)).optional(),
  customerPhone: z.string().trim().max(32).regex(/^\+?[\d ().-]+$/)
    .refine((value) => /\d/.test(value), "Include a digit in the phone number.").optional(),
  reason: z.string().trim().min(1).max(500),
}).refine((value) => value.customerEmail !== undefined || value.customerPhone !== undefined, {
  message: "Provide a customer email or phone number.",
  path: ["customerEmail"],
});

export const idempotencyKey = z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/).optional();

const cursorContent = z.tuple([dateTime, z.number().int().min(1).max(4_294_967_295)]);

const cursor = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/).transform((value, ctx) => {
  try {
    const parsed = cursorContent.safeParse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));
    if (parsed.success) return { startsAt: parsed.data[0], id: parsed.data[1] };
  } catch {
    // Invalid encoded JSON is reported through the same validation error.
  }
  ctx.addIssue({ code: "custom", message: "Invalid appointment cursor." });
  return z.NEVER;
});

export const listAppointments = z.strictObject({
  status: z.enum(appointmentStatuses).optional(),
  from: dateTime.optional(),
  to: dateTime.optional(),
  upcoming: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  limit: queryInteger(100).optional().default(25),
  cursor: cursor.optional(),
}).refine((value) => !value.from || !value.to || value.from < value.to, {
  message: "The end of the range must be after the start.",
  path: ["to"],
});

export type AppointmentSchedule = z.infer<typeof scheduleAppointment>;
export type CreateAppointment = z.infer<typeof createAppointment>;
export type ListAppointments = z.infer<typeof listAppointments>;

export function parseAppointmentInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  throw new BadRequestException({
    message: "Invalid appointment request.",
    issues: result.error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
  });
}
