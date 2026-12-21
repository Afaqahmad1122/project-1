"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { backend, BackendError, requireOrganizationSession } from "@/lib/backend";
import type { ActionState } from "@/lib/contracts";
import { isResourceId } from "@/lib/utils";

async function saveMedicine(fields: FormData, edit?: { id: number; beforeId?: string }): Promise<ActionState> {
  const { token } = await requireOrganizationSession(true);
  const path = edit ? `/admin/medicines/${edit.id}` : "/admin/medicines";
  try {
    await backend(path, { token, method: edit ? "PATCH" : "POST", body: {
      name: fields.get("name"),
      strength: fields.get("strength") ?? "",
      dosageForm: fields.get("dosageForm") ?? "",
    } });
  } catch (error) {
    if (!(error instanceof BackendError)) throw error;
    if (error.status === 401) redirect("/login");
    return { error: error.message };
  }

  revalidatePath("/medicines");
  const query = new URLSearchParams({ notice: edit ? "updated" : "created" });
  if (edit) {
    revalidatePath(`/medicines/${edit.id}/edit`);
    if (isResourceId(edit.beforeId)) query.set("beforeId", edit.beforeId);
  }
  redirect(`/medicines?${query}`);
}

export async function createMedicine(_previous: ActionState, fields: FormData): Promise<ActionState> {
  return saveMedicine(fields);
}

export async function updateMedicine(id: number, beforeId: string | undefined, _previous: ActionState, fields: FormData): Promise<ActionState> {
  if (typeof id !== "number" || !isResourceId(String(id))) return { error: "Medicine not found." };
  return saveMedicine(fields, { id, beforeId });
}
