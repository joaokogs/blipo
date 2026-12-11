import { isUuidV4 } from "./ids";
import { LAST_ORDER_KEY_PREFIX } from "./last-order";

/**
 * Histórico local dos pedidos públicos confirmados neste navegador. Guardamos
 * uma chave por pedido (`blipo.orderHistory.<uuid>`) para que gravações
 * simultâneas em abas diferentes não sobrescrevam o histórico inteiro.
 */
const ORDER_HISTORY_KEY_PREFIX = "blipo.orderHistory.";

export type OrderHistoryRead =
  | { status: "loading"; orderIds: [] }
  | { status: "ok"; orderIds: string[] }
  | { status: "unavailable"; orderIds: [] };

const SERVER_HISTORY: OrderHistoryRead = { status: "loading", orderIds: [] };
let orderHistorySnapshot: OrderHistoryRead | null = null;

function invalidateOrderHistorySnapshot(): void {
  orderHistorySnapshot = null;
}

function historyKey(orderId: string): string {
  return `${ORDER_HISTORY_KEY_PREFIX}${orderId}`;
}

function orderIdFromHistoryKey(key: string): string | null {
  if (!key.startsWith(ORDER_HISTORY_KEY_PREFIX)) {
    return null;
  }

  const orderId = key.slice(ORDER_HISTORY_KEY_PREFIX.length).toLowerCase();

  return isUuidV4(orderId) ? orderId : null;
}

/**
 * Registra um pedido confirmado no histórico. Ignora referências inválidas e
 * armazenamento bloqueado sem interromper o fluxo de retirada.
 */
export function rememberOrderInHistory(orderId: string): void {
  const normalizedOrderId = orderId.trim().toLowerCase();

  if (typeof window === "undefined" || !isUuidV4(normalizedOrderId)) {
    return;
  }

  try {
    window.localStorage.setItem(historyKey(normalizedOrderId), "1");
  } catch {
    // Sem persistência local, o pedido continua acessível pelo link direto.
  }

  invalidateOrderHistorySnapshot();
}

/**
 * Lê as referências locais. Referências antigas de
 * `blipo.lastOrder.<stallId>` também entram no histórico, sem remover a chave
 * usada pela retomada automática.
 */
export function readOrderHistory(): OrderHistoryRead {
  if (typeof window === "undefined") {
    return { status: "ok", orderIds: [] };
  }

  let storage: Storage;

  try {
    storage = window.localStorage;
  } catch {
    return { status: "unavailable", orderIds: [] };
  }

  const orderIds = new Set<string>();

  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);

      if (!key) {
        continue;
      }

      const historyOrderId = orderIdFromHistoryKey(key);

      if (historyOrderId) {
        orderIds.add(historyOrderId);
        continue;
      }

      if (key.startsWith(LAST_ORDER_KEY_PREFIX)) {
        const orderId = storage.getItem(key)?.trim().toLowerCase();

        if (orderId && isUuidV4(orderId)) {
          orderIds.add(orderId);
        }
      }
    }
  } catch {
    return { status: "unavailable", orderIds: [] };
  }

  return { status: "ok", orderIds: [...orderIds].sort() };
}

/**
 * Snapshot estável para `useSyncExternalStore`; só é recalculado quando o
 * histórico muda em outra aba.
 */
export function getOrderHistorySnapshot(): OrderHistoryRead {
  if (typeof window === "undefined") {
    return SERVER_HISTORY;
  }

  orderHistorySnapshot ??= readOrderHistory();

  return orderHistorySnapshot;
}

export function getOrderHistoryServerSnapshot(): OrderHistoryRead {
  return SERVER_HISTORY;
}

/**
 * Observa novas referências gravadas em outra aba (pedidos ou último pedido da
 * barraca) para atualizar a lista sem recarregar a página.
 */
export function subscribeOrderHistory(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  function onStorage(event: StorageEvent) {
    if (
      event.key !== null &&
      !event.key.startsWith(ORDER_HISTORY_KEY_PREFIX) &&
      !event.key.startsWith(LAST_ORDER_KEY_PREFIX)
    ) {
      return;
    }

    invalidateOrderHistorySnapshot();
    listener();
  }

  window.addEventListener("storage", onStorage);
  invalidateOrderHistorySnapshot();

  return () => window.removeEventListener("storage", onStorage);
}
