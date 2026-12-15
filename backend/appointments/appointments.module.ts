import { Module } from "@nestjs/common";
import { DatabaseModule } from "../db/database.module";
import { AppointmentsRepository } from "../repositories/appointments.repository";
import { AppointmentsController } from "../routes/appointments.controller";
import { AppointmentsService } from "../services/appointments.service";
import { AppointmentAccessGuard } from "./appointment-access.guard";

@Module({
  imports: [DatabaseModule],
  controllers: [AppointmentsController],
  providers: [AppointmentAccessGuard, AppointmentsRepository, AppointmentsService],
})
export class AppointmentsModule {}
