import { isUuidV4 } from "./ids";
import { MAX_CART_ITEM_QUANTITY } from "./storefront-types";

/**
 * Formato da sacola pública: um objeto `{ [menuItemId]: quantidade }` por
 * barraca. A chave inclui o ID da barraca para que cada cardápio mantenha sua
 * própria sacola.
 */
export type StoreCart = Record<string, number>;

export type StoredCartEntry = {
  stallId: string;
  cart: StoreCart;
};

export type StoredCartList = {
  status: "loading" | "ok" | "unavailable";
  entries: StoredCartEntry[];
};

export const CART_STORAGE_PREFIX = "blipo.cart.";
export const EMPTY_CART: StoreCart = {};

const cartCache = new Map<string, { raw: string; cart: StoreCart }>();
const cartListeners = new Map<string, Set<() => void>>();
const SERVER_CART_LIST: StoredCartList = {
  status: "loading",
  entries: [],
};
let storedCartsSnapshot: StoredCartList | null = null;

function invalidateStoredCartsSnapshot(): void {
  storedCartsSnapshot = null;
}

export function cartStorageKey(stallId: string): string {
  return `${CART_STORAGE_PREFIX}${stallId}`;
}

export function readStoredCart(storageKey: string): StoreCart {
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

  const cart: StoreCart = {};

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

export function subscribeStoredCart(
  storageKey: string,
  listener: () => void,
): () => void {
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

export function writeStoredCart(storageKey: string, cart: StoreCart) {
  const hasItems = Object.keys(cart).length > 0;
  const value = hasItems ? cart : EMPTY_CART;
  const raw = hasItems ? JSON.stringify(cart) : "";

  cartCache.set(storageKey, { raw, cart: value });
  invalidateStoredCartsSnapshot();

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

/**
 * Enumera as sacolas salvas neste navegador. Diferencia armazenamento
 * indisponível de uma lista vazia para que a página não anuncie "sacola vazia"
 * quando o navegador bloqueou o localStorage.
 */
export function listStoredCarts(): StoredCartList {
  if (typeof window === "undefined") {
    return { status: "ok", entries: [] };
  }

  let storage: Storage;

  try {
    storage = window.localStorage;
  } catch {
    return { status: "unavailable", entries: [] };
  }

  const entries: StoredCartEntry[] = [];

  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);

      if (!key?.startsWith(CART_STORAGE_PREFIX)) {
        continue;
      }

      const stallId = key.slice(CART_STORAGE_PREFIX.length).toLowerCase();

      if (!isUuidV4(stallId)) {
        continue;
      }

      const cart = readStoredCart(key);

      if (Object.keys(cart).length > 0) {
        entries.push({ stallId, cart });
      }
    }
  } catch {
    return { status: "unavailable", entries: [] };
  }

  return { status: "ok", entries };
}

/**
 * Snapshot estável para `useSyncExternalStore`; só é recalculado quando uma
 * sacola muda ou outra aba grava uma alteração.
 */
export function getStoredCartsSnapshot(): StoredCartList {
  if (typeof window === "undefined") {
    return SERVER_CART_LIST;
  }

  storedCartsSnapshot ??= listStoredCarts();

  return storedCartsSnapshot;
}

export function getStoredCartsServerSnapshot(): StoredCartList {
  return SERVER_CART_LIST;
}

/**
 * Observa mudanças em qualquer sacola (inclusive em outra aba) para que a
 * página do carrinho acompanhe edições feitas no cardápio.
 */
export function subscribeStoredCarts(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  function onStorage(event: StorageEvent) {
    if (event.key !== null && !event.key.startsWith(CART_STORAGE_PREFIX)) {
      return;
    }

    invalidateStoredCartsSnapshot();
    listener();
  }

  window.addEventListener("storage", onStorage);
  invalidateStoredCartsSnapshot();

  return () => window.removeEventListener("storage", onStorage);
}
