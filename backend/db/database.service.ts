import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { createPool } from "mysql2/promise";
import { databaseConfig } from "../config/database.config";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool = createPool(databaseConfig());

  async checkConnection(): Promise<void> {
    await this.pool.query("SELECT 1");
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
