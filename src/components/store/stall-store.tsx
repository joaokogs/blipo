"use client";

import { useRouter } from "next/navigation";
import {
  useActionState,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import { submitStoreOrder } from "@/app/actions/checkout";
import type { CheckoutActionState } from "@/lib/action-types";
import { formatBRL } from "@/lib/order-utils";
import {
  MAX_CART_ITEM_QUANTITY,
  MAX_CART_LINES,
  MAX_CART_QUANTITY,
  type StoreMenuItem,
  type StoreStall,
} from "@/lib/storefront-types";

type Cart = Record<string, number>;
type CartLine = { item: StoreMenuItem; quantity: number };
type Step = "bag" | "review";

const EMPTY_CART: Cart = {};
const cartCache = new Map<string, { raw: string; cart: Cart }>();
const cartListeners = new Map<string, Set<() => void>>();

function readStoredCart(storageKey: string): Cart {
  if (typeof window === "undefined") {
    return EMPTY_CART;
  }

  let raw: string | null = null;

  try {
    raw = window.localStorage.getItem(storageKey);
  } catch {
    return cartCache.get(storageKey)?.cart ?? EMPTY_CART;
  }

  const normalized = raw ?? "";
  const cached = cartCache.get(storageKey);

  if (cached && cached.raw === normalized) {
    return cached.cart;
  }

  if (!raw) {
    cartCache.set(storageKey, { raw: "", cart: EMPTY_CART });
    return EMPTY_CART;
  }

  const cart: Cart = {};

  try {
    const parsed: unknown = JSON.parse(raw);

    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      for (const [itemId, value] of Object.entries(parsed)) {
        if (
          typeof value === "number" &&
          Number.isInteger(value) &&
          value > 0 &&
          value <= MAX_CART_ITEM_QUANTITY
        ) {
          cart[itemId] = value;
        }
      }
    }
  } catch {
    // Conteúdo local inválido: começa com a sacola vazia.
  }

  const value = Object.keys(cart).length > 0 ? cart : EMPTY_CART;
  cartCache.set(storageKey, { raw: normalized, cart: value });

  return value;
}

function subscribeStoredCart(storageKey: string, listener: () => void): () => void {
  let listeners = cartListeners.get(storageKey);

  if (!listeners) {
    listeners = new Set();
    cartListeners.set(storageKey, listeners);
  }

  listeners.add(listener);

  function onStorage(event: StorageEvent) {
    if (event.key !== storageKey) {
      return;
    }

    cartCache.delete(storageKey);
    listener();
  }

  window.addEventListener("storage", onStorage);

  return () => {
    listeners?.delete(listener);
    if (listeners?.size === 0) {
      cartListeners.delete(storageKey);
    }
    window.removeEventListener("storage", onStorage);
  };
}

