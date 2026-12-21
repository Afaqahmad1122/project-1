"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { backend, BackendError, requireOrganizationSession } from "@/lib/backend";
import type { ActionState } from "@/lib/contracts";

export async function createMedicine(_previous: ActionState, fields: FormData): Promise<ActionState> {
  const { token } = await requireOrganizationSession(true);
  try {
    await backend("/admin/medicines", { token, method: "POST", body: {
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
  redirect("/medicines?notice=created");
}
