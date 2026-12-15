import { BadRequestException } from "@nestjs/common";
import { z } from "zod";

export const accountEmail = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const newPassword = z.string().min(15).max(128);

const loginSchema = z.strictObject({
  email: accountEmail,
  password: z.string().min(1).max(128),
});

export type LoginCredentials = z.infer<typeof loginSchema>;

export function parseLogin(input: unknown): LoginCredentials {
  const result = loginSchema.safeParse(input);
  if (!result.success) throw new BadRequestException("Provide a valid email and password.");
  return result.data;
}