function writeStoredCart(storageKey: string, cart: Cart) {
  const hasItems = Object.keys(cart).length > 0;
  const value = hasItems ? cart : EMPTY_CART;
  const raw = hasItems ? JSON.stringify(cart) : "";

  cartCache.set(storageKey, { raw, cart: value });

  try {
    if (hasItems) {
      window.localStorage.setItem(storageKey, raw);
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // Sem persistência local, a sacola continua funcionando nesta página.
  }

  for (const itemListener of cartListeners.get(storageKey) ?? []) {
    itemListener();
  }
}

function newOrderId(): string {
  const cryptoApi = globalThis.crypto;

  if (typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function QuantityControl({
  quantity,
  onChange,
  disableIncrement = false,
  itemName,
}: {
  quantity: number;
  onChange: (quantity: number) => void;
  disableIncrement?: boolean;
  itemName?: string;
}) {
  const labelSuffix = itemName ? ` de ${itemName}` : "";

  return (
    <div className="inline-flex h-8 items-center border border-line">
      <button
        type="button"
        aria-label={`Diminuir quantidade${labelSuffix}`}
        className="flex h-full w-8 items-center justify-center text-[15px] text-ink-2 hover:bg-surface-2 hover:text-ink"
        onClick={() => onChange(quantity - 1)}
      >
        −
      </button>
      <span className="w-8 text-center font-mono text-[11px]" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        aria-label={`Aumentar quantidade${labelSuffix}`}
        disabled={quantity >= MAX_CART_ITEM_QUANTITY || disableIncrement}
        className="flex h-full w-8 items-center justify-center text-[15px] text-ink-2 hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
        onClick={() => onChange(quantity + 1)}
      >
        +
      </button>
    </div>
  );
}

function CheckoutForm({
  stallId,
  lines,
  totalCents,
  customerName,
  onCustomerNameChange,
  onBack,
  onRefreshCatalog,
  hasUnavailable,
  onRemoveUnavailable,
  onOrderPlaced,
  getOrderId,
}: {
  stallId: string;
  lines: CartLine[];
  totalCents: number;
  customerName: string;
  onCustomerNameChange: (value: string) => void;
  onBack: () => void;
  onRefreshCatalog: () => void;
  hasUnavailable: boolean;
  onRemoveUnavailable: () => void;
  onOrderPlaced: (orderId: string, confirmedLines: CartLine[]) => void;
  getOrderId: (intent: string) => string;
}) {
  const [state, formAction, pending] = useActionState<CheckoutActionState, FormData>(
    async (previousState, formData) => {
      const intent = JSON.stringify([formData.get("customerName"), formData.get("items")]);
      formData.set("orderId", getOrderId(intent));
      const result = await submitStoreOrder(previousState, formData);
      if (result.orderId) {
        onOrderPlaced(result.orderId, lines);
      }
      return result;
    },
    {},
  );
  const totalQuantity = lines.reduce((total, line) => total + line.quantity, 0);
  const needsCatalogRefresh = Boolean(
    state.priceChanges?.length || state.unavailableItems,
  );
  const payload = JSON.stringify(
    lines.map((line) => ({
      id: line.item.id,
      quantity: line.quantity,
      unitPriceCents: line.item.priceCents,
    })),
  );

  return (
    <form action={formAction} className="p-5">
      <input type="hidden" name="stallId" value={stallId} />
      <input type="hidden" name="items" value={payload} />

      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[19px] font-semibold">Confirmar pedido</h2>
        <span className="mono-label">
          {totalQuantity} {totalQuantity === 1 ? "item" : "itens"}
        </span>
      </div>

      <label htmlFor="customer-name" className="mono-label mt-5 block">
        Seu nome (opcional)
      </label>
      <input
        id="customer-name"
        name="customerName"
        value={customerName}
        onChange={(event) => onCustomerNameChange(event.target.value)}
        maxLength={60}
        autoComplete="name"
        placeholder="Como a barraca pode chamar você"
        className="field mt-2"
      />
      <p className="mt-1.5 text-[10px] leading-4 text-ink-3">
        Ajuda a barraca a chamar você na retirada.
      </p>

      <div className="mt-5 border-t border-line pt-4">
        <p className="mono-label">Resumo</p>
        <ul className="mt-3 flex flex-col gap-2">
          {lines.map((line) => (
            <li
              key={line.item.id}
              className="flex items-baseline justify-between gap-3 text-[11px]"
            >
              <span className="min-w-0 truncate">
                {line.item.name} × {line.quantity}
              </span>
              <span className="font-mono text-[10px] whitespace-nowrap text-ink-2">
                {formatBRL(line.quantity * line.item.priceCents)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
        <span className="mono-label">Total</span>
        <span className="font-display text-[24px] font-semibold">
          {formatBRL(totalCents)}
        </span>
      </div>

      <div className="mt-3 border border-line bg-surface-2 p-3">
        <p className="mono-label">Pagamento</p>
        <p className="mt-1 text-[11px] font-medium">No balcão, na retirada</p>
        <p className="mt-1 text-[10px] leading-4 text-ink-2">
          O app não cobra agora. Pague diretamente na barraca ao retirar.
        </p>
      </div>

      {state.error ? (
        <div
          role="alert"
          className="mt-4 border border-ink bg-paper px-3 py-3 text-[11px] leading-5"
        >
          <p>{state.error}</p>

          {state.unavailableItems?.length ? (
            <ul className="mt-2 list-disc pl-4 text-[10px] leading-5 text-ink-2">
              {state.unavailableItems.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          ) : null}

          {state.priceChanges?.length ? (
            <ul className="mt-2 list-disc pl-4 text-[10px] leading-5 text-ink-2">
              {state.priceChanges.map((change) => (
                <li key={change.id}>
                  {change.name}: agora {formatBRL(change.unitPriceCents)}
                </li>
              ))}
            </ul>
          ) : null}

          {needsCatalogRefresh ? (
            <button
              type="button"
              onClick={onRefreshCatalog}
              className="btn-ghost mt-3 w-full"
            >
              Atualizar cardápio
            </button>
          ) : null}
        </div>
      ) : null}

      {hasUnavailable ? (
        <div className="mt-4 border border-line bg-surface-2 px-3 py-3 text-[10px] leading-4">
          <p>Um item da sacola ficou esgotado.</p>
          <button
            type="button"
            onClick={onRemoveUnavailable}
            className="btn-ghost mt-2 w-full"
          >
            Remover itens esgotados
          </button>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending || Boolean(state.orderId) || hasUnavailable || lines.length === 0}
        className="btn-primary mt-4 w-full"
      >
        {pending ? "Enviando pedido..." : "Confirmar pedido"}
      </button>
      <button
        type="button"
        onClick={onBack}
        disabled={pending}
        className="btn-ghost mt-2 w-full"
      >
        Voltar e editar
      </button>

      <p className="mt-3 text-[10px] leading-4 text-ink-3">
        Ao confirmar, o pedido entra na fila da barraca. O pagamento acontece na
        retirada.
      </p>
    </form>
  );
}

export function StallStore({ stall }: { stall: StoreStall }) {
  const router = useRouter();
  const storageKey = `blipo.cart.${stall.id}`;
  const cart = useSyncExternalStore(
    (listener) => subscribeStoredCart(storageKey, listener),
    () => readStoredCart(storageKey),
    () => EMPTY_CART,
  );
  const [step, setStep] = useState<Step>("bag");
  const [customerName, setCustomerName] = useState("");
  const [checkoutKey, setCheckoutKey] = useState(0);
  const [, startRefresh] = useTransition();
  const checkoutAttempt = useRef<{ intent: string; orderId: string } | null>(null);

  const categories = useMemo(
    () => [...new Set(stall.items.map((item) => item.category))],
    [stall.items],
  );

  const lines = useMemo(
    () =>
      stall.items
        .map((item) => ({ item, quantity: cart[item.id] ?? 0 }))
        .filter((line) => line.quantity > 0),
    [cart, stall.items],
  );

  const totalCents = lines.reduce(
    (total, line) => total + line.quantity * line.item.priceCents,
    0,
  );
  const totalQuantity = lines.reduce((total, line) => total + line.quantity, 0);
  const hasRemovedItems = Object.keys(cart).length > lines.length;
  const hasUnavailable = lines.some((line) => !line.item.available);
  const atCartLimit = totalQuantity >= MAX_CART_QUANTITY;

  function setQuantity(itemId: string, quantity: number) {
    const stored = readStoredCart(storageKey);
    const current = Object.fromEntries(
      stall.items.filter((item) => stored[item.id]).map((item) => [item.id, stored[item.id]]),
    );
    const previous = current[itemId] ?? 0;
    const next = Math.max(0, Math.min(MAX_CART_ITEM_QUANTITY, quantity));

    if (next === previous) {
      return;
    }

    if (next > previous) {
      const total = Object.values(current).reduce((sum, value) => sum + value, 0);

      if (
        total + (next - previous) > MAX_CART_QUANTITY ||
        (previous === 0 && Object.keys(current).length >= MAX_CART_LINES)
      ) {
        return;
      }
    }

    const updated = { ...current };

    if (next === 0) {
      delete updated[itemId];
    } else {
      updated[itemId] = next;
    }

    writeStoredCart(storageKey, updated);
  }

  function startReview() {
    if (lines.length === 0 || hasUnavailable) {
      return;
    }

    setCheckoutKey((current) => current + 1);
    setStep("review");
  }

  function refreshCatalog() {
    startRefresh(() => {
      router.refresh();
      setCheckoutKey((current) => current + 1);
      setStep("bag");
    });
  }

  function removeUnavailable() {
    const current = readStoredCart(storageKey);
    const updated = { ...current };

    for (const line of lines) {
      if (!line.item.available) {
        delete updated[line.item.id];
      }
    }

    writeStoredCart(storageKey, updated);
    setStep("bag");
  }

  function finishOrder(confirmedOrderId: string, confirmedLines: CartLine[]) {
    const updated = { ...readStoredCart(storageKey) };

    for (const { item, quantity } of confirmedLines) {
      const remaining = (updated[item.id] ?? 0) - quantity;
      if (remaining > 0) {
        updated[item.id] = remaining;
      } else {
        delete updated[item.id];
      }
    }

    writeStoredCart(storageKey, updated);
    checkoutAttempt.current = null;
    router.replace(`/comprar/pedido/${confirmedOrderId}`);
  }

  function getOrderId(intent: string) {
    if (checkoutAttempt.current?.intent !== intent) {
      checkoutAttempt.current = { intent, orderId: newOrderId() };
    }
    return checkoutAttempt.current.orderId;
  }

  return (
    <>
      <div className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          {categories.length === 0 ? (
            <div className="border border-line bg-surface-2 px-6 py-12 text-center">
              <p className="font-display text-[22px] font-semibold">
                Cardápio em preparação
              </p>
              <p className="mt-2 text-[12px] text-ink-2">
                Esta barraca ainda não publicou itens disponíveis.
              </p>
            </div>
          ) : (
            <>
              <nav
                aria-label="Categorias do cardápio"
                className="sticky top-0 z-10 -mx-4 flex gap-1 overflow-x-auto border-y border-line bg-paper px-4 py-2 sm:mx-0 sm:px-0"
              >
                {categories.map((category, index) => (
                  <a
                    key={category}
                    href={`#categoria-${index}`}
                    className="whitespace-nowrap border border-line px-3 py-1.5 text-[11px] text-ink-2 hover:border-ink hover:text-ink"
                  >
                    {category}
                  </a>
                ))}
              </nav>

              <div className="mt-7 flex flex-col gap-10">
                {categories.map((category, index) => {
                  const categoryItems = stall.items.filter(
                    (item) => item.category === category,
                  );

                  return (
                    <section
                      key={category}
                      id={`categoria-${index}`}
                      className="scroll-mt-16"
                    >
                      <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
                        <h2 className="font-display text-[24px] font-semibold tracking-tight">
                          {category}
                        </h2>
                        <span className="mono-label">
                          {categoryItems.length}{" "}
                          {categoryItems.length === 1 ? "item" : "itens"}
                        </span>
                      </div>

                      <ul>
                        {categoryItems.map((item) => {
                          const quantity = cart[item.id] ?? 0;

                          return (
                            <li
                              key={item.id}
                              className="border-b border-line py-5 last:border-b-0"
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-[15px] font-medium">
                                      {item.name}
                                    </h3>
                                    {item.featured ? (
                                      <span className="border border-line px-1.5 py-0.5 font-mono text-[8px] tracking-[0.1em] text-ink-2 uppercase">
                                        Destaque
                                      </span>
                                    ) : null}
                                    {!item.available ? (
                                      <span className="border border-line px-1.5 py-0.5 font-mono text-[8px] tracking-[0.1em] text-ink-3 uppercase">
                                        Esgotado
                                      </span>
                                    ) : null}
                                  </div>

                                  {item.description ? (
                                    <p className="mt-1.5 max-w-xl text-[11px] leading-5 text-ink-2">
                                      {item.description}
                                    </p>
                                  ) : null}

                                  <p className="mt-2 font-mono text-[12px]">
                                    {formatBRL(item.priceCents)}
                                  </p>
                                </div>

                                <div className="shrink-0">
                                  {!item.available ? (
                                    <span className="text-[11px] text-ink-3">—</span>
                                  ) : quantity === 0 ? (
                                    <button
                                      type="button"
                                      aria-label={`Adicionar ${item.name} à sacola`}
                                      onClick={() => setQuantity(item.id, 1)}
                                      disabled={atCartLimit || lines.length >= MAX_CART_LINES}
                                      className="btn-ghost whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-35"
                                    >
                                      + Adicionar
                                    </button>
                                  ) : (
                                    <QuantityControl
                                      quantity={quantity}
                                      itemName={item.name}
                                      onChange={(next) => setQuantity(item.id, next)}
                                      disableIncrement={atCartLimit}
                                    />
                                  )}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <aside
          id="sacola"
          className="scroll-mt-6 lg:sticky lg:top-6 lg:self-start"
        >
          <div className="border border-line bg-paper">
            <div className="grid grid-cols-2 border-b border-line">
              <div
                className={
                  step === "bag"
                    ? "bg-ink px-4 py-2.5 font-mono text-[9px] tracking-[0.1em] text-paper uppercase"
                    : "px-4 py-2.5 font-mono text-[9px] tracking-[0.1em] text-ink-3 uppercase"
                }
              >
                01 · Sacola
              </div>
              <div
                className={
                  step === "review"
                    ? "bg-ink px-4 py-2.5 font-mono text-[9px] tracking-[0.1em] text-paper uppercase"
                    : "px-4 py-2.5 font-mono text-[9px] tracking-[0.1em] text-ink-3 uppercase"
                }
              >
                02 · Confirmação
              </div>
            </div>

            {step === "review" ? (
              <CheckoutForm
                key={checkoutKey}
                stallId={stall.id}
                lines={lines}
                totalCents={totalCents}
                customerName={customerName}
                onCustomerNameChange={setCustomerName}
                onBack={() => setStep("bag")}
                onRefreshCatalog={refreshCatalog}
                hasUnavailable={hasUnavailable}
                onRemoveUnavailable={removeUnavailable}
                onOrderPlaced={finishOrder}
                getOrderId={getOrderId}
              />
            ) : (
              <div className="p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-[19px] font-semibold">
                    Sua sacola
                  </h2>
                  <span className="mono-label">
                    {totalQuantity} {totalQuantity === 1 ? "item" : "itens"}
                  </span>
                </div>

                {hasRemovedItems ? (
                  <p role="status" className="mt-3 text-[11px] text-ink-2">
                    Itens removidos do cardápio não estão incluídos nesta sacola.
                  </p>
                ) : null}
                {lines.length === 0 ? (
                  <div className="mt-4 border border-dashed border-line px-5 py-8 text-center">
                    <p className="text-[12px] font-medium">Sua sacola está vazia.</p>
                    <p className="mt-2 text-[10px] leading-4 text-ink-3">
                      Toque em + Adicionar para escolher os itens da barraca.
                    </p>
                  </div>
                ) : (
                  <>
                    <ul className="mt-4">
                      {lines.map((line) => (
                        <li
                          key={line.item.id}
                          className="border-t border-line py-3 first:border-t-0 first:pt-0"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[12px] font-medium">
                                {line.item.name}
                              </p>
                              <p className="mt-0.5 font-mono text-[10px] text-ink-2">
                                {formatBRL(line.item.priceCents)} un.
                              </p>
                              {!line.item.available ? (
                                <p className="mt-1 text-[10px] text-ink-2">
                                  Esgotado — remova para continuar.
                                </p>
                              ) : null}
                            </div>
                            <QuantityControl
                              quantity={line.quantity}
                              itemName={line.item.name}
                              onChange={(next) => setQuantity(line.item.id, next)}
                              disableIncrement={atCartLimit || !line.item.available}
                            />
                          </div>
                          <div className="mt-2 flex items-baseline justify-between gap-3 font-mono text-[10px] text-ink-2">
                            <span>
                              {line.quantity} × {formatBRL(line.item.priceCents)}
                            </span>
                            <span className="text-ink">
                              {formatBRL(line.quantity * line.item.priceCents)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
                      <span className="mono-label">Subtotal</span>
                      <span className="font-display text-[24px] font-semibold">
                        {formatBRL(totalCents)}
                      </span>
                    </div>

                    <div className="mt-3 border border-line bg-surface-2 p-3">
                      <p className="mono-label">Pagamento</p>
                      <p className="mt-1 text-[11px] font-medium">
                        No balcão, na retirada
                      </p>
                      <p className="mt-1 text-[10px] leading-4 text-ink-2">
                        O app não cobra agora. Pague diretamente na barraca ao
                        retirar.
                      </p>
                    </div>

                    {hasUnavailable ? (
                      <p
                        role="status"
                        className="mt-3 border border-line px-3 py-2 text-[10px] leading-4 text-ink-2"
                      >
                        Remova os itens esgotados para continuar.
                      </p>
                    ) : null}

                    <button
                      type="button"
                      onClick={startReview}
                      disabled={hasUnavailable}
                      className="btn-primary mt-4 w-full"
                    >
                      Revisar pedido
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {step === "bag" && lines.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper p-3 lg:hidden">
          <a
            href="#sacola"
            className="btn-primary w-full justify-between!"
          >
            <span>
              Ver sacola · {totalQuantity}{" "}
              {totalQuantity === 1 ? "item" : "itens"}
            </span>
            <span>{formatBRL(totalCents)}</span>
          </a>
        </div>
      ) : null}
    </>
  );
}
