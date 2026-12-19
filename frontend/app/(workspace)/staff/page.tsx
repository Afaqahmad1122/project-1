import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowRight, UserPlus, Users } from "lucide-react";
import { resetStaffPassword, setStaffStatus } from "@/app/actions/accounts";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ActionDialog } from "@/components/workspace/action-dialog";
import { Avatar, ButtonLink, EmptyState, Notice, PageHeading } from "@/components/workspace/primitives";
import { readFromBackend, requireOrganizationSession } from "@/lib/backend";
import type { Account, SearchQuery } from "@/lib/contracts";
import { formatDate } from "@/lib/schedule";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Team" };

const notices = new Map([["created", "Staff account created."], ["disabled", "Staff account disabled."], ["enabled", "Staff account enabled."]]);

export default function TeamPage({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading team…</p>}><TeamContent searchParams={searchParams} /></Suspense>;
}

async function TeamContent({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  const [{ token }, params] = await Promise.all([requireOrganizationSession(true), searchParams]);
  const afterId = typeof params.afterId === "string" && /^[1-9]\d{0,9}$/.test(params.afterId) && Number(params.afterId) <= 4_294_967_295
    ? params.afterId : undefined;
  const query = new URLSearchParams({ limit: "20" });
  if (afterId) query.set("afterId", afterId);
  const result = await readFromBackend<{ data: Account[]; nextAfterId: number | null }>(`/admin/users?${query}`, token);
  const notice = typeof params.notice === "string" ? notices.get(params.notice) : undefined;

  return (
    <>
      <PageHeading title="Team" description="Manage staff accounts and workspace access."
        action={<ButtonLink href="/staff/new"><UserPlus aria-hidden="true" /> Add team member</ButtonLink>} />
      {notice && <Notice>{notice}</Notice>}
      <section className="workspace-panel overflow-hidden" aria-labelledby="team-members">
        <h2 id="team-members" className="border-b border-line px-5 py-4 font-semibold">Team members</h2>
        {result.data.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-sm">
              <thead className="border-b border-line bg-workspace text-xs text-subtle">
                <tr><th scope="col" className="px-5 py-3 font-medium">Account</th><th scope="col" className="px-3 py-3 font-medium">Role</th>
                  <th scope="col" className="px-3 py-3 font-medium">Access</th><th scope="col" className="px-3 py-3 font-medium">Added</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((account) => (
                  <tr key={account.id}>
                    <td className="px-5 py-3.5"><div className="flex items-center gap-2.5"><Avatar name={account.email} />
                      <span className="max-w-[200px] truncate font-semibold" title={account.email}>{account.email}</span></div></td>
                    <td className="px-3 py-3.5"><Badge variant={account.role === "admin" ? "secondary" : "outline"}>{account.role === "admin" ? "Admin" : "Staff"}</Badge></td>
                    <td className="px-3 py-3.5"><Badge variant="secondary" className={cn("gap-1.5", account.disabledAt ? "bg-[#fbe9ef] text-[#a03553]" : "bg-[#e5f7ed] text-[#17664b]")}>
                      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{account.disabledAt ? "Disabled" : "Active"}</Badge></td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-subtle">{formatDate(account.createdAt, { year: "numeric", month: "short", day: "numeric" })}</td>
                    <td className="px-5 py-3.5 text-right">
                      {account.role === "staff" ? <StaffActions key={account.disabledAt ?? "active"} account={account} afterId={afterId} />
                        : <span className="text-xs text-subtle">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={<Users aria-hidden="true" />} title="No accounts on this page" description="Add a staff account to give someone workspace access." />}

        {(afterId || result.nextAfterId) && <div className="flex items-center justify-between border-t border-line px-5 py-4">
          {afterId ? <ButtonLink href="/staff" variant="outline">First page</ButtonLink> : <span />}
          {result.nextAfterId && <ButtonLink href={`/staff?afterId=${result.nextAfterId}`} variant="outline">Next page <ArrowRight aria-hidden="true" /></ButtonLink>}
        </div>}
      </section>
    </>
  );
}

function StaffActions({ account, afterId }: { account: Account; afterId?: string }) {
  const disabled = Boolean(account.disabledAt);
  const verb = disabled ? "Enable access" : "Disable access";
  return (
    <div className="flex justify-end gap-2">
      <ActionDialog label="Reset password" title="Reset staff password" description={`Set a new password for ${account.email}. This will sign out their existing sessions.`}
        submit="Reset password" action={resetStaffPassword.bind(null, account.id)}>
        <div className="space-y-2">
          <Label htmlFor={`password-${account.id}`}>New password</Label>
          <Input id={`password-${account.id}`} name="password" type="password" autoComplete="new-password" minLength={15} maxLength={128}
            required placeholder="At least 15 characters" className="workspace-input h-11" />
        </div>
      </ActionDialog>
      <ActionDialog label={disabled ? "Enable" : "Disable"} title={`${verb}?`} description={disabled ? `Restore workspace access for ${account.email}.`
        : `${account.email} will lose workspace access and be signed out.`}
        submit={verb} danger={!disabled} action={setStaffStatus.bind(null, account.id, !disabled, afterId)} />
    </div>
  );
}
