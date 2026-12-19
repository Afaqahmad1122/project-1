export const superAdminUsername = "afaqahmadnaeem";
export const existingOrganizationId = 1;

export type OrganizationRole = "staff" | "admin" | "customer";
export type AuthRole = OrganizationRole | "super_admin";

export interface AuthUser {
  id: number;
  email: string | null;
  username: string | null;
  role: AuthRole;
  organizationId: number | null;
  organizationName: string | null;
}

export interface AccountSummary {
  id: number;
  email: string | null;
  role: AuthRole;
  createdAt: Date;
  disabledAt: Date | null;
}

export interface AuthSession {
  user: AuthUser;
  tokenHash: Buffer;
  expiresAt: Date;
}

export interface OrganizationRequest {
  authSession?: AuthSession;
  appointmentService?: boolean;
  organizationId: number;
  customerEmail?: string;
}
