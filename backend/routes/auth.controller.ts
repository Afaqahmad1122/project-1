import { Body, Controller, Get, HttpCode, HttpException, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { AuthSession } from "../auth/auth-session";
import { SessionGuard } from "../auth/session.guard";
import { AuthService } from "../services/auth.service";
import { parseLogin } from "../validation/auth.validation";

type LoginRequest = { ip?: string; socket: { remoteAddress?: string } };
type HeaderResponse = { setHeader(name: string, value: string): void };

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() request: LoginRequest, @Res({ passthrough: true }) response: HeaderResponse) {
    response.setHeader("Cache-Control", "no-store");
    const source = request.ip ?? request.socket.remoteAddress ?? "unknown";
    const result = await this.auth.login(parseLogin(body), source);
    if (result.retryAfterSeconds !== undefined) {
      response.setHeader("Retry-After", String(result.retryAfterSeconds));
      throw new HttpException("Too many sign-in attempts. Try again later.", 429);
    }
    return result;
  }

  @Get("me")
  @UseGuards(SessionGuard)
  me(@Req() request: { authSession: AuthSession }) {
    return request.authSession.user;
  }

  @Post("logout")
  @UseGuards(SessionGuard)
  @HttpCode(204)
  async logout(@Req() request: { authSession: AuthSession }) {
    await this.auth.logout(request.authSession);
  }
}
