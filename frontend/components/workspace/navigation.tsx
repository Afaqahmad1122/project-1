"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, CalendarDays, ChevronRight, ContactRound, LayoutDashboard, Pill, Users } from "lucide-react";
import type { Role } from "@/lib/contracts";
import { cn } from "@/lib/utils";

const destinations: { href: string; label: string; icon: typeof Building2; roles: Role[] }[] = [
  { href: "/organizations", label: "Organizations", icon: Building2, roles: ["super_admin"] },
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, roles: ["admin"] },
  { href: "/appointments", label: "Appointments", icon: CalendarDays, roles: ["admin", "staff", "customer"] },
  { href: "/medicines", label: "Medicines", icon: Pill, roles: ["admin"] },
  { href: "/users", label: "Users", icon: ContactRound, roles: ["admin"] },
  { href: "/staff", label: "Team", icon: Users, roles: ["admin"] },
];

export function WorkspaceNav({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace" className="flex gap-1 overflow-x-auto md:flex-col">
      {destinations.filter((destination) => destination.roles.includes(role)).map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn(
            "flex min-h-10 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors",
            active ? "bg-violet-soft font-semibold text-[#5134b8]" : "text-subtle hover:bg-workspace hover:text-ink",
          )}>
            <Icon className="size-[17px]" aria-hidden="true" />{role === "customer" ? "My appointments" : label}
          </Link>
        );
      })}
    </nav>
  );
}

export function WorkspaceBreadcrumb({ workspace }: { workspace: string }) {
  const pathname = usePathname();
  const destination = destinations.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <span className="truncate text-subtle" title={workspace}>{workspace}</span>
      <ChevronRight className="size-3.5 shrink-0 text-[#a49cb6]" aria-hidden="true" />
      <span className="shrink-0 font-semibold text-ink">{destination?.label ?? "Overview"}</span>
    </div>
  );
}
