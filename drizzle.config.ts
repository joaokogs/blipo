import { defineConfig } from "drizzle-kit";

import { migrationUrl } from "./src/lib/env";

function withSsl(value: string): string {
  if (!value) {
    return value;
  }

  try {
    const url = new URL(value);

    if (!url.searchParams.has("sslmode")) {
      url.searchParams.set("sslmode", "require");
    }

    return url.toString();
  } catch {
    return value;
  }
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: withSsl(migrationUrl()),
  },
  verbose: true,
  strict: true,
});
