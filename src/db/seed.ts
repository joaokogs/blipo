import { createClient } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import {
  migrationUrl,
  supabaseSecretKey,
  supabaseUrl as readSupabaseUrl,
} from "../lib/env";
import {
  accessEvents,
  menuItems,
  orderItems,
  orders,
  profiles,
  stalls,
} from "./schema";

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

type SeedMenuItem = {
  name: string;
  description: string;
  category: string;
  priceCents: number;
  featured?: boolean;
};

const seedMenus: Record<string, SeedMenuItem[]> = {
  "Fumaça & Cia": [
    {
      name: "Costela Defumada",
      description: "Brioche, costela 12h, cebola crocante e molho da casa",
      category: "Sanduíches",
      priceCents: 3200,
      featured: true,
    },
    {
      name: "Fumaça Burger",
      description: "Blend 180g, queijo prato, picles e maionese defumada",
      category: "Sanduíches",
      priceCents: 2800,
      featured: true,
    },
    {
      name: "Batata Rústica",
      description: "Páprica, alecrim e aioli de alho assado",
      category: "Acompanhamentos",
      priceCents: 1800,
    },
    {
      name: "Anéis de Cebola",
      description: "Empanados na hora, páprica e molho ranch",
      category: "Acompanhamentos",
      priceCents: 1800,
    },
    {
      name: "Limonada Defumada",
      description: "Limão siciliano, açúcar mascavo e gelo",
      category: "Bebidas",
      priceCents: 1200,
    },
    {
      name: "Cerveja Artesanal",
      description: "Pilsen local 355ml, bem gelada",
      category: "Bebidas",
      priceCents: 1600,
    },
    {
      name: "Molho Extra",
      description: "Maionese defumada da casa · 60g",
      category: "Extras",
      priceCents: 500,
    },
  ],
  "Taco Loco": [
    {
      name: "Taco al Pastor",
      description: "Tortilla de milho, porco marinado, abacaxi e coentro",
      category: "Tacos",
      priceCents: 2200,
      featured: true,
    },
    {
      name: "Quesadilla",
      description: "Queijo, frango desfiado e salsa verde",
      category: "Tacos",
      priceCents: 2600,
    },
    {
      name: "Churros",
      description: "Doce de leite e canela",
      category: "Doces",
      priceCents: 1200,
    },
    {
      name: "Água",
      description: "500ml",
      category: "Bebidas",
      priceCents: 600,
    },
  ],
  "Doce Fino": [
    {
      name: "Brigadeiro",
      description: "Chocolate 70% e granulado belga",
      category: "Doces",
      priceCents: 700,
      featured: true,
    },
    {
      name: "Bolo de Pote",
      description: "Massa de cacau, recheio de ninho",
      category: "Bolos",
      priceCents: 1400,
    },
    {
      name: "Brownie",
      description: "Casquinha crocante e centro úmido",
      category: "Bolos",
      priceCents: 1200,
    },
  ],
  "Verde Vivo": [
    {
      name: "Bowl Vegano",
      description: "Arroz integral, grão-de-bico, legumes e tahine",
      category: "Bowls",
      priceCents: 2900,
      featured: true,
    },
    {
      name: "Salada da Estação",
      description: "Folhas, tomate confit e sementes",
      category: "Bowls",
      priceCents: 2400,
    },
    {
      name: "Suco Verde",
      description: "Couve, abacaxi, gengibre e limão",
      category: "Bebidas",
      priceCents: 1400,
    },
  ],
  "Caldo & Cia": [
    {
      name: "Caldo Verde",
      description: "Couve, batata e linguiça",
      category: "Caldos",
      priceCents: 1900,
      featured: true,
    },
    {
      name: "Pão de Alho",
      description: "Assado na hora",
      category: "Extras",
      priceCents: 500,
    },
  ],
  "Pão & Vinho": [
    {
      name: "Tábua de Frios",
      description: "Queijos, presunto cru e geleia",
      category: "Tábuas",
      priceCents: 4200,
      featured: true,
    },
    {
      name: "Taça de Vinho",
      description: "Tinto da casa 150ml",
      category: "Bebidas",
      priceCents: 2500,
    },
  ],
  "Paella do Mar": [
    {
      name: "Paella",
      description: "Arroz, frutos do mar e açafrão",
      category: "Paellas",
      priceCents: 4800,
      featured: true,
    },
    {
      name: "Sangria",
      description: "Vinho, frutas e especiarias",
      category: "Bebidas",
      priceCents: 1800,
    },
  ],
  "Sorvete Artesanal": [
    {
      name: "Sorvete",
      description: "Duas bolas artesanais",
      category: "Sorvetes",
      priceCents: 1200,
      featured: true,
    },
  ],
  "Pastel do Zé": [
    {
      name: "Pastel de Carne",
      description: "Massa fina frita na hora",
      category: "Pastéis",
      priceCents: 1400,
      featured: true,
    },
    {
      name: "Pastel de Queijo",
      description: "Queijo derretido",
      category: "Pastéis",
      priceCents: 1300,
    },
  ],
  "Café da Praça": [
    {
      name: "Espresso",
      description: "Grãos torrados na semana",
      category: "Cafés",
      priceCents: 800,
      featured: true,
    },
    {
      name: "Cappuccino",
      description: "Espresso, leite vaporizado e cacau",
      category: "Cafés",
      priceCents: 1400,
    },
    {
      name: "Pão de Queijo",
      description: "Assado na hora",
      category: "Extras",
      priceCents: 900,
    },
  ],
};

