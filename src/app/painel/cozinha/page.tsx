import { redirect } from "next/navigation";

import { KitchenBoard } from "@/components/panel/kitchen-board";
import { PanelShell } from "@/components/panel/shell";
import { requireStallUser } from "@/lib/auth";
import { getOrderCounts, listKitchenOrders } from "@/lib/orders";

export const metadata = {
  title: "Cozinha",
};

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const user = await requireStallUser();

  if (!user.stallId) {
    redirect("/login");
  }

  const [orders, counts] = await Promise.all([
    listKitchenOrders(user.stallId),
    getOrderCounts(user.stallId),
  ]);

  const activeOrders = counts.received + counts.preparing + counts.ready;

  return (
    <PanelShell
      stallName={user.stallName ?? "Minha barraca"}
      category={user.stallCategory}
      email={user.email}
      active="cozinha"
      pendingOrders={activeOrders}
    >
      <KitchenBoard orders={orders} readyCount={counts.ready} />
    </PanelShell>
  );
}
