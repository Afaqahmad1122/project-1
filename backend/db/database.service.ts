import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { createPool, type PoolConnection, type QueryResult } from "mysql2/promise";
import { databaseConfig } from "../config/database.config";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool = createPool(databaseConfig());

  execute<T extends QueryResult>(sql: string, parameters: SqlParameter[] = []) {
    return this.pool.execute<T>(sql, parameters);
  }

  async transaction<T>(operation: (connection: PoolConnection) => Promise<T>): Promise<T> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await operation(connection);
      await connection.commit();
      return result;
    } catch (error) {
      try {
        await connection.rollback();
      } catch {
        connection.destroy();
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  async checkConnection(): Promise<void> {
    await this.pool.query("SELECT 1");
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}

export type SqlParameter = string | number | Date | Buffer | null;
