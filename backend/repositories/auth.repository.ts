import { Injectable } from "@nestjs/common";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { AccountSummary, AuthRole, AuthUser } from "../auth/auth-session";
import { DatabaseService } from "../db/database.service";

type UserRow = RowDataPacket & AuthUser & { passwordHash: string; disabledAt: Date | null };
type SessionRow = RowDataPacket & AuthUser & { expiresAt: Date };
type AccountRow = RowDataPacket & AccountSummary;
type LimitRow = RowDataPacket & { attempts: number; retryAfter: string | number };
type AccountChange = { passwordHash: string } | { disabled: boolean };
type AccountKey = { email: string } | { id: number };

const accountRoles = "LEFT JOIN auth_admins a ON a.user_id = u.id LEFT JOIN auth_customers c ON c.user_id = u.id";
const roleField = "CASE WHEN a.user_id IS NOT NULL THEN 'admin' WHEN c.user_id IS NOT NULL THEN 'customer' ELSE 'staff' END AS role";
const accountFields = `u.id, u.email, ${roleField}, u.created_at AS createdAt, u.disabled_at AS disabledAt`;

async function consumeBucket(connection: PoolConnection, bucket: Buffer, limit: number) {
  await connection.execute(`
    INSERT INTO auth_login_limits (bucket, attempts, expires_at)
    VALUES (?, 1, UTC_TIMESTAMP(3) + INTERVAL 15 MINUTE)
    ON DUPLICATE KEY UPDATE
      attempts = IF(expires_at <= UTC_TIMESTAMP(3), 1, LEAST(attempts + 1, ?)),
      expires_at = IF(expires_at <= UTC_TIMESTAMP(3), UTC_TIMESTAMP(3) + INTERVAL 15 MINUTE, expires_at)
  `, [bucket, limit + 1]);
  const [[row]] = await connection.execute<LimitRow[]>(`
    SELECT attempts,
      GREATEST(1, CEILING(TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(3), expires_at) / 1000000)) AS retryAfter
    FROM auth_login_limits WHERE bucket = ?
  `, [bucket]);
  return row.attempts > limit ? Number(row.retryAfter) : 0;
}

@Injectable()
export class AuthRepository {
  constructor(private readonly database: DatabaseService) {}

  async consumeLoginQuota(sourceBucket: Buffer, accountBucket: Buffer) {
    return this.database.transaction(async (connection) => {
      const retryAfter = await consumeBucket(connection, sourceBucket, 60);
      return retryAfter || consumeBucket(connection, accountBucket, 12);
    });
  }

  async findUser(email: string) {
    const [rows] = await this.database.execute<UserRow[]>(`
      SELECT u.id, u.email, ${roleField}, u.password_hash AS passwordHash, u.disabled_at AS disabledAt
      FROM auth_users u ${accountRoles} WHERE u.email = ?
    `, [email]);
    return rows.at(0);
  }

  async createSession(user: UserRow, tokenHash: Buffer, expiresAt: Date) {
    return this.database.transaction(async (connection) => {
      // Recheck the account under the same row lock used by password resets and disabling.
      const [rows] = await connection.execute<RowDataPacket[]>(`
        SELECT id FROM auth_users WHERE id = ? AND password_hash = ? AND disabled_at IS NULL FOR UPDATE
      `, [user.id, user.passwordHash]);
      if (!rows.length) return false;
      const current = await this.getAccount(connection, user.id);
      if (current?.role !== user.role) return false;

      await connection.execute("INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
        [tokenHash, user.id, expiresAt]);
      return true;
    });
  }

  async findSession(tokenHash: Buffer) {
    const [rows] = await this.database.execute<SessionRow[]>(`
      SELECT u.id, u.email, ${roleField}, s.expires_at AS expiresAt
      FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id
      ${accountRoles}
      WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(3) AND u.disabled_at IS NULL
    `, [tokenHash]);
    return rows.at(0);
  }

  async revokeSession(tokenHash: Buffer) {
    await this.database.execute("DELETE FROM auth_sessions WHERE token_hash = ?", [tokenHash]);
  }

  async createUser(email: string, passwordHash: string, role: AuthRole = "staff") {
    return this.database.transaction(async (connection) => {
      const [result] = await connection.execute<ResultSetHeader>(
        "INSERT INTO auth_users (email, password_hash) VALUES (?, ?)", [email, passwordHash],
      );
      if (role === "admin") await connection.execute("INSERT INTO auth_admins (user_id) VALUES (?)", [result.insertId]);
      if (role === "customer") await connection.execute("INSERT INTO auth_customers (user_id) VALUES (?)", [result.insertId]);
      const account = await this.getAccount(connection, result.insertId);
      if (!account) throw new Error("Could not read the new account.");
      return account;
    });
  }

