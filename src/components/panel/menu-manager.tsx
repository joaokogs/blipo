"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  removeMenuItem,
  saveMenuItemAction,
  toggleMenuAvailability,
} from "@/app/actions/menu";
import type { MenuActionState } from "@/lib/action-types";
import type { MenuItemView } from "@/lib/menu";
import { formatBRL } from "@/lib/order-utils";

const iconButton =
  "grid size-11 shrink-0 place-items-center text-ink hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50";
const productColumns =
  "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,9rem)_8rem_9rem] lg:items-center lg:gap-x-6";

function SwitchTrack({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-6 w-11 items-center rounded-full ring-1 ring-inset ring-ink transition-colors ${
        checked ? "bg-ink" : "bg-paper"
      }`}
    >
      <span
        className={`absolute size-4 rounded-full transition-transform ${
          checked ? "translate-x-6 bg-paper" : "translate-x-1 bg-ink"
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
        className={`${iconButton} w-12 disabled:cursor-wait`}
      >
        <SwitchTrack checked={item.available} />
      </button>
      {state.error ? (
        <p role="alert" className="w-24 max-w-full text-right text-xs wrap-break-word text-ink-2">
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState({
    name: item?.name ?? "",
    description: item?.description ?? "",
    category: item?.category ?? "Destaques",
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
        return { error: "Não foi possível excluir o produto. Tente novamente." };
      }
      onComplete("Produto excluído.");
      return {};
    },
    {},
  );
  const pending = saving || deleting;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    nameRef.current?.focus();
  }, []);

  function update<K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="menu-editor-title"
      onClose={onClose}
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto bg-paper p-5 text-ink shadow-xl backdrop:bg-ink/45 sm:p-7"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="menu-editor-title" className="font-display text-2xl font-semibold tracking-tight">
          {item ? "Editar produto" : "Novo produto"}
        </h2>
        <button
          type="button"
          aria-label="Fechar"
          disabled={pending}
          onClick={() => dialogRef.current?.close()}
          className={iconButton}
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <form action={saveAction} className="mt-4">
        <fieldset disabled={pending || confirmDelete} className="grid min-w-0 gap-4">
          <input type="hidden" name="id" value={item?.id ?? ""} />
          <label className="grid gap-1.5 text-sm font-medium">
            Nome
            <input ref={nameRef} name="name" className="field" value={draft.name} onChange={(event) => update("name", event.target.value)} required />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Descrição
            <textarea name="description" rows={3} className="field resize-y" value={draft.description} onChange={(event) => update("description", event.target.value)} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1.5 text-sm font-medium">
              Preço
              <input name="price" inputMode="decimal" className="field" value={draft.price} onChange={(event) => update("price", event.target.value)} placeholder="32,00" required />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-medium">
              Categoria
              <input name="category" list="menu-categories" className="field" value={draft.category} onChange={(event) => update("category", event.target.value)} />
            </label>
            <datalist id="menu-categories">
              {categories.map((category) => <option key={category} value={category} />)}
            </datalist>
          </div>
          {!item ? (
            <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
              Ativar ao adicionar
              <input type="hidden" name="availabilityProvided" value="1" />
              <input type="checkbox" role="switch" aria-checked={draft.available} name="available" checked={draft.available} onChange={(event) => update("available", event.target.checked)} className="peer sr-only" />
              <span className="rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                <SwitchTrack checked={draft.available} />
              </span>
            </label>
          ) : null}
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="featured" checked={draft.featured} onChange={(event) => update("featured", event.target.checked)} className="size-4 accent-ink" />
            Destacar no cardápio
          </label>
        </fieldset>

        {saveState.error && !confirmDelete ? <p role="alert" className="mt-4 text-sm">{saveState.error}</p> : null}

        {!confirmDelete ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            {item ? (
              <button type="button" disabled={pending} onClick={() => setConfirmDelete(true)} className="min-h-11 text-sm text-ink-2 underline-offset-4 hover:text-ink hover:underline disabled:opacity-50">
                Excluir produto
              </button>
            ) : null}
            <button type="submit" disabled={pending} className="btn-primary ml-auto">
              {saving ? "Salvando…" : item ? "Salvar alterações" : "Adicionar produto"}
            </button>
          </div>
        ) : null}
      </form>

      {item && confirmDelete ? (
        <form action={deleteAction} className="mt-5 bg-surface-2 p-4">
          <input type="hidden" name="id" value={item.id} />
          <p className="text-sm">Excluir <strong>{item.name}</strong> do cardápio?</p>
          {deleteState.error ? <p role="alert" className="mt-2 text-sm">{deleteState.error}</p> : null}
          <div className="mt-3 flex flex-wrap justify-end gap-3">
            <button type="button" disabled={pending} onClick={() => setConfirmDelete(false)} className="min-h-11 px-2 text-sm">Cancelar</button>
            <button type="submit" disabled={pending} className="btn-primary">{deleting ? "Excluindo…" : "Confirmar exclusão"}</button>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}

export function MenuManager({ items }: { items: MenuItemView[] }) {
  const [editor, setEditor] = useState<{ item: MenuItemView | null } | null>(null);
  const [message, setMessage] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const categories = [...new Set(items.map((item) => item.category))];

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

  return (
    <section className="mt-8 max-w-6xl bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-2 px-4 py-4 sm:px-5">
        <h2 className="font-display text-xl font-semibold tracking-tight">Produtos</h2>
        <button ref={addRef} type="button" onClick={(event) => openEditor(null, event.currentTarget)} className="btn-primary">
          Adicionar produto
        </button>
      </div>

      {message ? <p role="status" className="px-4 pt-3 text-sm text-ink-2 sm:px-5">{message}</p> : null}

      {items.length === 0 ? (
        <p className="px-4 py-10 text-sm text-ink-2 sm:px-5">Seu cardápio ainda não tem produtos.</p>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={`${productColumns} hidden bg-paper px-5 py-3 font-mono text-[10px] tracking-[0.12em] text-ink-2 uppercase`}
          >
            <span>Produto</span>
            <span>Categoria</span>
            <span>Preço</span>
            <span className="text-right">Disponibilidade</span>
          </div>
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li
                key={item.id}
                className={`${productColumns} grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2 px-4 py-4 transition-colors hover:bg-paper sm:px-5`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h3 className="font-display text-lg leading-tight font-semibold wrap-break-word">
                      {item.name}
                    </h3>
                    {item.featured ? (
                      <span className="bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] tracking-wide text-ink-2 uppercase">
                        Destaque
                      </span>
                    ) : null}
                  </div>
                  {item.description ? (
                    <p className="mt-1 line-clamp-2 max-w-xl text-sm leading-snug text-ink-2">
                      {item.description}
                    </p>
                  ) : null}
                </div>

                <div className="col-start-1 row-start-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 lg:contents">
                  <p className="min-w-0 text-xs wrap-break-word text-ink-2 sm:text-sm">
                    {item.category}
                  </p>
                  <p className="font-display text-base font-semibold whitespace-nowrap tabular-nums lg:text-lg">
                    {formatBRL(item.priceCents)}
                  </p>
                </div>

                <div className="col-start-2 row-span-2 row-start-1 flex items-start justify-end gap-1 lg:col-start-4 lg:row-span-1">
                  <AvailabilitySwitch item={item} />
                  <button
                    type="button"
                    aria-label={`Editar ${item.name}`}
                    title={`Editar ${item.name}`}
                    onClick={(event) => openEditor(item, event.currentTarget)}
                    className={iconButton}
                  >
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" />
                    </svg>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {editor ? (
        <MenuEditor
          item={editor.item}
          categories={categories}
          onClose={closeEditor}
          onComplete={(result) => {
            setMessage(result);
            closeEditor();
          }}
        />
      ) : null}
    </section>
  );
}
