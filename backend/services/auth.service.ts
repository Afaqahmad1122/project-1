import { createHash, randomBytes } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import type { AuthSession } from "../auth/auth-session";
import { verifyPassword } from "../auth/password";
import { AuthRepository } from "../repositories/auth.repository";
import type { LoginCredentials } from "../validation/auth.validation";

const sessionLifetimeMs = 12 * 60 * 60 * 1000;

export function tokenDigest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

@Injectable()
export class AuthService {
  constructor(private readonly auth: AuthRepository) {}

  async login({ email, password }: LoginCredentials, source: string) {
    const retryAfterSeconds = await this.auth.consumeLoginQuota(tokenDigest(`ip:${source}`), tokenDigest(`email:${email}`));
    if (retryAfterSeconds) return { retryAfterSeconds };

    const user = await this.auth.findUser(email);
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!valid || !user || user.disabledAt) throw new UnauthorizedException("Invalid email or password.");

    const accessToken = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + sessionLifetimeMs);
    if (!(await this.auth.createSession(user, tokenDigest(accessToken), expiresAt))) {
      throw new UnauthorizedException("Invalid email or password.");
    }
    return { accessToken, tokenType: "Bearer", expiresAt, user: { id: user.id, email: user.email, role: user.role } };
  }

  async verifySession(token: string): Promise<AuthSession | undefined> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return;
    const tokenHash = tokenDigest(token);
    const session = await this.auth.findSession(tokenHash);
    if (session) {
      return { user: { id: session.id, email: session.email, role: session.role }, tokenHash, expiresAt: session.expiresAt };
    }
  }

  async logout(session: AuthSession) {
    await this.auth.revokeSession(session.tokenHash);
  }
}
