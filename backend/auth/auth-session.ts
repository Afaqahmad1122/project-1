export type AuthRole = "staff" | "admin" | "customer";

export interface AuthUser {
  id: number;
  email: string;
  role: AuthRole;
}

export interface AccountSummary extends AuthUser {
  createdAt: Date;
  disabledAt: Date | null;
}

export interface AuthSession {
  user: AuthUser;
  tokenHash: Buffer;
  expiresAt: Date;
}
