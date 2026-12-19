import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AllowCustomerAppointmentRead, AppointmentAccessGuard } from "../appointments/appointment-access.guard";
import type { OrganizationRequest } from "../auth/auth-session";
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
  list(@Req() { customerEmail, organizationId }: OrganizationRequest, @Query() query: unknown) {
    return this.appointments.list(organizationId, parseAppointmentInput(listAppointments, query), customerEmail);
  }

  @Get("availability")
  availability(@Req() { organizationId }: OrganizationRequest, @Query() query: unknown) {
    return this.appointments.availability(organizationId, parseAppointmentInput(appointmentAvailability, query));
  }

  @Get(":id")
  @AllowCustomerAppointmentRead(true)
  get(@Req() { customerEmail, organizationId }: OrganizationRequest, @Param("id") id: string) {
    return this.appointments.get(organizationId, parseAppointmentInput(appointmentId, id), { customerEmail });
  }

  @Post()
  create(@Req() { organizationId }: OrganizationRequest, @Body() body: unknown, @Headers("idempotency-key") key: unknown) {
    return this.appointments.create(
      organizationId, parseAppointmentInput(createAppointment, body), parseAppointmentInput(idempotencyKey, key),
    );
  }

  @Patch(":id/schedule")
  reschedule(@Req() { organizationId }: OrganizationRequest, @Param("id") id: string, @Body() body: unknown) {
    return this.appointments.reschedule(
      organizationId, parseAppointmentInput(appointmentId, id), parseAppointmentInput(scheduleAppointment, body),
    );
  }

  @Post(":id/cancel")
  @HttpCode(200)
  cancel(@Req() { organizationId }: OrganizationRequest, @Param("id") id: string) {
    return this.appointments.changeStatus(organizationId, parseAppointmentInput(appointmentId, id), "cancelled");
  }

  @Post(":id/complete")
  @HttpCode(200)
  complete(@Req() { organizationId }: OrganizationRequest, @Param("id") id: string) {
    return this.appointments.changeStatus(organizationId, parseAppointmentInput(appointmentId, id), "completed");
  }
}
