import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { OrganizationRole } from "../auth/auth-session";
import { hashPassword } from "../auth/password";
import { AppointmentsRepository } from "../repositories/appointments.repository";
import { AuthRepository } from "../repositories/auth.repository";
import type { DashboardQuery } from "../validation/admin.validation";

function dashboardRange(query: DashboardQuery, now: Date) {
  if (query.from && query.to) return { from: query.from, to: query.to };
  const to = new Date(now);
  to.setUTCHours(0, 0, 0, 0);
  to.setUTCDate(to.getUTCDate() + 1);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 30);
  return { from, to };
}

function accountConflict(error: unknown): never {
  if (error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY") {
    throw new ConflictException("An account already exists for that email.");
  }
  throw error;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly accounts: AuthRepository,
    private readonly appointments: AppointmentsRepository,
  ) {}

  async dashboard(organizationId: number, query: DashboardQuery) {
    const now = new Date();
    const range = dashboardRange(query, now);
    const [counts, users, upcoming] = await Promise.all([
      this.appointments.countByStatus(organizationId, range.from, range.to),
      this.accounts.countAccounts(organizationId),
      this.appointments.list(organizationId, { status: "scheduled", from: now, limit: 5 }),
    ]);
    return {
      range,
      appointments: {
        ...counts,
        upcoming: upcoming.slice(0, 5).map(({ id, customerName, startsAt, endsAt }) => ({ id, customerName, startsAt, endsAt })),
      },
      users,
    };
  }

  async listAccounts(organizationId: number, afterId: number, limit: number, customers: boolean) {
    const accounts = await this.accounts.listAccounts(organizationId, afterId, limit, customers);
    const data = accounts.slice(0, limit);
    return { data, nextAfterId: accounts.length > limit ? data.at(-1)?.id ?? null : null };
  }

  async createAccount(organizationId: number, email: string, password: string, role: Exclude<OrganizationRole, "admin">) {
    const passwordHash = await hashPassword(password);
    try {
      return await this.accounts.createUser(email, passwordHash, role, organizationId);
    } catch (error) {
      accountConflict(error);
    }
  }

  async setStaffStatus(organizationId: number, id: number, disabled: boolean) {
    const account = await this.accounts.updateStaffAccount(organizationId, id, { disabled });
    if (!account) throw new NotFoundException("Staff account not found.");
    return account;
  }

  async resetStaffPassword(organizationId: number, id: number, password: string) {
    const account = await this.accounts.updateStaffAccount(organizationId, id, { passwordHash: await hashPassword(password) });
    if (!account) throw new NotFoundException("Staff account not found.");
  }

  async createOrganization(name: string, adminEmail: string, password: string) {
    const passwordHash = await hashPassword(password);
    try {
      return await this.accounts.createOrganization(name, adminEmail, passwordHash);
    } catch (error) {
      accountConflict(error);
    }
  }

  async listOrganizations(beforeId: number | undefined, limit: number) {
    const organizations = await this.accounts.listOrganizations(beforeId, limit);
    const data = organizations.slice(0, limit);
    return { data, nextBeforeId: organizations.length > limit ? data.at(-1)?.id ?? null : null };
  }
}
