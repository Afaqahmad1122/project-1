import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AdminGuard } from "../admin/admin.guard";
import { SessionGuard } from "../auth/session.guard";
import { AdminService } from "../services/admin.service";
import {
  accountsQuery, createManagedAccount, dashboardQuery, parseAdminInput, resetStaffPassword, staffStatus,
} from "../validation/admin.validation";
import { resourceId } from "../validation/request.validation";

@Controller("admin")
@UseGuards(SessionGuard, AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("dashboard")
  dashboard(@Query() query: unknown) {
    return this.admin.dashboard(parseAdminInput(dashboardQuery, query));
  }

  @Get("users")
  listAccounts(@Query() query: unknown) {
    const { afterId, limit, role } = parseAdminInput(accountsQuery, query);
    return this.admin.listAccounts(afterId, limit, role === "customer");
  }

  @Post("users")
  createAccount(@Body() body: unknown) {
    const { email, password, role } = parseAdminInput(createManagedAccount, body);
    return this.admin.createAccount(email, password, role ?? "staff");
  }

  @Patch("users/:id/status")
  setStaffStatus(@Param("id") id: string, @Body() body: unknown) {
    const { disabled } = parseAdminInput(staffStatus, body);
    return this.admin.setStaffStatus(parseAdminInput(resourceId, id), disabled);
  }

  @Post("users/:id/reset-password")
  @HttpCode(204)
  async resetStaffPassword(@Param("id") id: string, @Body() body: unknown) {
    const { password } = parseAdminInput(resetStaffPassword, body);
    await this.admin.resetStaffPassword(parseAdminInput(resourceId, id), password);
  }
}
