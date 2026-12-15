"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChevronRight, ContactRound, LayoutDashboard, Users } from "lucide-react";
import type { Role } from "@/lib/contracts";
import { cn } from "@/lib/utils";

const destinations = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, admin: true },
  { href: "/appointments", label: "Appointments", icon: CalendarDays, admin: false },
  { href: "/users", label: "Users", icon: ContactRound, admin: true },
  { href: "/staff", label: "Team", icon: Users, admin: true },
];

export function WorkspaceNav({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace" className="flex gap-1 overflow-x-auto md:flex-col">
      {destinations.filter((destination) => !destination.admin || role === "admin").map(({ href, label, icon: Icon }) => {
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

export function WorkspaceBreadcrumb() {
  const pathname = usePathname();
  const destination = destinations.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-subtle">Workspace</span>
      <ChevronRight className="size-3.5 text-[#a49cb6]" aria-hidden="true" />
      <span className="font-semibold text-ink">{destination?.label ?? "Overview"}</span>
    </div>
  );
}
