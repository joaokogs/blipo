import Link from "next/link";

import { logout } from "@/app/actions/auth";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const navItems = [
  { label: "Visão geral", href: null },
  { label: "Barracas", href: null },
  { label: "Acessos", href: "/admin/acessos" },
  { label: "Pedidos", href: null },
  { label: "Financeiro", href: null },
  { label: "Configurações", href: null },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="hidden w-[260px] shrink-0 flex-col justify-between border-r border-line px-6 py-7 lg:flex">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
            <span className="mono-label">Organização</span>
          </div>

          <nav className="mt-10 flex flex-col">
            {navItems.map((item) =>
              item.href ? (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center justify-between border-l-2 border-ink bg-surface px-3 py-2.5 text-[12.5px] font-medium"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  key={item.label}
                  className="flex items-center justify-between border-l-2 border-transparent px-3 py-2.5 text-[12.5px] text-ink-3"
                >
                  {item.label}
                  <span className="font-mono text-[8px] tracking-[0.12em] uppercase">
                    em breve
                  </span>
                </span>
              ),
            )}
          </nav>
        </div>

        <div className="border-t border-line pt-5">
          <p className="text-[12px] font-medium">{user.email}</p>
          <p className="mt-0.5 text-[10px] text-ink-3">Admin master</p>
          <form action={logout} className="mt-4">
            <button type="submit" className="btn-ghost w-full">
              Sair
            </button>
          </form>
        </div>
      </aside>

      <header className="flex items-center justify-between border-b border-line px-6 py-4 lg:hidden">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[13px] tracking-[0.2em]">BLIPO</span>
          <span className="mono-label">Organização</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/acessos" className="btn-ghost">
            Acessos
          </Link>
          <form action={logout}>
            <button type="submit" className="btn-ghost">
              Sair
            </button>
          </form>
        </div>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
