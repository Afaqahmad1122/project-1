import { Module } from "@nestjs/common";
import { DatabaseModule } from "../db/database.module";
import { AuthRepository } from "../repositories/auth.repository";
import { AuthController } from "../routes/auth.controller";
import { AuthService } from "../services/auth.service";
import { SessionGuard } from "./session.guard";

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [AuthRepository, AuthService, SessionGuard],
  exports: [SessionGuard, AuthService, AuthRepository],
})
export class AuthModule {}
