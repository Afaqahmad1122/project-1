import { Module } from "@nestjs/common";
import { AppointmentsModule } from "./appointments/appointments.module";
import { DatabaseModule } from "./db/database.module";
import { HealthController } from "./routes/health.controller";

@Module({
  imports: [DatabaseModule, AppointmentsModule],
  controllers: [HealthController],
})
export class AppModule {}