async function seedMenu(stallId: string, items: SeedMenuItem[]) {
  for (const [index, item] of items.entries()) {
    await db
      .insert(menuItems)
      .values({
        stallId,
        name: item.name,
        description: item.description,
        category: item.category,
        priceCents: item.priceCents,
        featured: item.featured ?? false,
        position: index,
      })
      .onConflictDoUpdate({
        target: [menuItems.stallId, menuItems.name],
        set: {
          description: item.description,
          category: item.category,
          priceCents: item.priceCents,
          featured: item.featured ?? false,
          position: index,
          updatedAt: new Date(),
        },
      });
  }
}

function todayAt(hour: number, minute: number): Date {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
}

async function seedOrder(input: {
  stallId: string;
  code: string;
  pickupCode: string;
  customerName: string;
  status: "received" | "preparing" | "ready" | "picked_up";
  createdAt: Date;
  readyAt?: Date;
  pickedUpAt?: Date;
  items: { menuItemId: string; name: string; quantity: number; unitPriceCents: number }[];
  paymentMethod?: string;
}) {
  const totalCents = input.items.reduce(
    (total, item) => total + item.quantity * item.unitPriceCents,
    0,
  );

  const [created] = await db
    .insert(orders)
    .values({
      stallId: input.stallId,
      code: input.code,
      pickupCode: input.pickupCode,
      customerName: input.customerName,
      status: input.status,
      totalCents,
      paymentMethod: input.paymentMethod ?? "pix",
      createdAt: input.createdAt,
      readyAt: input.readyAt ?? null,
      pickedUpAt: input.pickedUpAt ?? null,
    })
    .onConflictDoNothing({ target: orders.code })
    .returning({ id: orders.id });

  if (!created) {
    return;
  }

  await db.insert(orderItems).values(
    input.items.map((item) => ({
      orderId: created.id,
      menuItemId: item.menuItemId,
      name: item.name,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
    })),
  );
}

async function seedFumacaOrders(stallId: string) {
  const menu = await db
    .select({
      id: menuItems.id,
      name: menuItems.name,
      priceCents: menuItems.priceCents,
    })
    .from(menuItems)
    .where(eq(menuItems.stallId, stallId));

  const byName = new Map(menu.map((item) => [item.name, item]));

  function item(name: string, quantity = 1) {
    const found = byName.get(name);

    if (!found) {
      throw new Error(`Item de seed não encontrado: ${name}`);
    }

    return {
      menuItemId: found.id,
      name: found.name,
      quantity,
      unitPriceCents: found.priceCents,
    };
  }

  const now = Date.now();
  const minutesAgo = (minutes: number) => new Date(now - minutes * 60 * 1000);

  await seedOrder({
    stallId,
    code: "K7XQ",
    pickupCode: "42",
    customerName: "Maria Oliveira",
    status: "preparing",
    createdAt: minutesAgo(11),
    items: [item("Costela Defumada", 2), item("Limonada Defumada")],
  });

  await seedOrder({
    stallId,
    code: "B2MN",
    pickupCode: "07",
    customerName: "João Pedro",
    status: "received",
    createdAt: minutesAgo(8),
    items: [item("Fumaça Burger"), item("Batata Rústica")],
  });

  await seedOrder({
    stallId,
    code: "T9PR",
    pickupCode: "13",
    customerName: "Ana Clara",
    status: "received",
    createdAt: minutesAgo(4),
    items: [item("Costela Defumada")],
  });

  await seedOrder({
    stallId,
    code: "Z4HD",
    pickupCode: "55",
    customerName: "Lucas Reis",
    status: "ready",
    createdAt: minutesAgo(6),
    readyAt: minutesAgo(1),
    items: [item("Limonada Defumada", 2), item("Molho Extra")],
  });

  const names = [
    "Costela Defumada",
    "Fumaça Burger",
    "Batata Rústica",
    "Limonada Defumada",
    "Cerveja Artesanal",
    "Molho Extra",
  ];

  for (let index = 0; index < 28; index += 1) {
    const createdAt = todayAt(18, index * 8);
    const readyAt = new Date(createdAt.getTime() + (8 + (index % 7)) * 60 * 1000);
    const pickedUpAt = new Date(readyAt.getTime() + 2 * 60 * 1000);
    const first = names[index % names.length];
    const second = names[(index + 2) % names.length];
    const orderItemsSeed = [item(first, 1 + (index % 2))];

    if (index % 3 === 0) {
      orderItemsSeed.push(item(second));
    }

    await seedOrder({
      stallId,
      code: `C${(1000 + index).toString(36).toUpperCase()}`,
      pickupCode: String((index * 7) % 100).padStart(2, "0"),
      customerName: `Cliente ${index + 1}`,
      status: "picked_up",
      createdAt,
      readyAt,
      pickedUpAt,
      items: orderItemsSeed,
      paymentMethod: index % 4 === 0 ? "card" : "pix",
    });
  }
}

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

  let fumacaStallId: string | null = null;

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

    const menu = seedMenus[seed.name];

    if (menu) {
      await seedMenu(stall.id, menu);
    }

    if (seed.name === "Fumaça & Cia") {
      fumacaStallId = stall.id;
    }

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

  if (fumacaStallId) {
    await seedFumacaOrders(fumacaStallId);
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
