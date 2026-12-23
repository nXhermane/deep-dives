import { Client } from "pg";
import path from "node:path";
import { readdir, readFile } from "node:fs/promises";

const MIGRATION_LOCK_NS = 1001;
const MIGRATION_LOCK_ID = 1;

export async function runMigrations() {
  const DATABASE_URL = process.env.DATABASE_URL?.trim();
  if (!DATABASE_URL) {
    throw new Error("La variable DATABASE_URL doit être fournir.");
  }
  const client = new Client({
    connectionString: DATABASE_URL,
  });
  await client.connect();

  try {
    console.log("Attente du verrou de migration...");
    await client.query("select pg_advisory_lock($1, $2)", [
      MIGRATION_LOCK_NS,
      MIGRATION_LOCK_ID,
    ]);
    console.log("Verrou acquis.");
    await client.query(`
      create table if not exists schema_migrations(
        version text primary key,
        executed_at timestamptz not null default now()
        );`);

    const { rows } = await client.query<{ version: string }>(
      "select version from schema_migrations",
    );
    const executedVersions = new Set(rows.map((r) => r.version));

    const migrationsDir = path.resolve("./migrations");
    const files = (await readdir(migrationsDir))
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of files) {
      if (executedVersions.has(file)) {
        continue;
      }
      console.log`Execution de ${file}...`;
      const sql = await readFile(path.join(migrationsDir, file), "utf8");

      try {
        await client.query("begin");
        await client.query(`set local lock_timeout = '10s'`);
        await client.query(sql);
        await client.query(
          "insert into schema_migrations (version) values ($1)",
          [file],
        );
        await client.query("commit");
        console.log(`${file} appliquée.`);
      } catch (err) {
        await client.query("rollback");
        console.error("Échec sur ${file} : ", err);
        throw err;
      }
    }
    console.log("Base de données à jour.");
  } finally {
    try {
      await client.query("select pg_advisory_unlock($1,$2)", [
        MIGRATION_LOCK_NS,
        MIGRATION_LOCK_ID,
      ]);
    } finally {
      await client.end();
    }
  }
}

if (import.meta.main) {
  runMigrations().catch((err) => {
    console.error("Erreur critique de migration : ", err);
    process.exit(1);
  });
}
