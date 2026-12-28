import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Pill, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ButtonLink, EmptyState, Notice, PageHeading } from "@/components/workspace/primitives";
import { readFromBackend, requireOrganizationSession } from "@/lib/backend";
import type { Medicine, SearchQuery } from "@/lib/contracts";
import { LOW_STOCK_LIMIT, MEDICINE_SEARCH_MAX_LENGTH, medicineListQuery } from "@/lib/medicine-list";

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
  const query = medicineListQuery(params);
  const search = query.get("search") ?? "";
  const maxStock = query.get("maxStock") ?? "";
  const hasCursor = query.has("beforeId");
  const suffix = query.size ? `?${query}` : "";
  const firstPageQuery = medicineListQuery({ search, maxStock });
  const firstPage = firstPageQuery.size ? `/medicines?${firstPageQuery}` : "/medicines";
  const emptyTitle = search || maxStock ? "No medicines match these filters" : "No medicines yet";
  const { data, nextBeforeId } = await readFromBackend<{ data: Medicine[]; nextBeforeId: number | null }>(`/admin/medicines${suffix}`, token);

  return (
    <>
      <PageHeading title="Medicines" action={<ButtonLink href="/medicines/new"><Plus aria-hidden="true" /> Add medicine</ButtonLink>} />
      {params.notice === "created" && <Notice>Medicine added.</Notice>}
      {params.notice === "updated" && <Notice>Medicine updated.</Notice>}
      <section aria-label="Medicine list" className="workspace-panel overflow-hidden">
        <form action="/medicines" method="get" role="search" aria-label="Medicines" className="flex flex-wrap items-end gap-3 border-b border-line p-4 sm:p-5">
          <label className="grid min-w-40 flex-1 gap-2 text-sm font-medium sm:max-w-xs">
            Search by medicine name
            <Input key={search} name="search" type="search" defaultValue={search} maxLength={MEDICINE_SEARCH_MAX_LENGTH}
              className="workspace-input h-10" />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Stock
            <select key={maxStock} name="maxStock" defaultValue={maxStock} className="workspace-select">
              <option value="">All stock levels</option>
              <option value={LOW_STOCK_LIMIT}>Low stock ({LOW_STOCK_LIMIT} or fewer)</option>
              <option value="0">Out of stock</option>
            </select>
          </label>
          <Button type="submit" variant="outline" className="workspace-button h-10">Apply filters</Button>
          {(search || maxStock) && <Link href="/medicines" className="self-center text-sm font-medium text-primary hover:underline">Clear filters</Link>}
        </form>

        {data.length ? (
          <div className="overflow-x-auto">
            <table aria-label="Medicines" className="w-full min-w-[540px] table-fixed text-left text-sm">
              <thead className="border-b border-line bg-workspace text-xs text-subtle">
                <tr>
                  <th scope="col" className="w-2/5 px-5 py-3 font-medium">Name</th>
                  <th scope="col" className="px-3 py-3 font-medium">Strength</th>
                  <th scope="col" className="px-3 py-3 font-medium">Dosage form</th>
                  <th scope="col" className="w-28 px-3 py-3 text-right font-medium">In stock</th>
                  <th scope="col" className="w-20 px-3 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((medicine) => (
                  <tr key={medicine.id}>
                    <th scope="row" className="px-5 py-3.5 font-semibold wrap-anywhere">{medicine.name}</th>
                    <td className="px-3 py-3.5 wrap-anywhere text-subtle">{medicine.strength || "—"}</td>
                    <td className="px-3 py-3.5 wrap-anywhere text-subtle">{medicine.dosageForm || "—"}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums">
                      <div className="flex flex-col items-end gap-1">
                        <span>{medicine.stockQuantity}</span>
                        {medicine.stockQuantity === 0 && <Badge variant="destructive">Out of stock</Badge>}
                        {medicine.stockQuantity > 0 && medicine.stockQuantity <= LOW_STOCK_LIMIT && (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-900">Low stock</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <Link href={`/medicines/${medicine.id}/edit${suffix}`} aria-label={`Edit ${medicine.name}`}
                        className={buttonVariants({ variant: "ghost", size: "sm" })}>Edit</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={<Pill aria-hidden="true" />}
          title={hasCursor ? "No medicines on this page" : emptyTitle} />}
        {(hasCursor || nextBeforeId !== null) && (
          <div className="flex items-center justify-between border-t border-line px-5 py-4">
            {hasCursor ? <ButtonLink href={firstPage} variant="outline">First page</ButtonLink> : <span />}
            {nextBeforeId !== null && (
              <ButtonLink href={`/medicines?${medicineListQuery({ search, maxStock, beforeId: String(nextBeforeId) })}`} variant="outline">
                Next page <ArrowRight aria-hidden="true" />
              </ButtonLink>
            )}
          </div>
        )}
      </section>
    </>
  );
}