  async promoteAdmin(email: string) {
    return this.database.transaction(async (connection) => {
      const user = await this.lockAccount(connection, { email });
      if (!user) return false;
      if (user.role === "admin") return true;
      if (user.role === "customer") await connection.execute("DELETE FROM auth_customers WHERE user_id = ?", [user.id]);
      await connection.execute("INSERT INTO auth_admins (user_id) VALUES (?)", [user.id]);
      await this.revokeAccountSessions(connection, user.id);
      return true;
    });
  }

  async updateAccount(email: string, change: AccountChange) {
    return this.changeAccount({ email }, change, false);
  }

  async updateStaffAccount(id: number, change: AccountChange) {
    return this.changeAccount({ id }, change, true);
  }

  async listAccounts(afterId: number, limit: number, customers: boolean): Promise<AccountSummary[]> {
    const [rows] = await this.database.execute<AccountRow[]>(`
      SELECT ${accountFields} FROM auth_users u ${accountRoles}
      WHERE u.id > ? AND c.user_id IS ${customers ? "NOT NULL" : "NULL"} ORDER BY u.id LIMIT ?
    `, [afterId, limit + 1]);
    return rows;
  }

  async countAccounts() {
    type Counts = RowDataPacket & { total: number; disabled: number; admins: number; customers: number; disabledCustomers: number };
    const [[row]] = await this.database.execute<Counts[]>(`
      SELECT COUNT(*) AS total, COUNT(u.disabled_at) AS disabled, COUNT(a.user_id) AS admins,
        COUNT(c.user_id) AS customers, COUNT(IF(c.user_id IS NOT NULL, u.disabled_at, NULL)) AS disabledCustomers
      FROM auth_users u ${accountRoles}
    `);
    const total = Number(row.total);
    const disabled = Number(row.disabled);
    const admins = Number(row.admins);
    const customers = Number(row.customers);
    return { total, active: total - disabled, disabled, admins, staff: total - admins - customers, customers, disabledCustomers: Number(row.disabledCustomers) };
  }

  private async getAccount(connection: PoolConnection, id: number): Promise<AccountSummary | undefined> {
    const [rows] = await connection.execute<AccountRow[]>(`
      SELECT ${accountFields} FROM auth_users u ${accountRoles} WHERE u.id = ?
    `, [id]);
    return rows.at(0);
  }

  private async lockAccount(connection: PoolConnection, key: AccountKey) {
    const [column, value] = "id" in key ? ["id", key.id] : ["email", key.email];
    const [[row]] = await connection.execute<(RowDataPacket & { id: number })[]>(
      `SELECT id FROM auth_users WHERE ${column} = ? FOR UPDATE`, [value],
    );
    return row ? this.getAccount(connection, row.id) : undefined;
  }

  private async revokeAccountSessions(connection: PoolConnection, id: number) {
    await connection.execute("DELETE FROM auth_sessions WHERE user_id = ?", [id]);
  }

  private async changeAccount(key: AccountKey, change: AccountChange, staffOnly: boolean) {
    return this.database.transaction(async (connection) => {
      const user = await this.lockAccount(connection, key);
      if (!user || (staffOnly && user.role !== "staff")) return undefined;

      if ("passwordHash" in change) {
        await connection.execute("UPDATE auth_users SET password_hash = ? WHERE id = ?", [change.passwordHash, user.id]);
      } else {
        await connection.execute("UPDATE auth_users SET disabled_at = IF(?, COALESCE(disabled_at, UTC_TIMESTAMP(3)), NULL) WHERE id = ?",
          [Number(change.disabled), user.id]);
      }
      if ("passwordHash" in change || change.disabled) await this.revokeAccountSessions(connection, user.id);
      return this.getAccount(connection, user.id);
    });
  }

  async pruneExpired() {
    let deleted = 0;
    for (const table of ["auth_sessions", "auth_login_limits"]) {
      let affected: number;
      do {
        const [result] = await this.database.execute<ResultSetHeader>(`
          DELETE FROM ${table} WHERE expires_at <= UTC_TIMESTAMP(3) ORDER BY expires_at LIMIT 1000
        `);
        affected = result.affectedRows;
        deleted += affected;
      } while (affected === 1000);
    }
    return deleted;
  }
}
