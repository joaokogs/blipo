import "server-only";

import { and, asc, eq, max } from "drizzle-orm";

import { db } from "@/db/client";
import { menuItems } from "@/db/schema";

export type MenuItemView = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  priceCents: number;
  available: boolean;
  featured: boolean;
  position: number;
};

export async function listMenuItems(stallId: string): Promise<MenuItemView[]> {
  return db()
    .select({
      id: menuItems.id,
      name: menuItems.name,
      description: menuItems.description,
      category: menuItems.category,
      priceCents: menuItems.priceCents,
      available: menuItems.available,
      featured: menuItems.featured,
      position: menuItems.position,
    })
    .from(menuItems)
    .where(eq(menuItems.stallId, stallId))
    .orderBy(asc(menuItems.position), asc(menuItems.name));
}

export async function saveMenuItem(input: {
  id?: string;
  stallId: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  available?: boolean;
  featured: boolean;
}): Promise<{ id: string }> {
  const name = input.name.trim();

  if (name.length < 2) {
    throw new MenuError("Informe o nome do item.");
  }

  if (!Number.isInteger(input.priceCents) || input.priceCents <= 0) {
    throw new MenuError("Informe um preço válido.");
  }

  const category = input.category.trim() || "Destaques";
  const now = new Date();

  try {
    if (input.id) {
      const [existing] = await db()
        .select({ id: menuItems.id })
        .from(menuItems)
        .where(and(eq(menuItems.id, input.id), eq(menuItems.stallId, input.stallId)))
        .limit(1);

      if (!existing) {
        throw new MenuError("Item não encontrado.");
      }

      await db()
        .update(menuItems)
        .set({
          name,
          description: input.description.trim() || null,
          category,
          priceCents: input.priceCents,
          ...(input.available === undefined
            ? {}
            : { available: input.available }),
          featured: input.featured,
          updatedAt: now,
        })
        .where(eq(menuItems.id, input.id));

      return { id: input.id };
    }

    const [current] = await db()
      .select({ maxPosition: max(menuItems.position) })
      .from(menuItems)
      .where(eq(menuItems.stallId, input.stallId));

    const [created] = await db()
      .insert(menuItems)
      .values({
        stallId: input.stallId,
        name,
        description: input.description.trim() || null,
        category,
        priceCents: input.priceCents,
        available: input.available ?? true,
        featured: input.featured,
        position: (current?.maxPosition ?? 0) + 1,
      })
      .returning({ id: menuItems.id });

    return created;
  } catch (error) {
    if (error instanceof Error && error.message.includes("duplicate key")) {
      throw new MenuError("Já existe um item com esse nome no cardápio.");
    }

    throw error;
  }
}

export class MenuError extends Error {}

export async function setMenuItemAvailability(input: {
  id: string;
  stallId: string;
  available: boolean;
}): Promise<void> {
  await db()
    .update(menuItems)
    .set({ available: input.available, updatedAt: new Date() })
    .where(and(eq(menuItems.id, input.id), eq(menuItems.stallId, input.stallId)));
}

export async function deleteMenuItem(input: {
  id: string;
  stallId: string;
}): Promise<void> {
  await db()
    .delete(menuItems)
    .where(and(eq(menuItems.id, input.id), eq(menuItems.stallId, input.stallId)));
}
