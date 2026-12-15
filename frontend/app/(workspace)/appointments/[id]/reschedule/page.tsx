import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppointmentForm } from "@/components/workspace/appointment-form";
import { BackLink, PageHeading } from "@/components/workspace/primitives";
import { loadAppointment, requestTime, requireTeamSession } from "@/lib/backend";
import { toCalendarInput } from "@/lib/schedule";

export const metadata: Metadata = { title: "Reschedule appointment" };

export default function ReschedulePage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading appointment…</p>}><RescheduleForm params={params} /></Suspense>;
}

async function RescheduleForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireTeamSession();
  const appointment = await loadAppointment(id);
  const now = requestTime();
  if (appointment.status !== "scheduled" || Date.parse(appointment.startsAt) <= now.getTime()) redirect(`/appointments/${id}`);
  const duration = (Date.parse(appointment.endsAt) - Date.parse(appointment.startsAt)) / 60_000;

  return (
    <>
      <BackLink href={`/appointments/${id}`}>Appointment details</BackLink>
      <PageHeading title="Reschedule appointment" description={`Choose a new time for ${appointment.customerName}.`} />
      <AppointmentForm appointment={appointment} initialTime={toCalendarInput(appointment.startsAt)}
        initialDuration={String(Math.round(duration))} minimumTime={toCalendarInput(now.toISOString())} />
    </>
  );
}
