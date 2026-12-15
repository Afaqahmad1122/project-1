import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { AuthRole } from "../auth/auth-session";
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

@Injectable()
export class AdminService {
  constructor(
    private readonly accounts: AuthRepository,
    private readonly appointments: AppointmentsRepository,
  ) {}

  async dashboard(query: DashboardQuery) {
    const now = new Date();
    const range = dashboardRange(query, now);
    const [counts, users, upcoming] = await Promise.all([
      this.appointments.countByStatus(range.from, range.to),
      this.accounts.countAccounts(),
      this.appointments.list({ status: "scheduled", from: now, limit: 5 }),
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

  async listAccounts(afterId: number, limit: number, customers: boolean) {
    const accounts = await this.accounts.listAccounts(afterId, limit, customers);
    const data = accounts.slice(0, limit);
    return { data, nextAfterId: accounts.length > limit ? data.at(-1)?.id ?? null : null };
  }

  async createAccount(email: string, password: string, role: Exclude<AuthRole, "admin">) {
    const passwordHash = await hashPassword(password);
    try {
      return await this.accounts.createUser(email, passwordHash, role);
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY") {
        throw new ConflictException("An account already exists for that email.");
      }
      throw error;
    }
  }

  async setStaffStatus(id: number, disabled: boolean) {
    const account = await this.accounts.updateStaffAccount(id, { disabled });
    if (!account) throw new NotFoundException("Staff account not found.");
    return account;
  }

  async resetStaffPassword(id: number, password: string) {
    const account = await this.accounts.updateStaffAccount(id, { passwordHash: await hashPassword(password) });
    if (!account) throw new NotFoundException("Staff account not found.");
  }
}
