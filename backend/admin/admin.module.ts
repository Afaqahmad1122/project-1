import { Module } from "@nestjs/common";
import { AppointmentsModule } from "../appointments/appointments.module";
import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../db/database.module";
import { MedicinesRepository } from "../repositories/medicines.repository";
import { AdminController, OrganizationsController } from "../routes/admin.controller";
import { AdminService } from "../services/admin.service";
import { AdminGuard, SuperAdminGuard } from "./admin.guard";

@Module({
  imports: [AuthModule, AppointmentsModule, DatabaseModule],
  controllers: [AdminController, OrganizationsController],
  providers: [AdminGuard, AdminService, MedicinesRepository, SuperAdminGuard],
})
export class AdminModule {}
