export function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
}

export function supabasePublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    ""
  );
}

export function supabaseSecretKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""
  );
}

export function databaseUrl(): string {
  return process.env.DATABASE_URL ?? "";
}

export function migrationUrl(): string {
  const direct = process.env.DIRECT_URL;

  if (direct) {
    return direct;
  }

  const pooled = databaseUrl();

  // Sem DIRECT_URL, usa o session pooler do Supabase (mesmo host, porta 5432).
  return pooled.replace(":6543", ":5432");
}
