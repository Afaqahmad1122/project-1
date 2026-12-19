import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarDays, Clock3, Mail, Phone, Pencil } from "lucide-react";
import { changeAppointment } from "@/app/actions/appointments";
import { ActionDialog } from "@/components/workspace/action-dialog";
import { Avatar, BackLink, ButtonLink, Notice, StatusPill } from "@/components/workspace/primitives";
import { loadAppointment, requestTime, requireOrganizationSession } from "@/lib/backend";
import type { SearchQuery } from "@/lib/contracts";
import { clockTime, formatDate } from "@/lib/schedule";

export const metadata: Metadata = { title: "Appointment details" };

const notices = new Map([
  ["created", "Appointment booked."], ["rescheduled", "Appointment rescheduled."],
  ["cancelled", "Appointment cancelled."], ["completed", "Appointment marked completed."],
]);

type Props = { params: Promise<{ id: string }>; searchParams: Promise<SearchQuery> };

export default function AppointmentPage(props: Props) {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading appointment…</p>}><Detail {...props} /></Suspense>;
}

async function Detail({ params, searchParams }: Props) {
  const [{ id }, { notice }] = await Promise.all([params, searchParams]);
  const [appointment, { user }] = await Promise.all([loadAppointment(id), requireOrganizationSession()]);
  const canManage = user.role !== "customer";
  const message = typeof notice === "string" ? notices.get(notice) : undefined;
  const duration = (Date.parse(appointment.endsAt) - Date.parse(appointment.startsAt)) / 60_000;
  const scheduled = canManage && appointment.status === "scheduled";
  const now = requestTime().getTime();
  const canReschedule = scheduled && Date.parse(appointment.startsAt) > now;
  const canComplete = scheduled && Date.parse(appointment.endsAt) <= now;

  return (
    <>
      <BackLink href="/appointments">{canManage ? "Appointments" : "My appointments"}</BackLink>
      {canManage && message && <Notice>{message}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <Avatar name={appointment.customerName} className="size-12 text-sm" />
          <div className="min-w-0">
            <h1 className="break-words text-3xl font-semibold tracking-[-.045em] sm:text-4xl">{appointment.customerName}</h1>
            <div className="mt-2"><StatusPill status={appointment.status} /></div>
          </div>
        </div>
        {canReschedule && <ButtonLink href={`/appointments/${id}/reschedule`} variant="outline"><Pencil aria-hidden="true" /> Reschedule</ButtonLink>}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(280px,1fr)]">
        <section className="workspace-panel px-5 py-5 sm:px-6" aria-labelledby="booking-details">
          <h2 id="booking-details" className="font-semibold">Booking details</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-workspace p-4">
              <CalendarDays className="mb-2 size-4 text-primary" aria-hidden="true" />
              <p className="text-xs text-subtle">Date</p>
              <p className="mt-1 text-sm font-semibold">{formatDate(appointment.startsAt, { weekday: "long", month: "short", day: "numeric", year: "numeric" })}</p>
            </div>
            <div className="rounded-xl bg-workspace p-4">
              <Clock3 className="mb-2 size-4 text-primary" aria-hidden="true" />
              <p className="text-xs text-subtle">Time · Asia/Karachi</p>
              <p className="mt-1 text-sm font-semibold">{clockTime(appointment.startsAt)} – {clockTime(appointment.endsAt)}</p>
              <p className="mt-1 text-xs text-subtle">{Math.round(duration)} minutes</p>
            </div>
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-sm font-semibold">Reason for appointment</p>
            <p className="mt-2 text-sm leading-relaxed wrap-break-word whitespace-pre-wrap text-subtle">{appointment.reason}</p>
          </div>
        </section>

        <section className="workspace-panel px-5 py-5 sm:px-6" aria-labelledby="customer-contact">
          <h2 id="customer-contact" className="font-semibold">Customer contact</h2>
          <dl className="mt-4 space-y-4">
            {appointment.customerEmail && <div className="flex items-start gap-3">
              <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0"><dt className="text-xs text-subtle">Email address</dt>
                <dd className="mt-1 text-sm font-medium wrap-break-word"><a href={`mailto:${appointment.customerEmail}`} className="hover:underline">{appointment.customerEmail}</a></dd></div>
            </div>}
            {appointment.customerPhone && <div className="flex items-start gap-3">
              <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <div><dt className="text-xs text-subtle">Phone number</dt>
                <dd className="mt-1 text-sm font-medium"><a href={`tel:${appointment.customerPhone.replace(/[^+\d]/g, "")}`} className="hover:underline">{appointment.customerPhone}</a></dd></div>
            </div>}
          </dl>
        </section>
      </div>
      {scheduled && <section aria-label="Appointment actions" className="flex flex-wrap gap-2">
        {canComplete && <ActionDialog label="Mark completed" title="Complete appointment?" description="Mark this visit as completed in the appointment history."
          submit="Mark completed" action={changeAppointment.bind(null, appointment.id, "complete")} />}
        <ActionDialog label="Cancel appointment" title="Cancel appointment?" description="The time slot will become available and the cancelled appointment will stay in the history."
          submit="Cancel appointment" danger action={changeAppointment.bind(null, appointment.id, "cancel")} />
      </section>}
    </>
  );
}
