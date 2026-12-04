import Link from "next/link";

import { logout } from "@/app/actions/auth";

import { PanelSidebar, type PanelSection } from "./sidebar";

const mobileNav = [
  { label: "Painel", href: "/painel", key: "painel" as const },
  { label: "Pedidos", href: "/painel/pedidos", key: "pedidos" as const },
  { label: "Cardápio", href: "/painel/cardapio", key: "cardapio" as const },
];

export function PanelShell({
  stallName,
  category,
  email,
  active,
  pendingOrders,
  children,
}: {
  stallName: string;
  category: string | null;
  email: string;
  active: PanelSection;
  pendingOrders: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 bg-paper">
      <PanelSidebar
        stallName={stallName}
        category={category}
        email={email}
        active={active}
        pendingOrders={pendingOrders}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-line lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center bg-ink font-mono text-[10px] text-paper">
                B
              </span>
              <span className="text-[12px] font-medium">{stallName}</span>
            </div>
            <form action={logout}>
              <button type="submit" className="text-[11px] text-ink-2">
                Sair
              </button>
            </form>
          </div>

          <nav className="flex gap-4 overflow-x-auto px-4 pb-3">
            {mobileNav.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className={
                  item.key === active
                    ? "text-[11px] font-medium whitespace-nowrap"
                    : "text-[11px] whitespace-nowrap text-ink-3"
                }
              >
                {item.label}
                {item.key === "pedidos" && pendingOrders > 0
                  ? ` · ${pendingOrders}`
                  : ""}
              </Link>
            ))}
          </nav>
        </header>

        <main className="w-full flex-1 px-4 py-6 lg:px-8 lg:py-7">{children}</main>
      </div>
    </div>
  );
}
