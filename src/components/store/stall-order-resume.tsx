"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";

import { verifyStoredOrder } from "@/app/actions/store-order";
import { forgetLastOrderId, readLastOrderId } from "@/lib/last-order";

/**
 * Retoma a tela de acompanhamento do último pedido confirmado nesta barraca.
 * A referência só é descartada quando o servidor confirma que ela não vale
 * mais; falhas de rede mantêm a referência para uma próxima visita.
 */
export function StallOrderResume({ stallId }: { stallId: string }) {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    function resume() {
      const orderId = readLastOrderId(stallId);

      if (!orderId) {
        return;
      }

      startTransition(async () => {
        let exists: boolean;

        try {
          exists = await verifyStoredOrder(orderId, stallId);
        } catch {
          return;
        }

        if (!active) {
          return;
        }

        if (!exists) {
          forgetLastOrderId(stallId, orderId);
          return;
        }

        // Outra aba ou um checkout pode ter gravado um pedido mais novo
        // enquanto a validação acontecia; nesse caso não navegue sobre a
        // referência nova.
        if (readLastOrderId(stallId) !== orderId) {
          return;
        }

        router.replace(`/comprar/pedido/${orderId}`);
      });
    }

    resume();

    return () => {
      active = false;
    };
  }, [router, stallId]);

  return null;
}
