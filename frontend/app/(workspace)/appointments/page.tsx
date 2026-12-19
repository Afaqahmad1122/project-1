import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CalendarPlus, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, ButtonLink, EmptyState, PageHeading, StatusPill } from "@/components/workspace/primitives";
import { readFromBackend, requireOrganizationSession } from "@/lib/backend";
import type { Appointment, SearchQuery } from "@/lib/contracts";
import { clockTime, formatDate, fromCalendarTime, shiftDay } from "@/lib/schedule";

export const metadata: Metadata = { title: "Appointments" };

export default function AppointmentsPage({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  return <Suspense fallback={<div className="workspace-panel p-6 text-sm text-subtle" role="status">Loading appointments…</div>}>
    <AppointmentList searchParams={searchParams} />
  </Suspense>;
}

function validDay(value: SearchQuery[string]) {
  return typeof value === "string" && fromCalendarTime(`${value}T00:00`) ? value : "";
}

async function AppointmentList({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  const [{ token, user }, filters] = await Promise.all([requireOrganizationSession(), searchParams]);
  const canManage = user.role !== "customer";
  const status = typeof filters.status === "string" && ["scheduled", "completed", "cancelled"].includes(filters.status) ? filters.status : "";
  const from = validDay(filters.from);
  const through = validDay(filters.through);
  const invalidRange = Boolean(from && through && from > through);
  const upcoming = filters.upcoming === "true";
  const cursor = typeof filters.cursor === "string" && /^[\w-]{1,128}$/.test(filters.cursor) ? filters.cursor : "";
  const query = new URLSearchParams({ limit: "20" });
  const viewQuery = new URLSearchParams();
  if (status) { query.set("status", status); viewQuery.set("status", status); }
  if (upcoming) { query.set("upcoming", "true"); viewQuery.set("upcoming", "true"); }
  if (from && !invalidRange) {
    query.set("from", fromCalendarTime(`${from}T00:00`) ?? "");
    viewQuery.set("from", from);
  }
  if (through && !invalidRange) {
    const end = fromCalendarTime(`${shiftDay(through, 1)}T00:00`);
    if (end) query.set("to", end);
    viewQuery.set("through", through);
  }
  if (cursor) query.set("cursor", cursor);

  const result = invalidRange
    ? { data: [], nextCursor: null }
    : await readFromBackend<{ data: Appointment[]; nextCursor: string | null }>(`/appointments?${query}`, token);
  const firstPage = viewQuery.size ? `/appointments?${viewQuery}` : "/appointments";
  const nextPage = new URLSearchParams(viewQuery);
  if (result.nextCursor) nextPage.set("cursor", result.nextCursor);

  return (
    <>
      <PageHeading title={canManage ? "Appointments" : "My appointments"}
        description={canManage ? "Book visits, check availability, and manage your calendar." : "View appointments booked with your account email."}
        action={canManage && <ButtonLink href="/appointments/new"><CalendarPlus aria-hidden="true" /> New appointment</ButtonLink>} />

      <section aria-label="Appointment list" className="workspace-panel overflow-hidden">
        <form action="/appointments" method="get" className="flex flex-wrap items-end gap-3 border-b border-line p-4 sm:p-5">
          <label className="grid min-w-[132px] flex-1 gap-2 text-sm font-medium sm:flex-none">
            <span>Status</span>
            <select name="status" aria-label="Status" defaultValue={status} className="workspace-select">
              <option value="">All statuses</option><option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option><option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label className="grid min-w-[132px] flex-1 gap-2 text-sm font-medium sm:flex-none">
            <span>Schedule</span>
            <select name="upcoming" aria-label="Schedule" defaultValue={upcoming ? "true" : ""} className="workspace-select">
              <option value="">All appointments</option><option value="true">Upcoming only</option>
            </select>
          </label>
          <label className="grid min-w-[128px] flex-1 gap-2 text-sm font-medium sm:flex-none">
            <span>From</span>
            <Input name="from" type="date" defaultValue={from} className="workspace-input h-10" />
          </label>
          <label className="grid min-w-[128px] flex-1 gap-2 text-sm font-medium sm:flex-none">
            <span>Through</span>
            <Input name="through" type="date" defaultValue={through} className="workspace-input h-10" />
          </label>
          <Button type="submit" variant="outline" className="workspace-button h-10">Apply filters</Button>
          {(status || upcoming || from || through) && <Link href="/appointments" className="self-center text-sm font-medium text-primary hover:underline">Clear</Link>}
        </form>

        {result.data.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-line bg-workspace text-xs font-medium text-subtle">
                <tr><th scope="col" className="px-5 py-3 font-medium">Customer</th><th scope="col" className="px-4 py-3 font-medium">Date and time</th>
                  <th scope="col" className="px-4 py-3 font-medium">Reason</th><th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col"><span className="sr-only">Open appointment</span></th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((appointment) => (
                  <tr key={appointment.id} className="hover:bg-workspace/65">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={appointment.customerName} />
                        <div>
                          <Link href={`/appointments/${appointment.id}`} className="font-semibold text-ink hover:text-primary">{appointment.customerName}</Link>
                          <p className="mt-0.5 max-w-40 truncate text-xs text-subtle">{appointment.customerEmail ?? appointment.customerPhone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <p className="font-medium">{formatDate(appointment.startsAt, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</p>
                      <p className="mt-0.5 text-xs text-subtle">{clockTime(appointment.startsAt)} – {clockTime(appointment.endsAt)}</p>
                    </td>
                    <td className="max-w-[210px] truncate px-4 py-3.5 text-subtle" title={appointment.reason}>{appointment.reason}</td>
                    <td className="px-4 py-3.5"><StatusPill status={appointment.status} /></td>
                    <td className="pr-5 text-right"><Link href={`/appointments/${appointment.id}`} aria-label={`View appointment for ${appointment.customerName}`}
                      className="inline-flex size-8 items-center justify-center rounded-lg text-subtle hover:bg-violet-soft hover:text-primary"><ChevronRight className="size-4" aria-hidden="true" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<CalendarDays aria-hidden="true" />} title={invalidRange ? "Check the date range" : "No appointments to show"}
            description={invalidRange ? "The final date must be on or after the first date." : status || from || through || upcoming
              ? "Try a different status or date range." : canManage ? "Create a booking to start building your calendar."
                : "Appointments booked with your account email will appear here."}
            action={status || from || through || upcoming ? <ButtonLink href="/appointments" variant="outline">Clear filters</ButtonLink>
              : canManage && <ButtonLink href="/appointments/new" variant="outline">New appointment</ButtonLink>} />
        )}

        {(cursor || result.nextCursor) && <div className="flex items-center justify-between border-t border-line p-4 sm:px-5">
          {cursor ? <ButtonLink href={firstPage} variant="outline">First page</ButtonLink> : <span />}
          {result.nextCursor && <ButtonLink href={`/appointments?${nextPage}`} variant="outline">Next page <ArrowRight aria-hidden="true" /></ButtonLink>}
        </div>}
      </section>
    </>
  );
}
