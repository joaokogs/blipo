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
  const available = items.filter((item) => item.available).length;

  return (
    <PanelShell
      stallName={user.stallName ?? "Minha barraca"}
      category={user.stallCategory}
      email={user.email}
      active="cardapio"
      pendingOrders={activeOrders}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mono-label">Cardápio da barraca</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">
            Cardápio
          </h1>
          <p className="mt-2 max-w-xl text-[12px] leading-5 text-ink-2">
            Publique itens, preços e disponibilidade. O cliente vê a atualização
            na hora no app do festival.
          </p>
        </div>

        <div className="flex gap-6 border-t border-line pt-3 sm:border-t-0 sm:pt-0">
          {[
            [items.length, "itens"],
            [available, "disponíveis"],
            [items.length - available, "esgotados"],
          ].map(([value, label]) => (
            <div key={label}>
              <p className="font-display text-2xl font-semibold">{value}</p>
              <p className="mono-label mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <MenuManager items={items} />
    </PanelShell>
  );
}
