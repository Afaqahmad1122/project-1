import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { OrganizationRole } from "../auth/auth-session";
import { hashPassword } from "../auth/password";
import { AppointmentsRepository } from "../repositories/appointments.repository";
import { AuthRepository } from "../repositories/auth.repository";
import { MedicinesRepository } from "../repositories/medicines.repository";
import type { DashboardQuery, MedicineChanges, MedicinesQuery, NewMedicine } from "../validation/admin.validation";

const duplicateMedicineMessage = "A medicine with that name, strength, and dosage form already exists.";

function dashboardRange(query: DashboardQuery, now: Date) {
  if (query.from && query.to) return { from: query.from, to: query.to };
  const to = new Date(now);
  to.setUTCHours(0, 0, 0, 0);
  to.setUTCDate(to.getUTCDate() + 1);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 30);
  return { from, to };
}

function handleDuplicate(error: unknown, message: string): never {
  if (error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY") {
    throw new ConflictException(message);
  }
  throw error;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly accounts: AuthRepository,
    private readonly appointments: AppointmentsRepository,
    private readonly medicines: MedicinesRepository,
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
      handleDuplicate(error, "An account already exists for that email.");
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

  async listMedicines(organizationId: number, query: MedicinesQuery) {
    const medicines = await this.medicines.list(organizationId, query);
    const data = medicines.slice(0, query.limit);
    return { data, nextBeforeId: medicines.length > query.limit ? data.at(-1)?.id ?? null : null };
  }

  async createMedicine(organizationId: number, medicine: NewMedicine, changedByUserId: number) {
    try {
      return await this.medicines.create(organizationId, medicine, changedByUserId);
    } catch (error) {
      handleDuplicate(error, duplicateMedicineMessage);
    }
  }

  async getMedicine(organizationId: number, id: number) {
    const medicine = await this.medicines.find(organizationId, id);
    if (!medicine) throw new NotFoundException("Medicine not found.");
    return medicine;
  }

  async getMedicineStockHistory(organizationId: number, id: number) {
    await this.getMedicine(organizationId, id);
    return { data: await this.medicines.listStockChanges(organizationId, id) };
  }

  async updateMedicine(organizationId: number, id: number, changes: MedicineChanges, changedByUserId: number) {
    try {
      const medicine = await this.medicines.update(organizationId, id, changes, changedByUserId);
      if (!medicine) throw new NotFoundException("Medicine not found.");
      return medicine;
    } catch (error) {
      handleDuplicate(error, duplicateMedicineMessage);
    }
  }

  async createOrganization(name: string, adminEmail: string, password: string) {
    const passwordHash = await hashPassword(password);
    try {
      return await this.accounts.createOrganization(name, adminEmail, passwordHash);
    } catch (error) {
      handleDuplicate(error, "An account already exists for that email.");
    }
  }

  async listOrganizations(beforeId: number | undefined, limit: number) {
    const organizations = await this.accounts.listOrganizations(beforeId, limit);
    const data = organizations.slice(0, limit);
    return { data, nextBeforeId: organizations.length > limit ? data.at(-1)?.id ?? null : null };
  }
}
