import type { Metadata } from "next";
import { Suspense } from "react";
import { MedicineForm } from "@/components/workspace/medicine-form";
import { BackLink, PageHeading } from "@/components/workspace/primitives";
import { requireOrganizationSession } from "@/lib/backend";

export const metadata: Metadata = { title: "Add medicine" };

export default function NewMedicinePage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-subtle">Loading medicine form…</p>}>
      <NewMedicine />
    </Suspense>
  );
}

async function NewMedicine() {
  await requireOrganizationSession(true);
  return (
    <>
      <BackLink href="/medicines">Medicines</BackLink>
      <PageHeading title="Add medicine" />
      <MedicineForm />
    </>
  );
}
