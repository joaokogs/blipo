"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import {
  removeMenuItem,
  saveMenuItemAction,
  toggleMenuAvailability,
} from "@/app/actions/menu";
import type { MenuActionState } from "@/lib/action-types";
import type { MenuItemView } from "@/lib/menu";
import { formatBRL } from "@/lib/order-utils";

const rowColumns = "lg:grid-cols-[minmax(0,1fr)_8rem_6rem_5.5rem_2.25rem]";
const actionButton =
  "inline-flex h-9 items-center justify-center gap-1.5 px-3.5 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-50";
const chipBase =
  "inline-flex h-8 items-center px-3 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const chipActive = `${chipBase} bg-ink text-paper`;
const chipIdle = `${chipBase} text-ink-2 hover:bg-surface-2 hover:text-ink`;

type Filter =
  | { kind: "all" }
  | { kind: "category"; category: string }
  | { kind: "soldout" };

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function SwitchTrack({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
        checked ? "bg-ink" : "bg-surface-2 ring-1 ring-line ring-inset"
      }`}
    >
      <span
        className={`size-4 rounded-full bg-paper shadow-sm transition-transform ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </span>
  );
}

function AvailabilitySwitch({ item }: { item: MenuItemView }) {
  const [state, formAction, pending] = useActionState(toggleMenuAvailability, {});

  return (
    <form action={formAction} className="flex min-w-0 flex-col items-end">
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="available" value={String(!item.available)} />
      <button
        type="submit"
        role="switch"
        aria-checked={item.available}
        aria-label={`Disponibilidade de ${item.name}`}
        aria-busy={pending}
        disabled={pending}
        className="grid h-8 w-10 shrink-0 place-items-center transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-60"
      >
        <SwitchTrack checked={item.available} />
      </button>
      {state.error ? (
        <p
          role="alert"
          className="mt-1 max-w-[88px] text-right text-[10px] leading-3 wrap-break-word text-ink-2"
        >
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

function MenuEditor({
  item,
  categories,
  onClose,
  onComplete,
}: {
  item: MenuItemView | null;
  categories: string[];
  onClose: () => void;
  onComplete: (message: string) => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState({
    name: item?.name ?? "",
    description: item?.description ?? "",
    category: item?.category ?? "",
    price: item ? (item.priceCents / 100).toFixed(2).replace(".", ",") : "",
    available: true,
    featured: item?.featured ?? false,
  });
  const [saveState, saveAction, saving] = useActionState(
    async (previous: MenuActionState, data: FormData) => {
      const result = await saveMenuItemAction(previous, data);
      if (result.success) onComplete(result.success);
      return result;
    },
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    async (_previous: MenuActionState, data: FormData) => {
      try {
        await removeMenuItem(data);
      } catch {
        return { error: "Não foi possível excluir o item. Tente novamente." };
      }
      onComplete("Item excluído.");
      return {};
    },
    {},
  );
  const pending = saving || deleting;
  const title = item ? draft.name.trim() || item.name : "Novo item";

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  function update<K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <dialog
      open
      aria-labelledby="menu-editor-title"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !pending) {
          event.preventDefault();
          onClose();
        }
      }}
      className="static m-0 w-full min-w-0 max-w-none border-t border-line bg-surface p-0 text-ink xl:h-auto xl:min-h-dvh xl:border-t-0 xl:border-l"
    >
      <div className="flex min-h-full flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-5">
          <div className="min-w-0">
            <p className="mono-label">{item ? "Editando item" : "Novo item"}</p>
            <h2
              id="menu-editor-title"
              className="mt-1.5 truncate font-display text-xl font-semibold tracking-tight"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            disabled={pending}
            onClick={onClose}
            className="grid size-8 shrink-0 place-items-center text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        {confirmDelete && item ? (
          <div className="flex flex-1 flex-col px-5 py-5">
            <p className="text-[13px]">
              Excluir <strong className="font-semibold">{item.name}</strong> do
              cardápio?
            </p>
            <p className="mt-1 text-[11px] leading-5 text-ink-3">
              O item deixa de aparecer na loja pública e não pode ser
              recuperado.
            </p>

            {deleteState.error ? (
              <p role="alert" className="mt-4 border border-line bg-surface-2 px-3 py-2 text-[11px]">
                {deleteState.error}
              </p>
            ) : null}

            <div className="mt-auto grid gap-2 pt-6">
              <form action={deleteAction}>
                <input type="hidden" name="id" value={item.id} />
                <button type="submit" disabled={pending} className="btn-primary w-full">
                  {deleting ? "Excluindo…" : "Confirmar exclusão"}
                </button>
              </form>
              <button
                type="button"
                disabled={pending}
                onClick={() => setConfirmDelete(false)}
                className="h-10 text-[12px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <form action={saveAction} className="flex flex-1 flex-col px-5 py-5">
            <fieldset disabled={pending} className="grid min-w-0 gap-4">
              <input type="hidden" name="id" value={item?.id ?? ""} />

              <label className="grid gap-1.5">
                <span className="mono-label">Nome</span>
                <input
                  ref={nameRef}
                  name="name"
                  className="field"
                  value={draft.name}
                  onChange={(event) => update("name", event.target.value)}
                  required
                />
              </label>

              <label className="grid gap-1.5">
                <span className="mono-label">Preço</span>
                <input
                  name="price"
                  inputMode="decimal"
                  className="field"
                  value={draft.price}
                  onChange={(event) => update("price", event.target.value)}
                  placeholder="32,00"
                  required
                />
              </label>

              <label className="grid gap-1.5">
                <span className="mono-label">Descrição</span>
                <textarea
                  name="description"
                  rows={3}
                  className="field resize-y"
                  value={draft.description}
                  onChange={(event) => update("description", event.target.value)}
                />
              </label>

              <label className="grid gap-1.5">
                <span className="mono-label">Categoria</span>
                <input
                  name="category"
                  list="menu-categories"
                  className="field"
                  value={draft.category}
                  onChange={(event) => update("category", event.target.value)}
                  placeholder="Destaques"
                />
                <datalist id="menu-categories">
                  {categories.map((category) => (
                    <option key={category} value={category} />
                  ))}
                </datalist>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-[11px] text-ink-2">
                <input
                  type="checkbox"
                  name="featured"
                  checked={draft.featured}
                  onChange={(event) => update("featured", event.target.checked)}
                  className="size-3.5 accent-ink"
                />
                Destacar no cardápio
              </label>

              {!item ? (
                <label className="flex cursor-pointer items-center justify-between gap-3 py-2">
                  <span className="grid gap-0.5">
                    <span className="text-[12px] font-medium">
                      Disponível hoje
                    </span>
                    <span className="text-[10px] text-ink-3">
                      Aparece no cardápio do festival
                    </span>
                  </span>
                  <input type="hidden" name="availabilityProvided" value="1" />
                  <input
                    type="checkbox"
                    role="switch"
                    aria-checked={draft.available}
                    name="available"
                    checked={draft.available}
                    onChange={(event) => update("available", event.target.checked)}
                    className="peer sr-only"
                  />
                  <span className="rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                    <SwitchTrack checked={draft.available} />
                  </span>
                </label>
              ) : null}
            </fieldset>

            {saveState.error ? (
              <p role="alert" className="mt-4 border border-line bg-surface-2 px-3 py-2 text-[11px]">
                {saveState.error}
              </p>
            ) : null}

            <div className="mt-auto grid gap-2 pt-6">
              <button type="submit" disabled={pending} className="btn-primary w-full">
                {saving
                  ? "Salvando…"
                  : item
                    ? "Salvar alterações"
                    : "Adicionar item"}
              </button>

              {item ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirmDelete(true)}
                   className="inline-flex h-10 items-center justify-center gap-2 text-[12px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
                >
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                  Remover do cardápio
                </button>
              ) : null}
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}

