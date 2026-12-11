export const LAST_ORDER_KEY_PREFIX = "blipo.lastOrder.";

function storageKey(stallId: string): string {
  return `${LAST_ORDER_KEY_PREFIX}${stallId}`;
}

/**
 * Referência local do último pedido confirmado nesta barraca. Guardamos apenas
 * o ID para retomar a tela de acompanhamento sem duplicar dados do servidor.
 */
export function readLastOrderId(stallId: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(storageKey(stallId));
  } catch {
    return null;
  }
}

export function rememberLastOrderId(stallId: string, orderId: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(storageKey(stallId), orderId.toLowerCase());
  } catch {
    // Sem persistência local, o pedido continua acessível pelo link direto.
  }
}

/**
 * Esquece a referência apenas se ela ainda aponta para este pedido, para não
 * apagar um pedido mais novo gravado por outra aba.
 */
export function forgetLastOrderId(stallId: string, orderId: string): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const key = storageKey(stallId);
    const current = window.localStorage.getItem(key);

    if (current && current.toLowerCase() === orderId.toLowerCase()) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Armazenamento bloqueado não deve quebrar a navegação.
  }
}
