import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MedicineForm } from "@/components/workspace/medicine-form";
import { PageHeading } from "@/components/workspace/primitives";
import { BackendError, readFromBackend, requireOrganizationSession } from "@/lib/backend";
import type { Medicine, MedicineStockChange, SearchQuery } from "@/lib/contracts";
import { formatDate } from "@/lib/schedule";
import { isResourceId } from "@/lib/utils";

export const metadata: Metadata = { title: "Edit medicine" };

type EditPageProps = { params: Promise<{ id: string }>; searchParams: Promise<SearchQuery> };

export default function EditMedicinePage({ params, searchParams }: EditPageProps) {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading medicine…</p>}>
      <EditMedicine params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditMedicine({ params, searchParams }: EditPageProps) {
  const [{ token }, { id }, { search, beforeId, maxStock }] = await Promise.all([requireOrganizationSession(true), params, searchParams]);
  if (!isResourceId(id)) notFound();

  const [medicine, { data: stockChanges }] = await Promise.all([
    readFromBackend<Medicine>(`/admin/medicines/${id}`, token),
    readFromBackend<{ data: MedicineStockChange[] }>(`/admin/medicines/${id}/stock-history`, token),
  ]).catch((error: unknown) => {
    if (error instanceof BackendError && error.status === 404) notFound();
    throw error;
  });

  return (
    <>
      <PageHeading title="Edit medicine" />
      <MedicineForm key={medicine.id} medicine={medicine} filters={{ search, beforeId, maxStock }} />
      <section aria-labelledby="medicine-stock-history" className="workspace-panel max-w-xl">
        <h2 id="medicine-stock-history" className="px-5 py-4 font-semibold sm:px-7">Recent stock changes</h2>
        {stockChanges.length ? (
          <ol className="divide-y divide-line border-t border-line">
            {stockChanges.map((change) => (
              <li key={change.id} className="px-5 py-3 text-sm sm:px-7">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <p className="font-medium tabular-nums">{change.previousQuantity} to {change.newQuantity} units</p>
                    <p className="mt-1 wrap-anywhere text-xs text-subtle">{change.changedByEmail ?? "Unknown editor"}</p>
                  </div>
                  <time dateTime={change.changedAt} className="text-subtle">
                    {formatDate(change.changedAt, { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </div>
                {change.note && <p className="mt-2 wrap-anywhere whitespace-pre-wrap text-subtle">{change.note}</p>}
              </li>
            ))}
          </ol>
        ) : <p className="border-t border-line px-5 py-4 text-sm text-subtle sm:px-7">No stock changes recorded yet.</p>}
      </section>
    </>
  );
}
