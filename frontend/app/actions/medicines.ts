"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { backend, BackendError, requireOrganizationSession } from "@/lib/backend";
import type { ActionState } from "@/lib/contracts";
import { medicineListQuery, type MedicineListFilters } from "@/lib/medicine-list";
import { isResourceId } from "@/lib/utils";

async function saveMedicine(fields: FormData, edit?: { id: number; initialStockQuantity: number; filters: MedicineListFilters }): Promise<ActionState> {
  const { token } = await requireOrganizationSession(true);
  const quantity = fields.get("stockQuantity");
  if (quantity !== null && (typeof quantity !== "string" || !quantity.trim())) return { error: "Enter a stock quantity." };
  const stockQuantity = quantity === null ? undefined : Number(quantity);
  const stockChanged = stockQuantity !== undefined && stockQuantity !== (edit?.initialStockQuantity ?? 0);
  const path = edit ? `/admin/medicines/${edit.id}` : "/admin/medicines";
  try {
    await backend(path, { token, method: edit ? "PATCH" : "POST", body: {
      name: fields.get("name"),
      strength: fields.get("strength") ?? "",
      dosageForm: fields.get("dosageForm") ?? "",
      stockQuantity: stockChanged ? stockQuantity : undefined,
      stockChangeNote: stockChanged ? fields.get("stockChangeNote") ?? undefined : undefined,
    } });
  } catch (error) {
    if (!(error instanceof BackendError)) throw error;
    if (error.status === 401) redirect("/login");
    return { error: error.message };
  }

  revalidatePath("/medicines");
  const query = medicineListQuery(edit?.filters ?? {});
  query.set("notice", edit ? "updated" : "created");
  if (edit) revalidatePath(`/medicines/${edit.id}/edit`);
  redirect(`/medicines?${query}`);
}

export async function createMedicine(_previous: ActionState, fields: FormData): Promise<ActionState> {
  return saveMedicine(fields);
}

export async function updateMedicine(id: number, initialStockQuantity: number, filters: MedicineListFilters, _previous: ActionState, fields: FormData): Promise<ActionState> {
  if (typeof id !== "number" || !isResourceId(String(id))) return { error: "Medicine not found." };
  return saveMedicine(fields, { id, initialStockQuantity, filters });
}
