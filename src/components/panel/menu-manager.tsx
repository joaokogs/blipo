"use client";

import { useActionState, useState } from "react";

import {
  removeMenuItem,
  saveMenuItemAction,
  toggleMenuAvailability,
} from "@/app/actions/menu";
import type { MenuActionState } from "@/lib/action-types";
import type { MenuItemView } from "@/lib/menu";
import { formatBRL } from "@/lib/order-utils";

const initialState: MenuActionState = {};

type Draft = {
  name: string;
  description: string;
  category: string;
  price: string;
  available: boolean;
  featured: boolean;
};

const emptyDraft: Draft = {
  name: "",
  description: "",
  category: "Destaques",
  price: "",
  available: true,
  featured: false,
};

function priceInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function MenuManager({ items }: { items: MenuItemView[] }) {
  const [state, formAction, pending] = useActionState(
    saveMenuItemAction,
    initialState,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);

  const selected = items.find((item) => item.id === selectedId) ?? null;
  const categories = [...new Set(items.map((item) => item.category))];

  function selectItem(item: MenuItemView) {
    setSelectedId(item.id);
    setDraft({
      name: item.name,
      description: item.description ?? "",
      category: item.category,
      price: priceInput(item.priceCents),
      available: item.available,
      featured: item.featured,
    });
  }

  function newItem() {
    setSelectedId(null);
    setDraft(emptyDraft);
  }

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="min-w-0">
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead className="bg-surface-2">
              <tr>
                {["Item", "Categoria", "Preço", "Disponível", "Ações"].map(
                  (label) => (
                    <th
                      key={label}
                      className="mono-label px-4 py-3 font-normal whitespace-nowrap"
                    >
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-[11px] text-ink-3"
                  >
                    Nenhum item no cardápio. Crie o primeiro ao lado.
                  </td>
                </tr>
              ) : null}

              {items.map((item, index) => (
                <tr
                  key={item.id}
                  className={`border-t border-line align-middle hover:bg-surface ${
                    selectedId === item.id ? "bg-surface" : ""
                  }`}
                >
                  <td className="max-w-[320px] px-4 py-3">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[8px] text-ink-3">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <p className="text-[12px] font-medium">
                          {item.name}
                          {item.featured ? (
                            <span className="ml-2 border border-ink px-1 py-0.5 font-mono text-[7px] tracking-[0.08em] uppercase">
                              Destaque
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-ink-3">
                          {item.description ?? "Sem descrição"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[11px] whitespace-nowrap text-ink-2">
                    {item.category}
                  </td>
                  <td className="px-4 py-3 text-[11px] whitespace-nowrap">
                    {formatBRL(item.priceCents)}
                  </td>
                  <td className="px-4 py-3">
                    <form action={toggleMenuAvailability}>
                      <input type="hidden" name="id" value={item.id} />
                      <input
                        type="hidden"
                        name="available"
                        value={item.available ? "false" : "true"}
                      />
                      <button
                        type="submit"
                        className={
                          item.available
                            ? "inline-flex items-center gap-2 text-[10px]"
                            : "inline-flex items-center gap-2 text-[10px] text-ink-3"
                        }
                      >
                        <span
                          className={
                            item.available
                              ? "size-1.5 rounded-full bg-ink"
                              : "size-1.5 rounded-full border border-ink-3"
                          }
                        />
                        {item.available ? "Disponível" : "Esgotado"}
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => selectItem(item)}
                        className="btn-ghost"
                      >
                        Editar
                      </button>
                      <form
                        action={removeMenuItem}
                        onSubmit={(event) => {
                          if (
                            !window.confirm(`Remover "${item.name}" do cardápio?`)
                          ) {
                            event.preventDefault();
                          }
                        }}
                      >
                        <input type="hidden" name="id" value={item.id} />
                        <button
                          type="submit"
                          className="px-2 py-1.5 text-[10px] text-ink-3 hover:text-ink"
                        >
                          Remover
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-[10px] text-ink-3">
          Alterações são publicadas na hora no app do festival.
        </p>
      </section>

      <aside className="flex h-fit flex-col border border-line bg-surface">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-5">
          <div>
            <p className="mono-label">
              {selected ? "Editando item" : "Novo item"}
            </p>
            <h2 className="mt-2 font-display text-xl font-semibold">
              {selected ? selected.name : "Adicionar ao cardápio"}
            </h2>
          </div>
          {selected ? (
            <button type="button" onClick={newItem} className="btn-ghost">
              Novo
            </button>
          ) : null}
        </div>

        <form action={formAction} className="flex flex-col gap-4 px-5 py-5">
          <input type="hidden" name="id" value={selectedId ?? ""} />

          <label className="flex flex-col gap-2">
            <span className="mono-label">Nome</span>
            <input
              className="field"
              name="name"
              value={draft.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="Ex.: Costela Defumada"
              required
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="mono-label">Descrição</span>
            <textarea
              className="field min-h-[76px] resize-y"
              name="description"
              value={draft.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Ingredientes e detalhes do prato"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-2">
              <span className="mono-label">Preço</span>
              <input
                className="field"
                name="price"
                value={draft.price}
                onChange={(event) => update("price", event.target.value)}
                placeholder="32,00"
                inputMode="decimal"
                required
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="mono-label">Categoria</span>
              <input
                className="field"
                name="category"
                value={draft.category}
                onChange={(event) => update("category", event.target.value)}
                list="menu-categories"
                placeholder="Destaques"
              />
              <datalist id="menu-categories">
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="flex items-start gap-3 border border-line bg-paper px-3 py-3">
            <input
              type="checkbox"
              name="available"
              checked={draft.available}
              onChange={(event) => update("available", event.target.checked)}
              className="mt-0.5 size-3.5 accent-ink"
            />
            <span>
              <span className="block text-[12px]">Disponível hoje</span>
              <span className="block text-[10px] text-ink-3">
                Aparece no cardápio do festival
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 border border-line bg-paper px-3 py-3">
            <input
              type="checkbox"
              name="featured"
              checked={draft.featured}
              onChange={(event) => update("featured", event.target.checked)}
              className="mt-0.5 size-3.5 accent-ink"
            />
            <span>
              <span className="block text-[12px]">Destacar no cardápio</span>
              <span className="block text-[10px] text-ink-3">
                Aparece primeiro para o cliente
              </span>
            </span>
          </label>

          {state.error ? (
            <p
              role="alert"
              className="border border-ink bg-paper px-3 py-2 text-[11px] leading-5"
            >
              {state.error}
            </p>
          ) : null}

          {state.success ? (
            <p className="border border-line bg-paper px-3 py-2 text-[11px] leading-5">
              {state.success}
            </p>
          ) : null}

          <button type="submit" className="btn-primary" disabled={pending}>
            {pending
              ? "Salvando…"
              : selected
                ? "Salvar alterações"
                : "Adicionar item"}
          </button>

          <p className="text-[10px] leading-4 text-ink-3">
            O item entra no cardápio da barraca imediatamente. Para pausar um
            prato, use “Disponível hoje”.
          </p>
        </form>
      </aside>
    </div>
  );
}
