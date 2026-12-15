import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module";
import { AppointmentsModule } from "./appointments/appointments.module";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./db/database.module";
import { HealthController } from "./routes/health.controller";

@Module({
  imports: [DatabaseModule, AuthModule, AppointmentsModule, AdminModule],
  controllers: [HealthController],
})
export class AppModule {}
