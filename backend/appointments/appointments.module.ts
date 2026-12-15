import { Module } from "@nestjs/common";
import { DatabaseModule } from "../db/database.module";
import { AppointmentsRepository } from "../repositories/appointments.repository";
import { AppointmentsController } from "../routes/appointments.controller";
import { AppointmentsService } from "../services/appointments.service";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsRepository, AppointmentsService],
  exports: [AppointmentsRepository],
})
export class AppointmentsModule {}
