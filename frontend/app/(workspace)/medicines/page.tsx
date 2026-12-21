import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Pill, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ButtonLink, EmptyState, Notice, PageHeading } from "@/components/workspace/primitives";
import { readFromBackend, requireOrganizationSession } from "@/lib/backend";
import type { Medicine, SearchQuery } from "@/lib/contracts";
import { isResourceId } from "@/lib/utils";

export const metadata: Metadata = { title: "Medicines" };

export default function MedicinesPage({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading medicines…</p>}>
      <MedicinesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MedicinesContent({ searchParams }: { searchParams: Promise<SearchQuery> }) {
  const [{ token }, params] = await Promise.all([requireOrganizationSession(true), searchParams]);
  const beforeId = isResourceId(params.beforeId) ? params.beforeId : undefined;
  const query = beforeId ? `?beforeId=${beforeId}` : "";
  const { data, nextBeforeId } = await readFromBackend<{ data: Medicine[]; nextBeforeId: number | null }>(`/admin/medicines${query}`, token);

  return (
    <>
      <PageHeading title="Medicines" action={<ButtonLink href="/medicines/new"><Plus aria-hidden="true" /> Add medicine</ButtonLink>} />
      {params.notice === "created" && <Notice>Medicine added.</Notice>}
      {params.notice === "updated" && <Notice>Medicine updated.</Notice>}
      <div className="workspace-panel overflow-hidden">
        {data.length ? (
          <div className="overflow-x-auto">
            <table aria-label="Medicines" className="w-full min-w-[420px] table-fixed text-left text-sm">
              <thead className="border-b border-line bg-workspace text-xs text-subtle">
                <tr>
                  <th scope="col" className="w-2/5 px-5 py-3 font-medium">Name</th>
                  <th scope="col" className="px-3 py-3 font-medium">Strength</th>
                  <th scope="col" className="px-3 py-3 font-medium">Dosage form</th>
                  <th scope="col" className="w-20 px-3 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((medicine) => (
                  <tr key={medicine.id}>
                    <th scope="row" className="px-5 py-3.5 font-semibold wrap-anywhere">{medicine.name}</th>
                    <td className="px-3 py-3.5 wrap-anywhere text-subtle">{medicine.strength || "—"}</td>
                    <td className="px-3 py-3.5 wrap-anywhere text-subtle">{medicine.dosageForm || "—"}</td>
                    <td className="px-3 py-3.5 text-right">
                      <Link href={`/medicines/${medicine.id}/edit${query}`} aria-label={`Edit ${medicine.name}`}
                        className={buttonVariants({ variant: "ghost", size: "sm" })}>Edit</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={<Pill aria-hidden="true" />} title={beforeId ? "No medicines on this page" : "No medicines yet"} />}
        {(beforeId || nextBeforeId !== null) && (
          <div className="flex items-center justify-between border-t border-line px-5 py-4">
            {beforeId ? <ButtonLink href="/medicines" variant="outline">First page</ButtonLink> : <span />}
            {nextBeforeId !== null && (
              <ButtonLink href={`/medicines?beforeId=${nextBeforeId}`} variant="outline">Next page <ArrowRight aria-hidden="true" /></ButtonLink>
            )}
          </div>
        )}
      </div>
    </>
  );
}
