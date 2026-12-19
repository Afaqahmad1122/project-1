import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowRight, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, ButtonLink, EmptyState, Notice, PageHeading } from "@/components/workspace/primitives";
import { readFromBackend, requireOrganizationSession } from "@/lib/backend";
import type { Account, SearchQuery } from "@/lib/contracts";
import { formatDate } from "@/lib/schedule";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading users…</p>}><UsersContent searchParams={searchParams} /></Suspense>;
}

async function UsersContent({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  const [{ token }, params] = await Promise.all([requireOrganizationSession(true), searchParams]);
  const afterId = typeof params.afterId === "string" && /^[1-9]\d{0,9}$/.test(params.afterId) && Number(params.afterId) <= 4_294_967_295
    ? params.afterId : undefined;
  const query = new URLSearchParams({ limit: "20", role: "customer" });
  if (afterId) query.set("afterId", afterId);
  const { data, nextAfterId } = await readFromBackend<{ data: Account[]; nextAfterId: number | null }>(`/admin/users?${query}`, token);

  return (
    <>
      <PageHeading title="Users" description="Create accounts for customers to sign in and view their appointments."
        action={<ButtonLink href="/users/new"><UserPlus aria-hidden="true" /> Add customer</ButtonLink>} />
      {params.notice === "created" && <Notice>Customer account created.</Notice>}
      <section className="workspace-panel overflow-hidden" aria-labelledby="customer-accounts">
        <h2 id="customer-accounts" className="border-b border-line px-5 py-4 font-semibold">Customer accounts</h2>
        {data.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="border-b border-line bg-workspace text-xs text-subtle">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Email address</th>
                  <th scope="col" className="px-3 py-3 font-medium">Access</th>
                  <th scope="col" className="px-5 py-3 font-medium">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((account) => (
                  <tr key={account.id}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={account.email} />
                        <span className="wrap-anywhere font-semibold">{account.email}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <Badge variant="secondary" className={cn("gap-1.5", account.disabledAt ? "bg-[#fbe9ef] text-[#a03553]" : "bg-[#e5f7ed] text-[#17664b]")}>
                        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{account.disabledAt ? "Disabled" : "Active"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-subtle">{formatDate(account.createdAt, { year: "numeric", month: "short", day: "numeric" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={<Users aria-hidden="true" />} title={afterId ? "No customers on this page" : "No customers yet"}
          description="Customer accounts will appear here after you create them." />}
        {(afterId || nextAfterId !== null) && <div className="flex items-center justify-between border-t border-line px-5 py-4">
          {afterId ? <ButtonLink href="/users" variant="outline">First page</ButtonLink> : <span />}
          {nextAfterId !== null && <ButtonLink href={`/users?afterId=${nextAfterId}`} variant="outline">Next page <ArrowRight aria-hidden="true" /></ButtonLink>}
        </div>}
      </section>
    </>
  );
}
