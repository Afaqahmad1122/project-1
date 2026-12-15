import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AppointmentForm } from "@/components/workspace/appointment-form";
import { BackLink, PageHeading } from "@/components/workspace/primitives";
import { requestTime, requireTeamSession } from "@/lib/backend";
import { toCalendarInput } from "@/lib/schedule";

export const metadata: Metadata = { title: "New appointment" };

export default function NewAppointmentPage() {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading booking form…</p>}><BookingPage /></Suspense>;
}

async function BookingPage() {
  await requireTeamSession();
  return (
    <>
      <BackLink href="/appointments">Appointments</BackLink>
      <PageHeading title="New appointment" description="Add the customer details and choose a time to book." />
      <AppointmentForm idempotencyKey={randomUUID()} minimumTime={toCalendarInput(requestTime().toISOString())} />
    </>
  );
}
