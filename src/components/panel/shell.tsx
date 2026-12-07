"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { logout } from "@/app/actions/auth";

import { PanelSidebar, type PanelSection } from "./sidebar";

const mobileNav = [
  { label: "Painel", href: "/painel", key: "painel" as const },
  { label: "Pedidos", href: "/painel/pedidos", key: "pedidos" as const },
  { label: "Cozinha", href: "/painel/cozinha", key: "cozinha" as const },
  { label: "Cardápio", href: "/painel/cardapio", key: "cardapio" as const },
];

const sidebarPreference = "blipo.panel.sidebar-hidden";
const sidebarPreferenceEvent = "blipo:sidebar-preference";
let sidebarHidden = false;

function getSidebarHidden() {
  try {
    return window.localStorage.getItem(sidebarPreference) === "true";
  } catch {
    return sidebarHidden;
  }
}

function subscribeSidebar(listener: () => void) {
  window.addEventListener(sidebarPreferenceEvent, listener);
  window.addEventListener("storage", listener);

  return () => {
    window.removeEventListener(sidebarPreferenceEvent, listener);
    window.removeEventListener("storage", listener);
  };
}

function toggleSidebar() {
  sidebarHidden = !getSidebarHidden();

  try {
    window.localStorage.setItem(sidebarPreference, String(sidebarHidden));
  } catch {
    // The in-memory preference still works when storage is unavailable.
  }

  window.dispatchEvent(new Event(sidebarPreferenceEvent));
}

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
  const hidden = useSyncExternalStore(subscribeSidebar, getSidebarHidden, () => false);

  return (
    <div className="flex min-h-screen flex-1 bg-paper">
      <div id="panel-sidebar" className={hidden ? "hidden" : "hidden lg:flex"}>
        <PanelSidebar
          stallName={stallName}
          category={category}
          email={email}
          active={active}
          pendingOrders={pendingOrders}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="hidden px-8 pt-3 lg:block">
          <button
            type="button"
            aria-label={hidden ? "Mostrar menu lateral" : "Ocultar menu lateral"}
            aria-controls="panel-sidebar"
            aria-expanded={!hidden}
            onClick={toggleSidebar}
            className="grid size-9 place-items-center text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2">
              <rect x="1.5" y="2.5" width="13" height="11" />
              <path d="M6 2.5v11" />
            </svg>
          </button>
        </div>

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
