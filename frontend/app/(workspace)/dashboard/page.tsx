import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CalendarPlus, CircleCheck, CircleX, Clock3, UserPlus, Users } from "lucide-react";
import { Avatar, ButtonLink, EmptyState, StatusPill } from "@/components/workspace/primitives";
import { readFromBackend, requestTime, requireOrganizationSession } from "@/lib/backend";
import type { Dashboard, SearchQuery } from "@/lib/contracts";
import { calendarDay, clockTime, formatDate, fromCalendarTime, shiftDay } from "@/lib/schedule";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

const periods = [7, 30, 90] as const;

export default function DashboardPage({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  return <Suspense fallback={<div className="workspace-panel p-6 text-sm text-subtle" role="status">Loading overview…</div>}>
    <DashboardContent searchParams={searchParams} />
  </Suspense>;
}

async function DashboardContent({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  const [{ token }, { period }] = await Promise.all([requireOrganizationSession(true), searchParams]);
  const days = periods.find((option) => String(option) === period) ?? 30;
  const today = calendarDay(requestTime());
  const from = fromCalendarTime(`${shiftDay(today, 1 - days)}T00:00`);
  const to = fromCalendarTime(`${shiftDay(today, 1)}T00:00`);
  if (!from || !to) throw new Error("Invalid calendar range.");

  const result = await readFromBackend<Dashboard>(`/admin/dashboard?${new URLSearchParams({ from, to })}`, token);
  const { appointments, users } = result;
  const metrics = [
    { label: "Total appointments", value: appointments.total, icon: CalendarDays, colors: "bg-[#ebe5ff] text-[#6544d5]" },
    { label: "Scheduled", value: appointments.scheduled, icon: Clock3, colors: "bg-[#e9edff] text-[#4b56c7]" },
    { label: "Completed", value: appointments.completed, icon: CircleCheck, colors: "bg-[#ddf4e9] text-[#22785a]" },
    { label: "Cancelled", value: appointments.cancelled, icon: CircleX, colors: "bg-[#fbe7ee] text-[#ad4162]" },
  ];

  return (
    <>
      <section className="workspace-hero relative isolate overflow-hidden rounded-[22px] px-6 py-7 text-white sm:px-8 sm:py-8">
        <div className="workspace-orbit pointer-events-none absolute -top-29 right-[12%] -z-10 size-64 rounded-full sm:-top-32 sm:right-[17%] sm:size-80" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-9 -bottom-20 -z-10 size-64 rounded-full border border-white/25" aria-hidden="true" />
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex items-center gap-2 text-xs font-medium tracking-[.02em] text-[#ece2ff]">
              <CalendarDays className="size-4" aria-hidden="true" />{formatDate(today + "T12:00:00Z", { weekday: "long", month: "long", day: "numeric" })}
            </p>
            <h1 className="mt-3 text-4xl leading-none font-semibold tracking-[-.06em] sm:text-[48px]">Overview</h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#eee7ff]">Track bookings and manage customer and team accounts.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/appointments/new" variant="outline" className="border-white/35 bg-transparent text-white hover:bg-white/15 hover:text-white">
              <CalendarPlus aria-hidden="true" />New appointment
            </ButtonLink>
            <ButtonLink href="/users/new" className="bg-white text-[#432684] hover:bg-[#f0e9ff]">
              <UserPlus aria-hidden="true" />Add customer
            </ButtonLink>
          </div>
        </div>
      </section>

      <section aria-labelledby="appointment-summary" className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="appointment-summary" className="text-lg font-semibold tracking-tight">Appointment summary</h2>
            <p className="mt-0.5 text-xs text-subtle">{formatDate(result.range.from, { month: "short", day: "numeric", year: "numeric" })} – {formatDate(new Date(new Date(result.range.to).getTime() - 1), { month: "short", day: "numeric", year: "numeric" })}</p>
          </div>
          <nav aria-label="Dashboard reporting period" className="flex gap-0.5 rounded-lg border border-line bg-white p-1">
            {periods.map((option) => (
              <Link key={option} href={`/dashboard?period=${option}`} aria-current={option === days ? "page" : undefined}
                className={cn("rounded-md px-2.5 py-1.5 text-xs font-medium", option === days ? "bg-violet-soft text-[#5134b8]" : "text-subtle hover:bg-workspace")}>
                {option} days
              </Link>
            ))}
          </nav>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {metrics.map(({ label, value, icon: Icon, colors }) => (
            <article key={label} className="workspace-panel flex min-w-0 flex-col items-start gap-3 p-4 sm:p-5">
              <span className={cn("grid size-9 place-items-center rounded-[10px]", colors)}><Icon className="size-[18px]" aria-hidden="true" /></span>
              <div>
                <p className="text-[29px] leading-tight font-semibold tracking-[-.06em] tabular-nums">{value.toLocaleString("en-US")}</p>
                <p className="mt-0.5 text-xs font-medium text-subtle sm:text-sm">{label}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(290px,1fr)]">
        <section aria-labelledby="upcoming-heading" className="workspace-panel min-w-0">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
            <div>
              <h2 id="upcoming-heading" className="font-semibold tracking-tight">Upcoming appointments</h2>
              <p className="mt-0.5 text-xs text-subtle">The next five bookings on your calendar</p>
            </div>
            <Link href="/appointments?status=scheduled&upcoming=true" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
              View all <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </header>
          {appointments.upcoming.length ? (
            <ul className="divide-y divide-line">
              {appointments.upcoming.map((appointment) => (
                <li key={appointment.id}>
                  <Link href={`/appointments/${appointment.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-workspace">
                    <Avatar name={appointment.customerName} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{appointment.customerName}</p>
                      <p className="mt-0.5 text-xs text-subtle">{formatDate(appointment.startsAt, { weekday: "short", month: "short", day: "numeric" })} · {clockTime(appointment.startsAt)}</p>
                    </div>
                    <StatusPill status="scheduled" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CalendarDays aria-hidden="true" />} title="No upcoming appointments"
              description="New bookings will appear here once they’re scheduled." />
          )}
        </section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Breakdown appointments={appointments} />
          <section aria-labelledby="team-heading" className="workspace-panel p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e8edf9] text-[#4f60a0]"><Users className="size-[18px]" aria-hidden="true" /></span>
              <div className="flex-1">
                <h2 id="team-heading" className="text-sm font-semibold">Team activity</h2>
                <p className="mt-0.5 text-xs text-subtle">{users.active - users.customers + users.disabledCustomers} active · {users.disabled - users.disabledCustomers} disabled</p>
              </div>
              <Link href="/staff" className="text-xs font-semibold text-primary hover:underline">Manage</Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

function Breakdown({ appointments }: { appointments: Dashboard["appointments"] }) {
  const total = appointments.total;
  const scheduled = total ? appointments.scheduled / total * 100 : 0;
  const completed = total ? appointments.completed / total * 100 : 0;
  const ring = total
    ? `conic-gradient(#7655ef 0 ${scheduled}%, #43ae89 ${scheduled}% ${scheduled + completed}%, #dc7598 ${scheduled + completed}% 100%)`
    : "#edeaf5";
  const items = [
    { label: "Scheduled", color: "#7655ef", count: appointments.scheduled },
    { label: "Completed", color: "#43ae89", count: appointments.completed },
    { label: "Cancelled", color: "#dc7598", count: appointments.cancelled },
  ];

  return (
    <section aria-labelledby="breakdown-heading" className="workspace-panel p-5">
      <h2 id="breakdown-heading" className="font-semibold tracking-tight">Status breakdown</h2>
      <div className="mt-4 flex items-center gap-5">
        <div className="grid size-24 shrink-0 place-items-center rounded-full p-[9px]" style={{ background: ring }} aria-hidden="true">
          <div className="grid size-full place-content-center rounded-full bg-white text-center">
            <span className="text-xl leading-none font-semibold tabular-nums">{total.toLocaleString("en-US")}</span>
            <span className="mt-1 text-[10px] text-subtle">Total</span>
          </div>
        </div>
        <ul className="min-w-0 flex-1 space-y-2.5">
          {items.map(({ label, color, count }) => (
            <li key={label} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-subtle"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />{label}</span>
              <span className="font-semibold tabular-nums">{count.toLocaleString("en-US")}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
