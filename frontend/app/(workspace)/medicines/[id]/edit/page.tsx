import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MedicineForm } from "@/components/workspace/medicine-form";
import { PageHeading } from "@/components/workspace/primitives";
import { BackendError, readFromBackend, requireOrganizationSession } from "@/lib/backend";
import type { Medicine, SearchQuery } from "@/lib/contracts";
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

  const medicine = await readFromBackend<Medicine>(`/admin/medicines/${id}`, token).catch((error: unknown) => {
    if (error instanceof BackendError && error.status === 404) notFound();
    throw error;
  });

  return (
    <>
      <PageHeading title="Edit medicine" />
      <MedicineForm key={medicine.id} medicine={medicine} filters={{ search, beforeId, maxStock }} />
    </>
  );
}