export function MenuManager({
  items,
  stallName,
  publicHref,
}: {
  items: MenuItemView[];
  stallName: string;
  publicHref: string;
}) {
  const [editor, setEditor] = useState<{ item: MenuItemView | null } | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>({ kind: "all" });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);

  const categories = [...new Set(items.map((item) => item.category))];
  const availableCount = items.filter((item) => item.available).length;
  const soldOutCount = items.length - availableCount;
  const normalizedQuery = normalize(query.trim());
  const filterActive = filter.kind !== "all" || normalizedQuery.length > 0;

  const visibleItems = items.filter((item) => {
    if (filter.kind === "category" && item.category !== filter.category) {
      return false;
    }

    if (filter.kind === "soldout" && item.available) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    return (
      normalize(item.name).includes(normalizedQuery) ||
      normalize(item.description ?? "").includes(normalizedQuery)
    );
  });

  const itemsLabel = filterActive
    ? `${visibleItems.length} de ${plural(items.length, "item", "itens")}`
    : plural(items.length, "item", "itens");

  function openEditor(item: MenuItemView | null, trigger: HTMLButtonElement) {
    triggerRef.current = trigger;
    setMessage("");
    setEditor({ item });
  }

  function closeEditor() {
    setEditor(null);
    requestAnimationFrame(() => {
      const trigger = triggerRef.current;
      (trigger?.isConnected ? trigger : addRef.current)?.focus();
    });
  }

  function clearFilters() {
    setQuery("");
    setFilter({ kind: "all" });
  }

  return (
    <div className={editor ? "grid min-w-0 gap-6 xl:-my-7 xl:-mr-8 xl:grid-cols-[minmax(0,1fr)_minmax(300px,330px)]" : ""}>
      <div className={`min-w-0 max-w-4xl${editor ? " xl:py-7" : ""}`}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="mono-label">{stallName}</p>
          <h1 className="mt-2 font-display text-[30px] leading-none font-semibold tracking-tight sm:text-[32px]">
            Cardápio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={publicHref}
            target="_blank"
            rel="noreferrer"
            className={`${actionButton} border border-line bg-paper text-ink hover:border-ink`}
          >
            Ver como o cliente vê
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 11 11 5M6 5h5v5" />
            </svg>
          </Link>
          <button
            ref={addRef}
            type="button"
            onClick={(event) => openEditor(null, event.currentTarget)}
            className={`${actionButton} bg-ink text-paper hover:opacity-85`}
          >
            <span aria-hidden="true">+</span> Novo item
          </button>
        </div>
      </header>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative block w-full md:w-[240px] md:shrink-0">
          <span className="sr-only">Buscar item</span>
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3"
          >
            <circle cx="11" cy="11" r="6" />
            <path d="m16 16 4 4" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar item"
            className="h-9 w-full border border-transparent bg-surface-2 pr-3 pl-9 text-[12px] text-ink outline-none placeholder:text-ink-3 focus:border-ink focus:bg-paper"
          />
        </label>

        <div
          role="group"
          aria-label="Filtrar cardápio"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            aria-pressed={filter.kind === "all"}
            onClick={() => setFilter({ kind: "all" })}
            className={filter.kind === "all" ? chipActive : chipIdle}
          >
            Todos
          </button>

          {categories.map((category) => {
            const active =
              filter.kind === "category" && filter.category === category;

            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter({ kind: "category", category })}
                className={active ? chipActive : chipIdle}
              >
                {category}
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={filter.kind === "soldout"}
            onClick={() => setFilter({ kind: "soldout" })}
            className={filter.kind === "soldout" ? chipActive : chipIdle}
          >
            Esgotados
          </button>
        </div>
      </div>

      {message ? (
        <p role="status" className="mt-4 text-[11px] text-ink-2">
          {message}
        </p>
      ) : null}

      <section aria-labelledby="menu-items-title" className="mt-5">
        <h2 id="menu-items-title" className="sr-only">
          Itens do cardápio
        </h2>

        <div className="border-y border-line bg-paper">
          {items.length > 0 ? (
            <div
              aria-hidden="true"
              className={`hidden gap-x-4 border-b border-line px-4 py-2.5 font-mono text-[9px] tracking-[0.12em] text-ink-3 uppercase sm:px-5 lg:grid ${rowColumns}`}
            >
              <span>Item</span>
              <span>Categoria</span>
              <span>Preço</span>
              <span>Disponível</span>
              <span />
            </div>
          ) : null}

          {visibleItems.length > 0 ? (
            <ul className="divide-y divide-line">
              {visibleItems.map((item) => (
                <li
                  key={item.id}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 px-4 py-3.5 transition-colors hover:bg-surface sm:px-5 lg:items-center lg:gap-x-4 lg:gap-y-0 ${rowColumns} ${editor?.item?.id === item.id ? "bg-surface" : ""}`}
                >
                  <div className="col-start-1 row-start-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h3
                        className={`text-[13px] leading-snug font-semibold wrap-break-word ${
                          item.available ? "text-ink" : "text-ink-2"
                        }`}
                      >
                        {item.name}
                      </h3>
                      {item.featured ? (
                        <span className="font-mono text-[9px] tracking-[0.08em] text-ink-2 uppercase">
                          Destaque
                        </span>
                      ) : null}
                    </div>
                    {item.description ? (
                      <p
                        className={`mt-0.5 line-clamp-2 max-w-xl text-[11px] leading-4 wrap-break-word ${
                          item.available ? "text-ink-2" : "text-ink-3"
                        }`}
                      >
                        {item.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="col-start-1 row-start-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 lg:contents">
                    <p className="min-w-0 text-[11px] wrap-break-word text-ink-2 lg:col-start-2 lg:row-start-1">
                      {item.category}
                    </p>
                    <p
                      className={`text-[12px] font-semibold whitespace-nowrap tabular-nums lg:col-start-3 lg:row-start-1 ${
                        item.available ? "text-ink" : "text-ink-2"
                      }`}
                    >
                      {formatBRL(item.priceCents)}
                    </p>
                  </div>

                  <div className="col-start-2 row-start-1 flex justify-end lg:col-start-4 lg:row-start-1">
                    <AvailabilitySwitch item={item} />
                  </div>

                  <button
                    type="button"
                    aria-label={`Editar ${item.name}`}
                    title={`Editar ${item.name}`}
                    onClick={(event) => openEditor(item, event.currentTarget)}
                    className="col-start-2 row-start-2 grid size-8 justify-self-end text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:col-start-5 lg:row-start-1 lg:size-9"
                  >
                    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="place-self-center">
                      <path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 py-10 text-center">
              <p className="text-[12px] text-ink-2">
                {items.length === 0
                  ? "Seu cardápio ainda não tem itens."
                  : "Nenhum item encontrado para esta busca."}
              </p>
              {items.length > 0 ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 px-3 py-1.5 text-[11px] text-ink-2 underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  Limpar filtros
                </button>
              ) : null}
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-1 text-[10px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {itemsLabel} · {plural(availableCount, "disponível", "disponíveis")}{" "}
            · {plural(soldOutCount, "esgotado", "esgotados")}
          </p>
          <p>Alterações são publicadas na hora no festival.</p>
        </div>
      </section>
      </div>

      {editor ? (
        <MenuEditor
          key={editor.item?.id ?? "new"}
          item={editor.item}
          categories={categories}
          onClose={closeEditor}
          onComplete={(result) => {
            setMessage(result);
            closeEditor();
          }}
        />
      ) : null}
    </div>
  );
}
