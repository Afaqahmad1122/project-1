import type { Metadata } from "next";
import { Building2, Plus } from "lucide-react";
import { Suspense } from "react";
import { ButtonLink, EmptyState, Notice, PageHeading } from "@/components/workspace/primitives";
import { readFromBackend, requireSuperAdmin } from "@/lib/backend";
import type { Organization, SearchQuery } from "@/lib/contracts";

export const metadata: Metadata = { title: "Organizations" };

export default function OrganizationsPage({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  return <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading organizations…</p>}>
    <Organizations searchParams={searchParams} />
  </Suspense>;
}

async function Organizations({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  const [{ token }, { beforeId, notice }] = await Promise.all([requireSuperAdmin(), searchParams]);
  const cursor = typeof beforeId === "string" && /^[1-9]\d{0,9}$/.test(beforeId) && Number(beforeId) <= 4_294_967_295
    ? `?beforeId=${beforeId}` : "";
  const { data, nextBeforeId } = await readFromBackend<{ data: Organization[]; nextBeforeId: number | null }>(
    `/platform/organizations${cursor}`, token,
  );

  return (
    <>
      <PageHeading title="Organizations" description="Create workspaces and assign their administrators."
        action={<ButtonLink href="/organizations/new"><Plus aria-hidden="true" />Create organization</ButtonLink>} />
      {notice === "created" && <Notice>Organization and administrator account created.</Notice>}
      <section aria-label="Organization list" className="workspace-panel overflow-hidden">
        {data.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-workspace text-subtle">
                <tr><th scope="col" className="px-5 py-3">Organization</th><th scope="col" className="px-5 py-3">Administrator</th></tr>
              </thead>
              <tbody>
                {data.map(({ id, name, adminEmail }) => (
                  <tr key={id} className="border-b border-line last:border-b-0">
                    <th scope="row" className="px-5 py-4 font-semibold break-words text-ink">{name}</th>
                    <td className="px-5 py-4 break-all text-subtle">{adminEmail ?? "Unassigned"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Building2 aria-hidden="true" />} title="No organizations on this page"
            description="Open the first page to see your organizations." />
        )}
        {(cursor || nextBeforeId) && (
          <div className="flex justify-end gap-2 border-t border-line p-4">
            {cursor && <ButtonLink href="/organizations" variant="outline">First page</ButtonLink>}
            {nextBeforeId && <ButtonLink href={`/organizations?beforeId=${nextBeforeId}`} variant="outline">Next page</ButtonLink>}
          </div>
        )}
      </section>
    </>
  );
}
