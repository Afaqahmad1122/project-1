"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { backend, BackendError, requireOrganizationSession, requireSuperAdmin } from "@/lib/backend";
import type { ActionState } from "@/lib/contracts";

async function saveAccount(path: string, method: "POST" | "PATCH", body: object, notice: string, afterId?: string, page = "/staff"): Promise<ActionState> {
  const { token } = await requireOrganizationSession(true);
  try {
    await backend(path, { token, method, body });
  } catch (error) {
    if (!(error instanceof BackendError)) throw error;
    if (error.status === 401) redirect("/login");
    return { error: error.message };
  }

  if (notice === "password") return { message: "Password reset. The previous sessions were signed out." };
  revalidatePath(page);
  revalidatePath("/dashboard");
  const query = new URLSearchParams({ notice });
  if (afterId) query.set("afterId", afterId);
  redirect(`${page}?${query}`);
}

export async function createStaff(_previous: ActionState, fields: FormData): Promise<ActionState> {
  return saveAccount("/admin/users", "POST", { email: fields.get("email"), password: fields.get("password") }, "created");
}

export async function createCustomer(_previous: ActionState, fields: FormData): Promise<ActionState> {
  return saveAccount("/admin/users", "POST", {
    email: fields.get("email"), password: fields.get("password"), role: "customer",
  }, "created", undefined, "/users");
}

export async function createOrganization(_previous: ActionState, fields: FormData): Promise<ActionState> {
  const { token } = await requireSuperAdmin();
  try {
    await backend("/platform/organizations", { token, method: "POST", body: {
      name: fields.get("name"), adminEmail: fields.get("email"), password: fields.get("password"),
    } });
  } catch (error) {
    if (!(error instanceof BackendError)) throw error;
    if (error.status === 401) redirect("/login");
    return { error: error.message };
  }
  revalidatePath("/organizations");
  redirect("/organizations?notice=created");
}

export async function setStaffStatus(id: number, disabled: boolean, afterId: string | undefined): Promise<ActionState> {
  return saveAccount(`/admin/users/${id}/status`, "PATCH", { disabled }, disabled ? "disabled" : "enabled", afterId);
}

export async function resetStaffPassword(id: number, _previous: ActionState, fields: FormData): Promise<ActionState> {
  return saveAccount(`/admin/users/${id}/reset-password`, "POST", { password: fields.get("password") }, "password");
}
