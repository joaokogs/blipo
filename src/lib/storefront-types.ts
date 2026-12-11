import type { OrderStatus } from "./order-utils";

export const MAX_CART_LINES = 30;
export const MAX_CART_ITEM_QUANTITY = 20;
export const MAX_CART_QUANTITY = 50;
export const MAX_BAG_STALLS = 50;
export const MAX_ORDER_HISTORY_LOOKUPS = 50;
export const PAY_AT_PICKUP = "pay_at_pickup";

export type StoreMenuItem = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  priceCents: number;
  available: boolean;
  featured: boolean;
};

export type StoreStall = {
  id: string;
  name: string;
  category: string | null;
  items: StoreMenuItem[];
};

export type StoreStallSummary = {
  id: string;
  name: string;
  category: string | null;
  availableItemCount: number;
  featuredItem: {
    name: string;
    priceCents: number;
  } | null;
};

export type StoreOrderItem = {
  name: string;
  quantity: number;
  unitPriceCents: number;
};

export type StoreOrder = {
  code: string;
  pickupCode: string;
  customerName: string | null;
  status: OrderStatus;
  totalCents: number;
  createdAt: string;
  stall: {
    id: string;
    name: string;
    category: string | null;
  };
  items: StoreOrderItem[];
};

/**
 * Projeção mínima usada pelo histórico local. Não inclui itens, cliente ou
 * valores; a página de acompanhamento existente mostra os detalhes.
 */
export type StoreOrderSummary = {
  id: string;
  code: string;
  status: OrderStatus;
  createdAt: string;
  stall: {
    id: string;
    name: string;
  };
};
