import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Appointment, Role, User } from "./contracts";

export const sessionCookie = "daybook_session";
export const requestTime = cache(() => new Date());

export class BackendError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

type RequestOptions = {
  token?: string;
  method?: "GET" | "POST" | "PATCH";
  body?: object;
  idempotencyKey?: string;
};

export async function backend<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const origin = process.env.BACKEND_URL ?? "http://127.0.0.1:3002";
  const headers = new Headers({ accept: "application/json" });
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (options.body) headers.set("Content-Type", "application/json");
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);

  let response: Response;
  try {
    response = await fetch(`${origin.replace(/\/+$/, "")}${path}`, {
      headers,
      method: options.method ?? "GET",
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new BackendError(503, "The service is temporarily unavailable. Try again in a moment.");
  }

  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const issue = problem?.issues?.[0];
    const detail = typeof issue?.message === "string" ? issue.message : problem?.message;
    const message = response.status < 500 && typeof detail === "string"
      ? detail
      : "The request could not be completed. Try again in a moment.";
    throw new BackendError(response.status, message);
  }

  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

const readSession = cache(async () => {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;

  try {
    return { token, user: await backend<User>("/auth/me", { token }) };
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) return null;
    throw error;
  }
});

export const workspaceHome: Record<Role, string> = {
  super_admin: "/organizations",
  admin: "/dashboard",
  staff: "/appointments",
  customer: "/appointments",
};

export async function requireSession() {
  const session = await readSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireOrganizationSession(admin = false) {
  const session = await requireSession();
  if (session.user.role === "super_admin" || (admin && session.user.role !== "admin")) {
    redirect(workspaceHome[session.user.role]);
  }
  return session;
}

export async function requireSuperAdmin() {
  const session = await requireSession();
  if (session.user.role !== "super_admin") redirect(workspaceHome[session.user.role]);
  return session;
}

export async function requireTeamSession() {
  const session = await requireOrganizationSession();
  if (session.user.role === "customer") redirect("/appointments");
  return session;
}

export async function readFromBackend<T>(path: string, token: string): Promise<T> {
  try {
    return await backend<T>(path, { token });
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) redirect("/login");
    throw error;
  }
}

export async function loadAppointment(id: string) {
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 4_294_967_295) notFound();
  const { token } = await requireOrganizationSession();
  try {
    return await readFromBackend<Appointment>(`/appointments/${id}`, token);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) notFound();
    throw error;
  }
}
