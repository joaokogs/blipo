import { redirect } from "next/navigation";

import { MenuManager } from "@/components/panel/menu-manager";
import { PanelShell } from "@/components/panel/shell";
import { requireStallUser } from "@/lib/auth";
import { listMenuItems } from "@/lib/menu";
import { getOrderCounts } from "@/lib/orders";

export const metadata = {
  title: "Cardápio",
};

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const user = await requireStallUser();

  if (!user.stallId) {
    redirect("/login");
  }

  const [items, counts] = await Promise.all([
    listMenuItems(user.stallId),
    getOrderCounts(user.stallId),
  ]);

  const activeOrders = counts.received + counts.preparing + counts.ready;

  return (
    <PanelShell
      stallName={user.stallName ?? "Minha barraca"}
      category={user.stallCategory}
      email={user.email}
      active="cardapio"
      pendingOrders={activeOrders}
    >
      <MenuManager
        items={items}
        stallName={user.stallName ?? "Minha barraca"}
        publicHref={`/comprar/${user.stallId}`}
      />
    </PanelShell>
  );
}
