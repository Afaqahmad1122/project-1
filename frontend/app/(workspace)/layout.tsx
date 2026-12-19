import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, Brand } from "@/components/workspace/primitives";
import { WorkspaceBreadcrumb, WorkspaceNav } from "@/components/workspace/navigation";
import { requestTime, requireSession, workspaceHome } from "@/lib/backend";
import { formatDate } from "@/lib/schedule";
import { signOut } from "@/app/actions/auth";

const roleTitles = { super_admin: "Super admin", admin: "Organization admin", staff: "Staff member", customer: "Customer" };

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-workspace text-sm text-subtle" role="status">Loading workspace…</div>}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </Suspense>
  );
}

async function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  const title = roleTitles[user.role];
  const identity = user.role === "super_admin" ? user.username : user.email;
  return (
    <div className="min-h-dvh bg-workspace md:grid md:grid-cols-[218px_minmax(0,1fr)] lg:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-white px-4 pb-2 md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0 md:px-4 md:pb-5">
        <div className="flex h-[64px] items-center justify-between md:h-[72px] md:px-2">
          <Link href={workspaceHome[user.role]} aria-label="Daybook workspace"><Brand /></Link>
          <form action={signOut} className="md:hidden">
            <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out"><LogOut aria-hidden="true" /></Button>
          </form>
        </div>
        <div className="md:mt-4"><WorkspaceNav role={user.role} /></div>
        <div className="mt-auto hidden flex-col gap-3 md:flex">
          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-workspace px-2.5 py-3">
            <Avatar name={identity} />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink" title={identity}>{identity}</p>
              <p className="mt-0.5 text-[11px] text-subtle">{title}</p>
            </div>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="ghost" className="h-10 w-full justify-start px-3 text-subtle">
              <LogOut aria-hidden="true" />Sign out
            </Button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="hidden h-[68px] items-center justify-between gap-4 border-b border-line bg-white px-6 md:flex lg:px-9">
          <WorkspaceBreadcrumb workspace={user.organizationName ?? "Platform"} />
          <p className="flex shrink-0 items-center gap-2 text-sm text-subtle">
            <CalendarDays className="size-4 text-primary" aria-hidden="true" />
            {formatDate(requestTime(), { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
          </p>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[1440px] min-w-0 space-y-6 px-4 py-6 sm:px-6 md:py-8 lg:px-9">
          {children}
        </main>
      </div>
    </div>
  );
}
