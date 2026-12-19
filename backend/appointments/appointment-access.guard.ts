import { ForbiddenException, Injectable } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { existingOrganizationId, type OrganizationRequest } from "../auth/auth-session";

export const AllowCustomerAppointmentRead = Reflector.createDecorator<boolean>();

@Injectable()
export class AppointmentAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<OrganizationRequest>();
    if (request.appointmentService) {
      request.organizationId = existingOrganizationId;
      return true;
    }
    const user = request.authSession?.user;
    if (!user || user.organizationId === null) throw new ForbiddenException("Organization access required.");
    if (user.role === "customer") {
      if (!user.email || !this.reflector.get(AllowCustomerAppointmentRead, context.getHandler())) {
        throw new ForbiddenException("Staff access required.");
      }
      request.customerEmail = user.email;
    }
    request.organizationId = user.organizationId;
    return true;
  }
}
