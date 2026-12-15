import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { DatabaseService } from "../db/database.service";

@Controller("health")
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async check() {
    try {
      await this.database.checkConnection();
    } catch {
      throw new ServiceUnavailableException("MySQL is unavailable.");
    }

    return { status: "ok", database: "mysql" };
  }
}
