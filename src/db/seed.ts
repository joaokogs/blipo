import { createClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import {
  migrationUrl,
  supabaseSecretKey,
  supabaseUrl as readSupabaseUrl,
} from "../lib/env";
import { accessEvents, profiles, stalls } from "./schema";

const url = migrationUrl();
const supabaseUrl = readSupabaseUrl();
const serviceRoleKey = supabaseSecretKey();

if (!url || !supabaseUrl || !serviceRoleKey) {
  console.error(
    "Faltam variáveis: DATABASE_URL (ou DIRECT_URL), NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY.",
  );
  process.exit(1);
}

const sqlClient = postgres(url, { prepare: false, ssl: "require", max: 2 });
const db = drizzle(sqlClient, { schema: { accessEvents, profiles, stalls } });
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findAuthUserByEmail(email: string) {
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });

    if (error) {
      throw new Error(error.message);
    }

    const found = data.users.find((user) => user.email?.toLowerCase() === email);

    if (found) {
      return found;
    }

    if (data.users.length < 200) {
      return null;
    }
  }

  return null;
}

async function ensureAuthUser(email: string, password: string) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (!error && data.user) {
    return data.user.id;
  }

  const existing = await findAuthUserByEmail(email);

  if (!existing) {
    throw new Error(`Não foi possível criar ${email}: ${error?.message}`);
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(
    existing.id,
    { password, email_confirm: true, ban_duration: "none" },
  );

  if (updateError) {
    throw new Error(`Não foi possível atualizar ${email}: ${updateError.message}`);
  }

  return existing.id;
}

type SeedStall = {
  name: string;
  category: string;
  enabled: boolean;
  user?: {
    email: string;
    password: string;
    mustChange: boolean;
  };
};

const seedStalls: SeedStall[] = [
  {
    name: "Fumaça & Cia",
    category: "Defumados",
    enabled: true,
    user: { email: "rafa@fumaca.com", password: "blipo1234", mustChange: false },
  },
  {
    name: "Taco Loco",
    category: "Mexicano",
    enabled: true,
    user: { email: "lu@tacoloco.com", password: "blipo1234", mustChange: false },
  },
  {
    name: "Doce Fino",
    category: "Doces",
    enabled: true,
    user: {
      email: "bea@docefino.com",
      password: "DOCE24HR",
      mustChange: true,
    },
  },
  {
    name: "Verde Vivo",
    category: "Vegano",
    enabled: true,
    user: {
      email: "caio@verdevivo.com",
      password: "blipo1234",
      mustChange: false,
    },
  },
  {
    name: "Caldo & Cia",
    category: "Sopas",
    enabled: false,
    user: {
      email: "nanda@caldoecia.com",
      password: "blipo1234",
      mustChange: false,
    },
  },
  {
    name: "Pão & Vinho",
    category: "Frios",
    enabled: false,
    user: {
      email: "joao@paoandvinho.com",
      password: "PAO24HRS",
      mustChange: true,
    },
  },
  {
    name: "Paella do Mar",
    category: "Espanhol",
    enabled: true,
    user: {
      email: "mar@paelladomar.com",
      password: "MAR24HRS",
      mustChange: true,
    },
  },
  { name: "Sorvete Artesanal", category: "Sobremesas", enabled: false },
  { name: "Pastel do Zé", category: "Pastéis", enabled: true },
  {
    name: "Café da Praça",
    category: "Cafés",
    enabled: true,
    user: {
      email: "cafe@cafedapraca.com",
      password: "blipo1234",
      mustChange: false,
    },
  },
];

async function main() {
  console.log("Semeando Blipo…");

  const adminId = await ensureAuthUser("marina@saborerua.com", "blipo1234");

  await db
    .insert(profiles)
    .values({
      id: adminId,
      email: "marina@saborerua.com",
      role: "admin",
      stallId: null,
      mustChangePassword: false,
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        email: "marina@saborerua.com",
        role: "admin",
        stallId: null,
        mustChangePassword: false,
        updatedAt: new Date(),
      },
    });

  for (const seed of seedStalls) {
    const [stall] = await db
      .insert(stalls)
      .values({
        name: seed.name,
        category: seed.category,
        enabled: seed.enabled,
      })
      .onConflictDoUpdate({
        target: stalls.name,
        set: { category: seed.category, enabled: seed.enabled, updatedAt: new Date() },
      })
      .returning({ id: stalls.id, name: stalls.name });

    if (!seed.user) {
      continue;
    }

    const userId = await ensureAuthUser(seed.user.email, seed.user.password);

    await db
      .insert(profiles)
      .values({
        id: userId,
        email: seed.user.email,
        role: "stall",
        stallId: stall.id,
        mustChangePassword: seed.user.mustChange,
        lastAccessAt: seed.user.mustChange ? null : new Date(Date.now() - 3 * 60 * 60 * 1000),
      })
      .onConflictDoUpdate({
        target: profiles.id,
        set: {
          email: seed.user.email,
          role: "stall",
          stallId: stall.id,
          mustChangePassword: seed.user.mustChange,
          updatedAt: new Date(),
        },
      });

    if (seed.user.mustChange) {
      const [existing] = await db
        .select({ id: accessEvents.id })
        .from(accessEvents)
        .where(eq(accessEvents.stallId, stall.id))
        .limit(1);

      if (!existing) {
        await db.insert(accessEvents).values({
          stallId: stall.id,
          actorId: adminId,
          email: seed.user.email,
          kind: "temp_password_sent",
        });
      }
    }
  }

  console.log("Pronto.");
  console.log("Admin: marina@saborerua.com / blipo1234");
  console.log("Barracas com senha definitiva: blipo1234");
  console.log("Temporárias de seed: DOCE24HR (Doce Fino), MAR24HRS (Paella), PAO24HRS (Pão & Vinho)");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sqlClient.end();
  });
