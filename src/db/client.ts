import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

type Sql = ReturnType<typeof postgres>;
type Database = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as {
  blipoSql?: Sql;
  blipoDb?: Database;
};

export function db(): Database {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error(
      "DATABASE_URL não configurada. Adicione a connection string do Supabase no .env.",
    );
  }

  if (!globalForDb.blipoSql) {
    globalForDb.blipoSql = postgres(url, {
      prepare: false,
      ssl: "require",
      max: 5,
    });
  }

  if (!globalForDb.blipoDb) {
    globalForDb.blipoDb = drizzle(globalForDb.blipoSql, { schema });
  }

  return globalForDb.blipoDb;
}
