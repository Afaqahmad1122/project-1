import { BadRequestException } from "@nestjs/common";
import { z } from "zod";

export const dateTime = z.iso.datetime({ offset: true })
  .refine((value) => !/\.\d{4,}/.test(value), "Use at most millisecond precision.")
  .transform((value) => new Date(value))
  .refine((value) => value.getUTCFullYear() >= 1000 && value.getUTCFullYear() <= 9999, "Date is outside the supported range.");

export function queryInteger(max: number) {
  return z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().min(1).max(max));
}

export const resourceId = queryInteger(4_294_967_295);

export function parseRequest<T>(schema: z.ZodType<T>, input: unknown, message: string): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  throw new BadRequestException({
    message,
    issues: result.error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
  });
}
