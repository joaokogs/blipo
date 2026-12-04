import Link from "next/link";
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

  const summary = [
    { value: items.length, label: "Itens" },
    { value: available, label: "Ativos" },
    { value: items.length - available, label: "Inativos" },
  ];

  return (
    <PanelShell
      stallName={user.stallName ?? "Minha barraca"}
      category={user.stallCategory}
      email={user.email}
      active="cardapio"
      pendingOrders={activeOrders}
    >
      <div>
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-[11px] font-medium tracking-[0.12em] text-ink-3 uppercase">
              Cardápio da barraca
            </p>
            <h1 className="mt-2 font-display text-[36px] leading-none font-semibold tracking-tight">
              Cardápio
            </h1>
            <p className="mt-3 max-w-xl text-[13px] leading-6 text-ink-2">
              Ative ou pause itens com um toque. As mudanças aparecem na hora no
              cardápio público do festival.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-x-7 gap-y-3">
            <dl className="flex gap-5">
              {summary.map((item) => (
                <div key={item.label}>
                  <dt className="text-[11px] text-ink-2">{item.label}</dt>
                  <dd className="mt-1 font-display text-[26px] leading-none font-semibold">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <Link
              href={`/comprar/${user.stallId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-xs text-ink-2 underline-offset-4 hover:text-ink hover:underline"
            >
              Ver cardápio público
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </div>

      <MenuManager items={items} />
    </PanelShell>
  );
}
