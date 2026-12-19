import { timingSafeEqual } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthService, tokenDigest } from "../services/auth.service";
import type { AuthSession } from "./auth-session";

export const AllowAppointmentServiceToken = Reflector.createDecorator<boolean>();

type SessionRequest = {
  headers: { authorization?: string };
  authSession?: AuthSession;
  appointmentService?: boolean;
};

@Injectable()
export class SessionGuard implements CanActivate {
  private readonly serviceTokenHash: Buffer | undefined;

  constructor(private readonly auth: AuthService, private readonly reflector: Reflector) {
    const token = process.env.APPOINTMENTS_API_TOKEN;
    this.serviceTokenHash = token ? tokenDigest(token) : undefined;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const response = http.getResponse<{ setHeader(name: string, value: string): void }>();
    const request = http.getRequest<SessionRequest>();
    response.setHeader("Cache-Control", "no-store");

    const token = request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (token) {
      const allowServiceToken = this.reflector.getAllAndOverride(AllowAppointmentServiceToken, [
        context.getHandler(), context.getClass(),
      ]);
      if (allowServiceToken && this.serviceTokenHash && timingSafeEqual(tokenDigest(token), this.serviceTokenHash)) {
        request.appointmentService = true;
        return true;
      }

      const session = await this.auth.verifySession(token);
      if (session) {
        request.authSession = session;
        return true;
      }
    }
    response.setHeader("WWW-Authenticate", "Bearer");
    throw new UnauthorizedException();
  }
}
