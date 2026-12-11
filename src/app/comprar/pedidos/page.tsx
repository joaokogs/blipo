import type { Metadata } from "next";

import { StoreOrderHistoryView } from "@/components/store/order-history-view";

export const metadata: Metadata = {
  title: "Meus pedidos",
  description:
    "Acompanhe os pedidos confirmados neste navegador pelas barracas do festival.",
};

export default function OrdersPage() {
  return <StoreOrderHistoryView />;
}
