"use client";

import { useRouter } from "next/navigation";
import {
  useRef,
  useState,
  useTransition,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { moveOrderAction } from "@/app/actions/orders";
import {
  OrderConfirmDialog,
  type OrderConfirmationTarget,
} from "@/components/order-confirm-dialog";
import { OrderStatusRefresher } from "@/components/order-status-refresher";
import type { OrderView } from "@/lib/orders";
import {
  canMoveOrder,
  formatBRL,
  type OrderStatus,
} from "@/lib/order-utils";
import { PAY_AT_PICKUP } from "@/lib/storefront-types";

const columns = [
  { status: "received", title: "Recebidos", empty: "Nenhum pedido recebido." },
  { status: "preparing", title: "Em preparo", empty: "Nada em preparo." },
  { status: "ready", title: "Prontos", empty: "Nenhum pedido pronto." },
  { status: "picked_up", title: "Retirados", empty: "Nenhuma retirada." },
  { status: "cancelled", title: "Cancelados", empty: "Nenhum cancelamento." },
] as const satisfies readonly {
  status: OrderStatus;
  title: string;
  empty: string;
}[];

type BoardColumn = (typeof columns)[number];

type Move = {
  to: OrderStatus;
  label: string;
  solid: boolean;
};

const moves: Partial<Record<OrderStatus, Move[]>> = {
  received: [
    { to: "preparing", label: "Iniciar preparo", solid: true },
    { to: "ready", label: "Pronto", solid: false },
  ],
  preparing: [{ to: "ready", label: "Marcar pronto", solid: true }],
  ready: [{ to: "picked_up", label: "Entregar", solid: true }],
};

const actionBase =
  "inline-flex min-h-11 items-center justify-center px-2.5 py-1.5 text-[10px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-50";
const actionSolid = `${actionBase} border border-ink bg-ink text-paper hover:opacity-85`;
const actionOutline = `${actionBase} border border-ink text-ink hover:bg-surface-2`;

function paymentLabel(method: string): string {
  if (method === PAY_AT_PICKUP) return "Balcão · cobrar na retirada";
  if (method === "pix") return "PIX";
  if (method === "card") return "Cartão";

  return method;
}

function columnAt(x: number, y: number): OrderStatus | null {
  const target = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-order-status]");
  const status = target?.dataset.orderStatus;

  return (status as OrderStatus | undefined) ?? null;
}

