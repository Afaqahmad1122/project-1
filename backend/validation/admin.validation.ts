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

export const accountsQuery = z.strictObject({
  afterId: resourceId.optional().default(0),
  limit: queryInteger(100).optional().default(25),
  role: z.literal("customer").optional(),
});

export const createManagedAccount = z.strictObject({
  email: accountEmail,
  password: newPassword,
  role: z.literal("customer").optional(),
});
export const staffStatus = z.strictObject({ disabled: z.boolean() });
export const resetStaffPassword = z.strictObject({ password: newPassword });

export type DashboardQuery = z.infer<typeof dashboardQuery>;

export function parseAdminInput<T>(schema: z.ZodType<T>, input: unknown): T {
  return parseRequest(schema, input, "Invalid admin request.");
}
