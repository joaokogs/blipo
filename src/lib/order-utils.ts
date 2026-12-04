export const ORDER_STATUS_LABELS = {
  received: "Recebido",
  preparing: "Em preparo",
  ready: "Pronto",
  picked_up: "Retirado",
  cancelled: "Cancelado",
} as const;

export type OrderStatus = keyof typeof ORDER_STATUS_LABELS;

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "received",
  "preparing",
  "ready",
];

export const ORDER_MOVES: Record<OrderStatus, readonly OrderStatus[]> = {
  received: ["preparing", "ready"],
  preparing: ["ready"],
  ready: ["picked_up"],
  picked_up: [],
  cancelled: [],
};

export function canMoveOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_MOVES[from].includes(to);
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function parsePriceToCents(value: string): number | null {
  const normalized = value
    .replace(/\s/g, "")
    .replace(/^R\$/i, "")
    .replace(/\./g, "")
    .replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const amount = Number(normalized);

  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  return Math.round(amount * 100);
}

export function formatElapsed(from: Date | string, now = new Date()): string {
  const start = from instanceof Date ? from : new Date(from);
  const diff = Math.max(0, now.getTime() - start.getTime());
  const minutes = Math.floor(diff / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatMinutes(minutes: number | null): string {
  if (minutes === null) {
    return "—";
  }

  return `${minutes} min`;
}
