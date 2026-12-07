import Link from "next/link";

import { logout } from "@/app/actions/auth";

export type PanelSection = "painel" | "pedidos" | "cozinha" | "cardapio";

type IconName =
  | "grid"
  | "bag"
  | "kitchen"
  | "menu"
  | "chart"
  | "settings"
  | "exit";

function Icon({ name }: { name: IconName }) {
  const common = {
    width: 15,
    height: 15,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (name === "grid") {
    return (
      <svg {...common}>
        <rect x="2" y="2" width="5" height="5" />
        <rect x="9" y="2" width="5" height="5" />
        <rect x="2" y="9" width="5" height="5" />
        <rect x="9" y="9" width="5" height="5" />
      </svg>
    );
  }

  if (name === "bag") {
    return (
      <svg {...common}>
        <path d="M3.5 5.5h9l.7 8.5H2.8l.7-8.5Z" />
        <path d="M6 5.5V4a2 2 0 0 1 4 0v1.5" />
      </svg>
    );
  }

  if (name === "kitchen") {
    return (
      <svg {...common}>
        <path d="M2.5 6.5h11v3A3.5 3.5 0 0 1 10 13H6a3.5 3.5 0 0 1-3.5-3.5v-3Z" />
        <path d="M1.5 6.5h13" />
        <path d="M6 4V3M10 4V3" />
      </svg>
    );
  }

  if (name === "menu") {
    return (
      <svg {...common}>
        <path d="M3 3.5h10M3 8h10M3 12.5h7" />
      </svg>
    );
  }

  if (name === "chart") {
    return (
      <svg {...common}>
        <path d="M3 13V9M8 13V5M13 13V7" />
      </svg>
    );
  }

  if (name === "settings") {
    return (
      <svg {...common}>
        <path d="M3 5h10M3 11h10" />
        <circle cx="6" cy="5" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="10" cy="11" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M9.5 3H13v10H9.5" />
      <path d="M9.5 8H2M2 8l2.5-2.5M2 8l2.5 2.5" />
    </svg>
  );
}

const navItems = [
  { label: "Painel", key: "painel" as const, icon: "grid" as const, href: "/painel" },
  { label: "Pedidos", key: "pedidos" as const, icon: "bag" as const, href: "/painel/pedidos" },
  { label: "Cozinha", key: "cozinha" as const, icon: "kitchen" as const, href: "/painel/cozinha" },
  { label: "Cardápio", key: "cardapio" as const, icon: "menu" as const, href: "/painel/cardapio" },
  { label: "Relatórios", key: null, icon: "chart" as const, href: null },
  { label: "Configurações", key: null, icon: "settings" as const, href: null },
];

export function PanelSidebar({
  stallName,
  category,
  email,
  active,
  pendingOrders,
}: {
  stallName: string;
  category: string | null;
  email: string;
  active: PanelSection;
  pendingOrders: number;
}) {
  return (
    <aside className="hidden w-[250px] shrink-0 flex-col border-r border-line bg-paper lg:flex">
      <div className="flex items-center gap-3 border-b border-line px-4 py-6">
        <span className="flex size-7 items-center justify-center bg-ink font-mono text-[11px] text-paper">
          B
        </span>
        <div>
          <p className="font-display text-[15px] leading-none font-semibold">
            {stallName}
          </p>
          <p className="mono-label mt-1.5">Barraca</p>
        </div>
      </div>

      <nav className="flex flex-col gap-1 px-4 py-4">
        {navItems.map((item) => {
          const isActive = item.key === active;

          const content = (
            <>
              <span className="flex items-center gap-2.5">
                <Icon name={item.icon} />
                {item.label}
              </span>
              {item.key === "pedidos" && pendingOrders > 0 ? (
                <span className="font-mono text-[9px] text-ink-3">
                  {pendingOrders}
                </span>
              ) : null}
            </>
          );

          if (item.href) {
            return (
              <Link
                key={item.label}
                href={item.href}
                className={
                  isActive
                    ? "flex items-center justify-between bg-surface-2 px-3 py-2.5 text-[12px] font-medium"
                    : "flex items-center justify-between px-3 py-2.5 text-[12px] text-ink-2 hover:bg-surface"
                }
              >
                {content}
              </Link>
            );
          }

          return (
            <span
              key={item.label}
              className="flex cursor-default items-center justify-between px-3 py-2.5 text-[12px] text-ink-3"
              title="Em breve"
            >
              {content}
            </span>
          );
        })}
      </nav>

      <div className="mx-4 mt-2 border border-line px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium">{stallName}</p>
          <span className="relative h-3.5 w-6 rounded-full bg-ink">
            <span className="absolute top-0.5 right-0.5 size-2.5 rounded-full bg-paper" />
          </span>
        </div>
        <p className="mt-1 text-[9px] text-ink-3">
          Aberta · {category ?? "sem categoria"}
        </p>
      </div>

      <div className="mt-auto border-t border-line px-4 py-4">
        <p className="truncate text-[10px] text-ink-3">{email}</p>
        <form action={logout} className="mt-3">
          <button
            type="submit"
            className="flex w-full items-center gap-2 px-1 py-1.5 text-[11px] text-ink-2 hover:text-ink"
          >
            <Icon name="exit" />
            Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
