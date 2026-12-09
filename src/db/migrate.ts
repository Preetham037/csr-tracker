try {
  process.loadEnvFile();
} catch {
  // .env optional if env vars already injected
}
import fs from "node:fs/promises";
import path from "node:path";
import { getMigrations } from "better-auth/db/migration";
import { auth } from "../lib/auth";
import { pool } from "../lib/db";

export async function runAllMigrations() {
  // 1. Run Better Auth built-in migrations for user, session, account, verification
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();

  // 2. Run domain schema migrations
  const schemaPath = path.join(process.cwd(), "src/db/schema.sql");
  const sql = await fs.readFile(schemaPath, "utf8");
  await pool.query(sql);
}

if (require.main === module) {
  runAllMigrations()
    .then(async () => {
      console.log("Migrations completed successfully.");
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Migration failed:", err);
      await pool.end();
      process.exit(1);
    });
}
