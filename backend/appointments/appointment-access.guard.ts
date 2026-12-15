import { ForbiddenException, Injectable } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthSession } from "../auth/auth-session";

export const AllowCustomerAppointmentRead = Reflector.createDecorator<boolean>();

@Injectable()
export class AppointmentAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const { authSession } = context.switchToHttp().getRequest<{ authSession?: AuthSession }>();
    if (authSession?.user.role === "customer" && !this.reflector.get(AllowCustomerAppointmentRead, context.getHandler())) {
      throw new ForbiddenException("Staff access required.");
    }
    return true;
  }
}
