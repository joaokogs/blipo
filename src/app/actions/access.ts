"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  AccessError,
  createStall,
  grantAccess,
  setStallEnabled,
} from "@/lib/access";
import type { AccessActionState } from "@/lib/action-types";
import { requireAdmin } from "@/lib/auth";

export async function releaseAccess(
  _previousState: AccessActionState,
  formData: FormData,
): Promise<AccessActionState> {
  const admin = await requireAdmin();

  try {
    let stallId = String(formData.get("stallId") ?? "");
    const email = String(formData.get("email") ?? "");

    if (stallId === "new") {
      const name = String(formData.get("newStallName") ?? "").trim();
      const category = String(formData.get("newStallCategory") ?? "").trim();

      if (!name) {
        return { error: "Informe o nome da nova barraca." };
      }

      const stall = await createStall({ name, category });
      stallId = stall.id;
    }

    if (!stallId) {
      return { error: "Selecione a barraca." };
    }

    const result = await grantAccess({
      actorId: admin.id,
      stallId,
      email,
    });

    revalidatePath("/admin/acessos");

    return { result };
  } catch (error) {
    if (error instanceof AccessError) {
      return { error: error.message };
    }

    console.error("[blipo] falha ao liberar acesso", error);

    return { error: "Não foi possível liberar o acesso. Tente novamente." };
  }
}

export async function resendAccess(
  _previousState: AccessActionState,
  formData: FormData,
): Promise<AccessActionState> {
  const admin = await requireAdmin();

  try {
    const stallId = String(formData.get("stallId") ?? "");
    const email = String(formData.get("email") ?? "");

    if (!stallId || !email) {
      return { error: "Dados da barraca incompletos." };
    }

    const result = await grantAccess({
      actorId: admin.id,
      stallId,
      email,
    });

    revalidatePath("/admin/acessos");

    return { result };
  } catch (error) {
    if (error instanceof AccessError) {
      return { error: error.message };
    }

    console.error("[blipo] falha ao reenviar acesso", error);

    return { error: "Não foi possível reenviar o acesso. Tente novamente." };
  }
}

export async function toggleStallAccess(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const stallId = String(formData.get("stallId") ?? "");
  const enabled = formData.get("enabled") === "true";

  if (!stallId) {
    redirect("/admin/acessos?erro=Barraca%20inv%C3%A1lida.");
  }

  try {
    await setStallEnabled({
      actorId: admin.id,
      stallId,
      enabled,
    });
  } catch (error) {
    if (error instanceof AccessError) {
      redirect(`/admin/acessos?erro=${encodeURIComponent(error.message)}`);
    }

    console.error("[blipo] falha ao alterar acesso da barraca", error);
    redirect(
      `/admin/acessos?erro=${encodeURIComponent("Não foi possível alterar o acesso.")}`,
    );
  }

  revalidatePath("/admin/acessos");
}
