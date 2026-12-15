import { Module } from "@nestjs/common";
import { DatabaseService } from "./db/database.service";
import { HealthController } from "./routes/health.controller";

@Module({
  controllers: [HealthController],
  providers: [DatabaseService],
})
export class AppModule {}
