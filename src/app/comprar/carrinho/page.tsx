import type { Metadata } from "next";

import { StoreCartView } from "@/components/store/cart-view";

export const metadata: Metadata = {
  title: "Carrinho",
  description:
    "Veja as sacolas salvas neste navegador e continue o pedido em cada barraca.",
};

export default function CartPage() {
  return <StoreCartView />;
}
