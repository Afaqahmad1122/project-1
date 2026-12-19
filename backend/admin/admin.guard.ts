import { ForbiddenException, Injectable } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import type { OrganizationRequest } from "../auth/auth-session";

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<OrganizationRequest>();
    const user = request.authSession?.user;
    if (user?.role !== "admin" || user.organizationId === null) {
      throw new ForbiddenException("Organization admin access required.");
    }
    request.organizationId = user.organizationId;
    return true;
  }
}

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<OrganizationRequest>();
    if (request.authSession?.user.role !== "super_admin") {
      throw new ForbiddenException("Super admin access required.");
    }
    return true;
  }
}
