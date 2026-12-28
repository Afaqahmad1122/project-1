import { z } from "zod";
import { accountEmail, newPassword } from "./auth.validation";
import { dateTime, parseRequest, queryInteger, resourceId } from "./request.validation";

export const dashboardQuery = z.strictObject({
  from: dateTime.optional(),
  to: dateTime.optional(),
}).refine(({ from, to }) => (!from && !to) || Boolean(from && to && from < to), {
  message: "Provide both dates, with to later than from.",
  path: ["to"],
});

const pagination = {
  afterId: resourceId.optional().default(0),
  limit: queryInteger(100).optional().default(25),
};

export const accountsQuery = z.strictObject({
  ...pagination,
  role: z.literal("customer").optional(),
});

export const beforeIdQuery = z.strictObject({
  beforeId: resourceId.optional(),
  limit: pagination.limit,
});

export const medicinesQuery = beforeIdQuery.extend({
  search: z.string().trim().max(120, "Use at most 120 characters for the search.").optional(),
  maxStock: z.string().regex(/^(0|[1-9]\d*)$/).transform(Number)
    .pipe(z.number().int().max(4_294_967_295)).optional(),
});

const medicineFields = {
  name: z.string().trim().min(1, "Enter a medicine name.").max(120, "Use at most 120 characters for the medicine name."),
  strength: z.string().trim().max(60, "Use at most 60 characters for the strength."),
  dosageForm: z.string().trim().max(60, "Use at most 60 characters for the dosage form."),
  stockQuantity: z.number("Enter a stock quantity.").int("Enter a whole number for stock quantity.")
    .min(0, "Stock quantity cannot be negative.").max(4_294_967_295, "Stock quantity cannot exceed 4,294,967,295."),
};

const stockChangeNote = z.string().trim().max(240, "Use at most 240 characters for the stock change note.");

export const newMedicine = z.strictObject({
  ...medicineFields,
  strength: medicineFields.strength.optional().default(""),
  dosageForm: medicineFields.dosageForm.optional().default(""),
  stockQuantity: medicineFields.stockQuantity.optional().default(0),
  stockChangeNote: stockChangeNote.optional(),
}).refine(({ stockQuantity, stockChangeNote: note }) => !note || stockQuantity > 0, {
  message: "Enter a starting stock quantity to add a stock change note.",
  path: ["stockChangeNote"],
});

export const medicineChanges = z.strictObject({ ...medicineFields, stockChangeNote }).partial()
  .refine((fields) => Object.keys(fields).length > 0, "Enter at least one medicine detail to update.")
  .refine(({ stockQuantity, stockChangeNote: note }) => note === undefined || stockQuantity !== undefined, {
    message: "Enter a stock quantity to add a stock change note.",
    path: ["stockChangeNote"],
  });

export const createOrganization = z.strictObject({
  name: z.string().trim().min(1, "Enter an organization name.").max(120),
  adminEmail: accountEmail,
  password: newPassword,
});

export const createManagedAccount = z.strictObject({
  email: accountEmail,
  password: newPassword,
  role: z.literal("customer").optional(),
});
export const staffStatus = z.strictObject({ disabled: z.boolean() });
export const resetStaffPassword = z.strictObject({ password: newPassword });

export type DashboardQuery = z.infer<typeof dashboardQuery>;
export type MedicinesQuery = z.infer<typeof medicinesQuery>;
export type NewMedicine = z.infer<typeof newMedicine>;
export type MedicineChanges = z.infer<typeof medicineChanges>;

export function parseAdminInput<T>(schema: z.ZodType<T>, input: unknown): T {
  return parseRequest(schema, input, "Invalid admin request.");
}
