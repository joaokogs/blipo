"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type {
  MenuActionState,
  MenuAvailabilityActionState,
} from "@/lib/action-types";
import { requireStallUser } from "@/lib/auth";
import {
  deleteMenuItem,
  MenuError,
  saveMenuItem,
  setMenuItemAvailability,
} from "@/lib/menu";
import { parsePriceToCents } from "@/lib/order-utils";

async function currentStallId(): Promise<string> {
  const user = await requireStallUser();

  if (!user.stallId) {
    redirect("/login");
  }

  return user.stallId;
}

function revalidateMenu(stallId: string) {
  revalidatePath("/painel/cardapio");
  revalidatePath("/comprar");
  revalidatePath(`/comprar/${stallId}`);
}

export async function saveMenuItemAction(
  _previousState: MenuActionState,
  formData: FormData,
): Promise<MenuActionState> {
  const stallId = await currentStallId();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "");
  const description = String(formData.get("description") ?? "");
  const category = String(formData.get("category") ?? "");
  const price = String(formData.get("price") ?? "");
  const priceCents = parsePriceToCents(price);
  const availabilityProvided = formData.get("availabilityProvided") === "1";
  const available = availabilityProvided
    ? formData.get("available") === "on"
    : undefined;

  if (priceCents === null) {
    return { error: "Preço inválido. Use, por exemplo, 32,00." };
  }

  try {
    await saveMenuItem({
      id: id || undefined,
      stallId,
      name,
      description,
      category,
      priceCents,
      available,
      featured: formData.get("featured") === "on",
    });
  } catch (error) {
    if (error instanceof MenuError) {
      return { error: error.message };
    }

    console.error("[blipo] falha ao salvar item do cardápio", error);

    return { error: "Não foi possível salvar o item. Tente novamente." };
  }

  revalidateMenu(stallId);

  return {
    success: id ? "Item atualizado." : "Item adicionado ao cardápio.",
  };
}

export async function toggleMenuAvailability(
  _previousState: MenuAvailabilityActionState,
  formData: FormData,
): Promise<MenuAvailabilityActionState> {
  const stallId = await currentStallId();
  const id = String(formData.get("id") ?? "");
  const available = formData.get("available") === "true";

  if (!id) {
    return { error: "Item inválido. Atualize a página e tente novamente." };
  }

  try {
    await setMenuItemAvailability({ id, stallId, available });
  } catch (error) {
    console.error("[blipo] falha ao alterar disponibilidade do item", error);

    return {
      error: "Não foi possível atualizar a disponibilidade. Tente novamente.",
    };
  }

  revalidateMenu(stallId);

  return {};
}

export async function removeMenuItem(formData: FormData): Promise<void> {
  const stallId = await currentStallId();
  const id = String(formData.get("id") ?? "");

  if (!id) {
    return;
  }

  await deleteMenuItem({ id, stallId });
  revalidateMenu(stallId);
}
