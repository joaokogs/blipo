import Link from "next/link";
import { redirect } from "next/navigation";

import { LiveQueue } from "@/components/panel/queue";
import { PanelShell } from "@/components/panel/shell";
import { requireStallUser } from "@/lib/auth";
import { formatBRL, formatMinutes } from "@/lib/order-utils";
import { getPanelData } from "@/lib/orders";

export const metadata = {
  title: "Painel da barraca",
};

export const dynamic = "force-dynamic";

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function greetingFor(hour: number): string {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function ownerName(email: string): string {
  const local = email.split("@")[0] ?? "";
  const first = local.split(/[._-]/)[0] ?? "";
  return first ? capitalize(first) : "chef";
}

function dateLabel(date: Date): string {
  const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(date);
  const day = new Intl.DateTimeFormat("pt-BR", { day: "2-digit" }).format(date);
  const month = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(date);
  const time = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(date)
    .replace(":", "h");

  return `${capitalize(weekday)}, ${day} de ${month} · ${time}`;
}

export default async function StallPanelPage() {
  const user = await requireStallUser();

  if (!user.stallId) {
    redirect("/login");
  }

  const data = await getPanelData(user.stallId);
  const now = new Date();
  const maxSale = Math.max(1, ...data.hourly.map((sale) => sale.valueCents));

  const kpis = [
    {
      label: "Pedidos hoje",
      value: String(data.kpis.ordersToday),
      hint: "pedidos pagos",
    },
    {
      label: "Receita",
      value: formatBRL(data.kpis.revenueCents),
      hint: "hoje",
    },
    {
      label: "Ticket médio",
      value: formatBRL(data.kpis.avgTicketCents),
      hint: "por pedido",
    },
    {
      label: "Tempo médio",
      value: formatMinutes(data.kpis.avgPrepMinutes),
      hint: "de preparo",
    },
  ];

  return (
    <PanelShell
      stallName={user.stallName ?? "Minha barraca"}
      category={user.stallCategory}
      email={user.email}
      active="painel"
      pendingOrders={data.queue.length}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mono-label">{dateLabel(now)}</p>
          <h1 className="mt-2 font-display text-[30px] leading-tight font-semibold tracking-tight">
            {greetingFor(now.getHours())}, {ownerName(user.email)}
          </h1>
        </div>

        <Link
          href={`/comprar/${user.stallId}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 border border-line px-3 py-2 text-[11px] text-ink-2 transition-colors hover:border-ink hover:text-ink"
        >
          Ver barraca no festival
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 11 11 5M6 5h5v5" />
          </svg>
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="flex min-h-[110px] flex-col justify-between border border-line p-4"
          >
            <p className="mono-label">{kpi.label}</p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <p className="font-display text-[26px] leading-none font-semibold tracking-tight">
                {kpi.value}
              </p>
              <span className="whitespace-nowrap text-[9px] text-ink-3">
                {kpi.hint}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <LiveQueue orders={data.queue} />

        <div className="flex flex-col gap-4">
          <section className="border border-line p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[15px] font-semibold">
                Vendas por hora
              </h2>
              <span className="text-[10px] text-ink-3">
                {formatBRL(data.revenueCents)}
              </span>
            </div>

            <div className="mt-5 flex h-[100px] items-end gap-2">
              {data.hourly.map((sale) => (
                <div key={sale.label} className="flex h-full flex-1 items-end">
                  <div
                    className={sale.highlight ? "w-full bg-ink" : "w-full bg-line"}
                    style={{
                      height: `${Math.max(2, (sale.valueCents / maxSale) * 100)}%`,
                    }}
                    title={`${sale.label} · ${formatBRL(sale.valueCents)}`}
                  />
                </div>
              ))}
            </div>

            <div className="mt-2 flex gap-2">
              {data.hourly.map((sale) => (
                <span
                  key={sale.label}
                  className="flex-1 text-center text-[8px] text-ink-3"
                >
                  {sale.label}
                </span>
              ))}
            </div>
          </section>

          <section className="border border-line p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[15px] font-semibold">
                Mais vendidos
              </h2>
              <span className="mono-label">Hoje</span>
            </div>

            <ul className="mt-3">
              {data.topItems.length === 0 ? (
                <li className="py-4 text-[10px] text-ink-3">
                  Sem vendas registradas hoje.
                </li>
              ) : null}

              {data.topItems.map((item, index) => (
                <li
                  key={item.name}
                  className="flex items-center justify-between gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-[8px] text-ink-3">
                      0{index + 1}
                    </span>
                    <span className="text-[11.5px]">{item.name}</span>
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[9px] text-ink-3">
                      {item.quantity}×
                    </span>
                    <span className="text-[11px]">
                      {formatBRL(item.revenueCents).replace(/\s/g, " ")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </PanelShell>
  );
}
