export type QueueOrder = {
  id: string;
  code: string;
  pickup: string;
  items: string;
  value: string;
  wait: string;
};

export type PanelKpi = {
  label: string;
  value: string;
  delta: string;
  direction: "up" | "down" | "flat";
};

export type HourlySale = {
  label: string;
  value: number;
  highlight?: boolean;
};

export type TopItem = {
  name: string;
  quantity: string;
  value: string;
};

export const panelKpis: PanelKpi[] = [
  { label: "Pedidos hoje", value: "34", delta: "+8 vs. ontem", direction: "up" },
  { label: "Receita", value: "R$ 1.240", delta: "+R$ 210", direction: "up" },
  { label: "Ticket médio", value: "R$ 36,50", delta: "estável", direction: "flat" },
  { label: "Tempo médio", value: "11 min", delta: "-2 min", direction: "down" },
];

export const queueOrders: QueueOrder[] = [
  {
    id: "K7XQ-42",
    code: "K7XQ",
    pickup: "42",
    items: "Costela Defumada ×2, Limonada ×1",
    value: "R$ 97,00",
    wait: "11:32",
  },
  {
    id: "B2MN-07",
    code: "B2MN",
    pickup: "07",
    items: "Fumaça Burger ×1, Batata ×1",
    value: "R$ 46,00",
    wait: "09:48",
  },
  {
    id: "T9PR-13",
    code: "T9PR",
    pickup: "13",
    items: "Costela Defumada ×1",
    value: "R$ 32,00",
    wait: "04:10",
  },
  {
    id: "Z4HD-55",
    code: "Z4HD",
    pickup: "55",
    items: "Limonada ×2, Molho extra ×1",
    value: "R$ 29,00",
    wait: "02:05",
  },
];

export const hourlySales: HourlySale[] = [
  { label: "18h", value: 130 },
  { label: "19h", value: 190 },
  { label: "20h", value: 280 },
  { label: "21h", value: 380, highlight: true },
  { label: "22h", value: 250 },
  { label: "23h", value: 180 },
  { label: "00h", value: 110 },
];

export const topItems: TopItem[] = [
  { name: "Costela Defumada", quantity: "18×", value: "R$ 576" },
  { name: "Fumaça Burger", quantity: "11×", value: "R$ 308" },
  { name: "Batata Rústica", quantity: "9×", value: "R$ 162" },
];
