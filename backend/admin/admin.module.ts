import { Module } from "@nestjs/common";
import { AppointmentsModule } from "../appointments/appointments.module";
import { AuthModule } from "../auth/auth.module";
import { AdminController } from "../routes/admin.controller";
import { AdminService } from "../services/admin.service";
import { AdminGuard } from "./admin.guard";

@Module({
  imports: [AuthModule, AppointmentsModule],
  controllers: [AdminController],
  providers: [AdminGuard, AdminService],
})
export class AdminModule {}
