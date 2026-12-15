import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { createConnection, type RowDataPacket } from "mysql2/promise";
import { databaseConfig } from "../config/database.config";

async function migrate() {
  const directory = join(__dirname, "..", "..", "db", "migrations");
  const files = (await readdir(directory)).filter((file) => /^\d{3}-.+\.sql$/.test(file)).sort();
  const { connectionLimit, ...config } = databaseConfig();
  const lock = `migrate:${createHash("sha224").update(config.database ?? "").digest("hex")}`;
  const connection = await createConnection({ ...config, multipleStatements: true });

  try {
    const [[row]] = await connection.execute<(RowDataPacket & { acquired: number | null })[]>(
      "SELECT GET_LOCK(?, 10) AS acquired", [lock],
    );
    if (row?.acquired !== 1) throw new Error("Could not acquire the database migration lock.");

    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3))
      ) ENGINE = InnoDB
    `);
    const [rows] = await connection.execute<(RowDataPacket & { name: string; checksum: string })[]>(
      "SELECT name, checksum FROM schema_migrations",
    );
    const applied = new Map(rows.map(({ name, checksum }) => [name, checksum]));

    for (const file of files) {
      const sql = (await readFile(join(directory, file), "utf8")).replace(/\r\n/g, "\n");
      const checksum = createHash("sha256").update(sql).digest("hex");
      if (applied.has(file)) {
        if (applied.get(file) !== checksum) throw new Error(`Applied migration has changed: ${file}`);
        continue;
      }
      await connection.query(sql);
      await connection.execute("INSERT INTO schema_migrations (name, checksum) VALUES (?, ?)", [file, checksum]);
      console.log(`Applied ${file}`);
    }
    console.log("Database migrations are up to date.");
  } finally {
    await connection.end();
  }
}

void migrate().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
