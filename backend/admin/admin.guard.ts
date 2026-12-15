import { ForbiddenException, Injectable } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import type { AuthSession } from "../auth/auth-session";

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ authSession?: AuthSession }>();
    if (request.authSession?.user.role !== "admin") throw new ForbiddenException("Admin access required.");
    return true;
  }
}
