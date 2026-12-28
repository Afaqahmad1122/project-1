import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AdminGuard, SuperAdminGuard } from "../admin/admin.guard";
import type { AuthSession, OrganizationRequest } from "../auth/auth-session";
import { SessionGuard } from "../auth/session.guard";
import { AdminService } from "../services/admin.service";
import {
  accountsQuery, beforeIdQuery, createManagedAccount, createOrganization, dashboardQuery, medicineChanges, medicinesQuery,
  newMedicine, parseAdminInput, resetStaffPassword, staffStatus,
} from "../validation/admin.validation";
import { resourceId } from "../validation/request.validation";

type AdminRequest = OrganizationRequest & { authSession: AuthSession };

@Controller("admin")
@UseGuards(SessionGuard, AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("dashboard")
  dashboard(@Req() { organizationId }: OrganizationRequest, @Query() query: unknown) {
    return this.admin.dashboard(organizationId, parseAdminInput(dashboardQuery, query));
  }

  @Get("medicines")
  listMedicines(@Req() { organizationId }: OrganizationRequest, @Query() query: unknown) {
    return this.admin.listMedicines(organizationId, parseAdminInput(medicinesQuery, query));
  }

  @Post("medicines")
  createMedicine(@Req() { organizationId, authSession }: AdminRequest, @Body() body: unknown) {
    return this.admin.createMedicine(organizationId, parseAdminInput(newMedicine, body), authSession.user.id);
  }

  @Get("medicines/:id")
  getMedicine(@Req() { organizationId }: OrganizationRequest, @Param("id") id: string) {
    return this.admin.getMedicine(organizationId, parseAdminInput(resourceId, id));
  }

  @Get("medicines/:id/stock-history")
  getMedicineStockHistory(@Req() { organizationId }: OrganizationRequest, @Param("id") id: string) {
    return this.admin.getMedicineStockHistory(organizationId, parseAdminInput(resourceId, id));
  }

  @Patch("medicines/:id")
  updateMedicine(@Req() { organizationId, authSession }: AdminRequest, @Param("id") id: string, @Body() body: unknown) {
    return this.admin.updateMedicine(
      organizationId, parseAdminInput(resourceId, id), parseAdminInput(medicineChanges, body), authSession.user.id,
    );
  }

  @Get("users")
  listAccounts(@Req() { organizationId }: OrganizationRequest, @Query() query: unknown) {
    const { afterId, limit, role } = parseAdminInput(accountsQuery, query);
    return this.admin.listAccounts(organizationId, afterId, limit, role === "customer");
  }

  @Post("users")
  createAccount(@Req() { organizationId }: OrganizationRequest, @Body() body: unknown) {
    const { email, password, role } = parseAdminInput(createManagedAccount, body);
    return this.admin.createAccount(organizationId, email, password, role ?? "staff");
  }

  @Patch("users/:id/status")
  setStaffStatus(@Req() { organizationId }: OrganizationRequest, @Param("id") id: string, @Body() body: unknown) {
    const { disabled } = parseAdminInput(staffStatus, body);
    return this.admin.setStaffStatus(organizationId, parseAdminInput(resourceId, id), disabled);
  }

  @Post("users/:id/reset-password")
  @HttpCode(204)
  async resetStaffPassword(@Req() { organizationId }: OrganizationRequest, @Param("id") id: string, @Body() body: unknown) {
    const { password } = parseAdminInput(resetStaffPassword, body);
    await this.admin.resetStaffPassword(organizationId, parseAdminInput(resourceId, id), password);
  }
}

@Controller("platform/organizations")
@UseGuards(SessionGuard, SuperAdminGuard)
export class OrganizationsController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  list(@Query() query: unknown) {
    const { beforeId, limit } = parseAdminInput(beforeIdQuery, query);
    return this.admin.listOrganizations(beforeId, limit);
  }

  @Post()
  create(@Body() body: unknown) {
    const { name, adminEmail, password } = parseAdminInput(createOrganization, body);
    return this.admin.createOrganization(name, adminEmail, password);
  }
}
