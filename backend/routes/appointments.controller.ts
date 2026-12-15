import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AllowCustomerAppointmentRead, AppointmentAccessGuard } from "../appointments/appointment-access.guard";
import type { AuthSession } from "../auth/auth-session";
import { AllowAppointmentServiceToken, SessionGuard } from "../auth/session.guard";
import { AppointmentsService } from "../services/appointments.service";
import {
  appointmentAvailability, appointmentId, createAppointment, idempotencyKey,
  listAppointments, parseAppointmentInput, scheduleAppointment,
} from "../validation/appointments.validation";

@Controller("appointments")
@UseGuards(SessionGuard, AppointmentAccessGuard)
@AllowAppointmentServiceToken(true)
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  @AllowCustomerAppointmentRead(true)
  list(@Query() query: unknown, @Req() { authSession }: { authSession?: AuthSession }) {
    const customerEmail = authSession?.user.role === "customer" ? authSession.user.email : undefined;
    return this.appointments.list(parseAppointmentInput(listAppointments, query), customerEmail);
  }

  @Get("availability")
  availability(@Query() query: unknown) {
    return this.appointments.availability(parseAppointmentInput(appointmentAvailability, query));
  }

  @Get(":id")
  @AllowCustomerAppointmentRead(true)
  get(@Param("id") id: string, @Req() { authSession }: { authSession?: AuthSession }) {
    const customerEmail = authSession?.user.role === "customer" ? authSession.user.email : undefined;
    return this.appointments.get(parseAppointmentInput(appointmentId, id), { customerEmail });
  }

  @Post()
  create(@Body() body: unknown, @Headers("idempotency-key") key: unknown) {
    return this.appointments.create(
      parseAppointmentInput(createAppointment, body), parseAppointmentInput(idempotencyKey, key),
    );
  }

  @Patch(":id/schedule")
  reschedule(@Param("id") id: string, @Body() body: unknown) {
    return this.appointments.reschedule(
      parseAppointmentInput(appointmentId, id), parseAppointmentInput(scheduleAppointment, body),
    );
  }

  @Post(":id/cancel")
  @HttpCode(200)
  cancel(@Param("id") id: string) {
    return this.appointments.changeStatus(parseAppointmentInput(appointmentId, id), "cancelled");
  }

  @Post(":id/complete")
  @HttpCode(200)
  complete(@Param("id") id: string) {
    return this.appointments.changeStatus(parseAppointmentInput(appointmentId, id), "completed");
  }
}