export function OrdersBoard({ orders }: { orders: OrderView[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [movingOrderId, setMovingOrderId] = useState<string | null>(null);
  const [dragged, setDragged] = useState<OrderView | null>(null);
  const [destination, setDestination] = useState<OrderStatus | null>(null);
  const [confirmation, setConfirmation] = useState<{
    order: OrderView;
    to: OrderConfirmationTarget;
  } | null>(null);
  const [moving, startTransition] = useTransition();
  const moveInFlight = useRef(false);
  const visibleColumns: readonly BoardColumn[] = orders.some(
    (order) => order.status === "cancelled",
  )
    ? columns
    : columns.filter((column) => column.status !== "cancelled");

  function resetDrag() {
    setDragged(null);
    setDestination(null);
  }

  function moveTo(order: OrderView, to: OrderStatus) {
    if (moveInFlight.current || moving || !canMoveOrder(order.status, to)) {
      return;
    }

    const from = order.status;
    moveInFlight.current = true;
    setError("");
    setMovingOrderId(order.id);
    startTransition(async () => {
      try {
        const result = await moveOrderAction({ orderId: order.id, from, to });

        if (result.error) {
          setError(result.error);
        }
      } catch {
        setError("Não foi possível mover o pedido. Tente novamente.");
      } finally {
        moveInFlight.current = false;
        setMovingOrderId(null);
        setConfirmation(null);
        router.refresh();
      }
    });
  }

  function requestMove(order: OrderView, to: OrderStatus) {
    if (moving || !canMoveOrder(order.status, to)) {
      return;
    }

    if (to !== "ready" && to !== "picked_up") {
      moveTo(order, to);
      return;
    }

    setError("");
    setConfirmation({ order, to });
  }

  function confirmMove() {
    if (!confirmation) {
      return;
    }

    moveTo(confirmation.order, confirmation.to);
  }

  function beginDrag(event: DragEvent<HTMLElement>, order: OrderView) {
    if (moving) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.setData("text/plain", order.id);
    event.dataTransfer.effectAllowed = "move";
    const card = event.currentTarget.closest("article");

    if (card) {
      event.dataTransfer.setDragImage(card, 24, 24);
    }

    setDragged(order);
  }

  function startTouchDrag(
    event: ReactPointerEvent<HTMLElement>,
    order: OrderView,
  ) {
    if (event.pointerType === "mouse" || moving || !event.isPrimary) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragged(order);
  }

  function trackTouch(event: ReactPointerEvent<HTMLElement>, order: OrderView) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    const target = columnAt(event.clientX, event.clientY);
    setDestination(
      target && canMoveOrder(order.status, target) ? target : null,
    );
  }

  function endTouch(event: ReactPointerEvent<HTMLElement>, order: OrderView) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    const target = columnAt(event.clientX, event.clientY);

    if (target && canMoveOrder(order.status, target)) {
      requestMove(order, target);
    }

    resetDrag();
  }

  return (
    <section aria-label="Quadro de pedidos" className="mt-4">
      <OrderStatusRefresher active />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-2xl text-[10px] leading-4 text-ink-2">
          Arraste os cartões entre as colunas ou use os botões de cada pedido.
          Recebidos podem ir direto para Prontos.
        </p>
        <p
          role="status"
          className="font-mono text-[9px] tracking-[0.08em] text-ink-3 uppercase"
        >
          {moving ? "Atualizando a fila…" : ""}
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-2 border border-ink bg-surface-2 px-3 py-2 text-[11px]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
        {visibleColumns.map((column) => {
          const columnOrders = orders.filter(
            (order) => order.status === column.status,
          );
          const validTarget = dragged
            ? canMoveOrder(dragged.status, column.status)
            : false;
          const highlighted = validTarget && destination === column.status;

          return (
            <section
              key={column.status}
              aria-label={`${column.title}: ${columnOrders.length}`}
              data-order-status={column.status}
              className={`flex min-h-[220px] w-[250px] shrink-0 flex-col border transition-colors sm:w-auto sm:min-w-[200px] sm:flex-1 ${
                highlighted
                  ? "border-ink bg-surface-2 ring-2 ring-inset ring-ink"
                  : validTarget
                    ? "border-ink/40 bg-surface"
                    : "border-line bg-surface"
              }`}
              onDragOver={(event) => {
                if (
                  !dragged ||
                  moving ||
                  !canMoveOrder(dragged.status, column.status)
                ) {
                  return;
                }

                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDestination(column.status);
              }}
              onDragLeave={(event) => {
                if (
                  !(event.relatedTarget instanceof Node) ||
                  !event.currentTarget.contains(event.relatedTarget)
                ) {
                  setDestination(null);
                }
              }}
              onDrop={(event) => {
                if (!dragged || !canMoveOrder(dragged.status, column.status)) {
                  return;
                }

                event.preventDefault();
                requestMove(dragged, column.status);
                resetDrag();
              }}
            >
              <header className="flex items-center justify-between gap-2 border-b border-line bg-surface-2 px-3 py-2">
                <h2 className="font-display text-[13px] font-semibold tracking-tight">
                  {column.title}
                </h2>
                <span className="bg-paper px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                  {columnOrders.length}
                </span>
              </header>

              <div className="flex flex-1 flex-col gap-2 p-2">
                {columnOrders.length === 0 ? (
                  <p className="border border-dashed border-line px-3 py-8 text-center text-[10px] text-ink-3">
                    {column.empty}
                  </p>
                ) : null}

                {columnOrders.map((order) => {
                  const orderMoves = moves[order.status] ?? [];
                  const pending = movingOrderId === order.id;

                  return (
                    <article
                      key={order.id}
                      aria-labelledby={`order-code-${order.id}`}
                      className={`border border-line bg-paper transition-opacity ${
                        dragged?.id === order.id ? "opacity-45" : ""
                      }`}
                    >
                      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 p-3">
                        {orderMoves.length > 0 ? (
                          <span
                            aria-hidden="true"
                            draggable={!moving}
                            title="Arrastar pedido"
                            className="grid h-9 w-6 touch-none cursor-grab place-items-center text-ink-3 select-none active:cursor-grabbing"
                            onDragStart={(event) => beginDrag(event, order)}
                            onDragEnd={resetDrag}
                            onPointerDown={(event) =>
                              startTouchDrag(event, order)
                            }
                            onPointerMove={(event) =>
                              trackTouch(event, order)
                            }
                            onPointerUp={(event) => endTouch(event, order)}
                            onLostPointerCapture={resetDrag}
                          >
                            <svg
                              width="12"
                              height="16"
                              viewBox="0 0 12 16"
                              fill="currentColor"
                            >
                              <circle cx="4" cy="4" r="1.4" />
                              <circle cx="8" cy="4" r="1.4" />
                              <circle cx="4" cy="8" r="1.4" />
                              <circle cx="8" cy="8" r="1.4" />
                              <circle cx="4" cy="12" r="1.4" />
                              <circle cx="8" cy="12" r="1.4" />
                            </svg>
                          </span>
                        ) : (
                          <span aria-hidden="true" className="w-6" />
                        )}

                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3
                              id={`order-code-${order.id}`}
                              className="min-w-0 font-mono text-[12px] font-medium"
                            >
                              {order.code}
                              {order.pickupCode !== order.code ? (
                                <span className="font-normal text-ink-3">
                                  {" "}
                                  · {order.pickupCode}
                                </span>
                              ) : null}
                            </h3>
                            <time
                              dateTime={order.createdAt}
                              className="font-mono text-[9px] whitespace-nowrap text-ink-2"
                            >
                              {order.createdLabel}
                            </time>
                          </div>

                          <p className="mt-1 text-[11px]">
                            {order.customerName ?? "Cliente"}
                          </p>
                          <p className="mt-1 text-[10px] leading-4 text-ink-2">
                            {order.itemsLabel || "—"}
                          </p>

                          <div className="mt-2 flex items-end justify-between gap-2 border-t border-line pt-2">
                            <p className="text-[11px] font-medium tabular-nums">
                              {formatBRL(order.totalCents)}
                            </p>
                            <p className="text-right text-[9px] text-ink-3">
                              {paymentLabel(order.paymentMethod)}
                            </p>
                          </div>

                          {orderMoves.length > 0 ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {orderMoves.map((move) => (
                                <button
                                  key={move.to}
                                  type="button"
                                  disabled={moving}
                                  onClick={() => requestMove(order, move.to)}
                                  aria-label={`${move.label}: pedido ${order.code}`}
                                  className={
                                    move.solid ? actionSolid : actionOutline
                                  }
                                >
                                  {pending ? "Movendo…" : move.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-2 border-t border-line pt-2 text-[9px] text-ink-3">
                              {order.status === "cancelled"
                                ? "Somente leitura."
                                : "Pedido finalizado."}
                            </p>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <OrderConfirmDialog
        open={confirmation !== null}
        target={confirmation?.to ?? "ready"}
        order={confirmation?.order ?? null}
        pending={moving}
        onConfirm={confirmMove}
        onCancel={() => {
          if (moveInFlight.current) {
            return;
          }

          setConfirmation(null);
          setError("");
        }}
      />
    </section>
  );
}
