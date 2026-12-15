export interface AuthUser {
  id: number;
  email: string;
}

export interface AuthSession {
  user: AuthUser;
  tokenHash: Buffer;
  expiresAt: Date;
}
