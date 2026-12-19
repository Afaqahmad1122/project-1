import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { superAdminUsername } from "../auth/auth-session";

export const accountEmail = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const newPassword = z.string().min(15).max(128);
export const accountLogin = z.string().trim().toLowerCase().pipe(z.union([accountEmail, z.literal(superAdminUsername)]));

const loginSchema = z.strictObject({
  email: accountLogin,
  password: z.string().min(1).max(128),
});

export type LoginCredentials = z.infer<typeof loginSchema>;

export function parseLogin(input: unknown): LoginCredentials {
  const result = loginSchema.safeParse(input);
  if (!result.success) throw new BadRequestException("Provide a valid email or username and a password.");
  return result.data;
}
