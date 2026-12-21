import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, CircleAlert, CircleCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { AppointmentStatus } from "@/lib/contracts";
import { initials } from "@/lib/schedule";
import { cn } from "@/lib/utils";

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <span className={cn("grid size-9 place-items-center rounded-xl", inverse ? "bg-white/15 text-white" : "bg-primary text-white shadow-sm")}>
        <CalendarDays className="size-[19px]" aria-hidden="true" />
      </span>
      <span className={cn("text-xl font-bold tracking-[-.065em]", inverse ? "text-white" : "text-ink")}>Daybook</span>
    </div>
  );
}

export function ButtonLink({ href, children, variant = "default", className }: {
  href: string; children: ReactNode; variant?: "default" | "outline" | "ghost"; className?: string;
}) {
  return <Link href={href} className={cn(buttonVariants({ variant, size: "lg" }), "workspace-button h-10", className)}>{children}</Link>;
}

export function PageHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-[-.045em] text-ink sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-subtle">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex w-fit items-center gap-2 text-sm font-medium text-subtle hover:text-primary">
      <ArrowLeft className="size-4" aria-hidden="true" />{children}
    </Link>
  );
}

const statusStyle = {
  scheduled: { label: "Scheduled", colors: "bg-violet-soft text-[#573abb]" },
  completed: { label: "Completed", colors: "bg-[#e5f7ed] text-[#17664b]" },
  cancelled: { label: "Cancelled", colors: "bg-[#fbe9ef] text-[#a03553]" },
};

export function StatusPill({ status }: { status: AppointmentStatus }) {
  const { label, colors } = statusStyle[status];
  return (
    <Badge variant="secondary" className={cn("h-auto gap-1.5 px-2.5 py-1 text-[11px] font-semibold", colors)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{label}
    </Badge>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-violet-soft text-xs font-bold text-[#573abb]", className)}>
      {initials(name)}
    </span>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center px-5 py-8 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-violet-soft text-primary [&>svg]:size-5">{icon}</span>
      <p className="font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm leading-relaxed text-subtle">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  const Icon = error ? CircleAlert : CircleCheck;
  return (
    <div role={error ? "alert" : "status"} className={cn("flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm", error
      ? "border-[#f1c6d1] bg-[#fff2f5] text-[#972240]"
      : "border-[#c9e8d8] bg-[#edfaf3] text-[#196046]")}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{children}</span>
    </div>
  );
}
