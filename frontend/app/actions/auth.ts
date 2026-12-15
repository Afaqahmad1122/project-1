"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backend, BackendError, sessionCookie } from "@/lib/backend";
import type { ActionState, User } from "@/lib/contracts";

export async function signIn(_previous: ActionState, fields: FormData): Promise<ActionState> {
  const email = fields.get("email");
  const password = fields.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return { error: "Enter your email and password." };
  }

  let result: { accessToken: string; expiresAt: string; user: User };
  try {
    result = await backend("/auth/login", { method: "POST", body: { email: email.trim(), password } });
  } catch (error) {
    if (error instanceof BackendError) return { error: error.message };
    throw error;
  }

  (await cookies()).set(sessionCookie, result.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(result.expiresAt),
  });
  redirect(result.user.role === "admin" ? "/dashboard" : "/appointments");
}

export async function signOut() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookie)?.value;
  try {
    if (token) await backend("/auth/logout", { token, method: "POST" });
  } catch (error) {
    if (!(error instanceof BackendError)) throw error;
  } finally {
    cookieStore.delete(sessionCookie);
  }
  redirect("/login");
}
