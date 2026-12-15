import { createHash, timingSafeEqual } from "node:crypto";
import { Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest();
}

@Injectable()
export class AppointmentAccessGuard implements CanActivate {
  private readonly expectedHash: Buffer | undefined;

  constructor() {
    const token = process.env.APPOINTMENTS_API_TOKEN;
    this.expectedHash = token ? hashToken(token) : undefined;
  }

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const response = http.getResponse<{ setHeader(name: string, value: string): void }>();
    response.setHeader("Cache-Control", "no-store");
    if (!this.expectedHash) throw new ServiceUnavailableException("Appointment access is not configured.");

    const { headers } = http.getRequest<{ headers: { authorization?: string } }>();
    const token = headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token || !timingSafeEqual(hashToken(token), this.expectedHash)) {
      response.setHeader("WWW-Authenticate", "Bearer");
      throw new UnauthorizedException();
    }
    return true;
  }
}
