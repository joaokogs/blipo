"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { moveOrderAction } from "@/app/actions/orders";
import { OrderConfirmDialog } from "@/components/order-confirm-dialog";
import {
  canMoveOrder,
  formatElapsed,
  type OrderStatus,
} from "@/lib/order-utils";
import type { KitchenOrder } from "@/lib/orders";

const columns = [
  {
    status: "received",
    title: "A fazer",
    empty: "Nenhum pedido aguardando preparo.",
  },
  {
    status: "preparing",
    title: "Em preparo",
    empty: "Nada em preparo agora.",
  },
] as const satisfies readonly {
  status: Extract<OrderStatus, "received" | "preparing">;
  title: string;
  empty: string;
}[];

const clockFormatter = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

const dayFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "short",
});

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function formatClock(date: Date): string {
  return clockFormatter.format(date).replace(":", "h");
}

function formatDay(date: Date): string {
  return dayFormatter.format(date).replace(/\./g, "");
}

function playChime(context: AudioContext) {
  void context.resume();

  const start = context.currentTime + 0.02;

  [880, 1174.66].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const noteStart = start + index * 0.18;

    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, noteStart);
    gain.gain.linearRampToValueAtTime(0.12, noteStart + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.24);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + 0.26);
  });
}

function PlayIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 3.5 12 8l-7 4.5v-9Z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m3 8.5 3.2 3.2L13 4.5" />
    </svg>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h2.5L9 3.5v9L5.5 10H3V6Z" />
      {muted ? (
        <path d="m11.5 6 2.5 2.5M14 6l-2.5 2.5" />
      ) : (
        <>
          <path d="M11 5.8a3 3 0 0 1 0 4.4" />
          <path d="M12.8 4.2a5.2 5.2 0 0 1 0 7.6" />
        </>
      )}
    </svg>
  );
}

function NoteIcon() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 3.5h10M3 8h10M3 12.5h6" />
    </svg>
  );
}

const actionBase =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 px-2.5 py-1.5 text-[10px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-50";

export function KitchenBoard({
  orders,
  readyCount,
}: {
  orders: KitchenOrder[];
  readyCount: number;
}) {
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [error, setError] = useState("");
  const [movingOrderId, setMovingOrderId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<KitchenOrder | null>(null);
  const [moving, startTransition] = useTransition();
  const moveInFlight = useRef(false);
  const soundContextRef = useRef<AudioContext | null>(null);
  const receivedIdsRef = useRef<Set<string>>(
    new Set(
      orders
        .filter((order) => order.status === "received")
        .map((order) => order.id),
    ),
  );

  const receivedCount = orders.filter(
    (order) => order.status === "received",
  ).length;
  const preparingCount = orders.length - receivedCount;
  const stats = [
    [receivedCount, "a fazer"],
    [preparingCount, "em preparo"],
    [readyCount, "prontos"],
  ] as const;

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1_000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };

    const interval = window.setInterval(refreshIfVisible, 5_000);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [router]);

  useEffect(() => {
    const currentReceived = orders.filter(
      (order) => order.status === "received",
    );
    const previous = receivedIdsRef.current;
    const hasNew = currentReceived.some((order) => !previous.has(order.id));

    receivedIdsRef.current = new Set(
      currentReceived.map((order) => order.id),
    );

    if (soundEnabled && hasNew && soundContextRef.current) {
      playChime(soundContextRef.current);
    }
  }, [orders, soundEnabled]);

  useEffect(() => {
    return () => {
      const context = soundContextRef.current;
      soundContextRef.current = null;

      if (context && context.state !== "closed") {
        void context.close();
      }
    };
  }, []);

  function toggleSound() {
    if (soundEnabled) {
      setSoundEnabled(false);

      const context = soundContextRef.current;
      soundContextRef.current = null;

      if (context && context.state !== "closed") {
        void context.close();
      }

      return;
    }

    const AudioContextClass =
      window.AudioContext ??
      (window as AudioWindow).webkitAudioContext;

    if (!AudioContextClass) {
      return;
    }

    const context = new AudioContextClass();
    void context.resume();
    soundContextRef.current = context;
    receivedIdsRef.current = new Set(
      orders
        .filter((order) => order.status === "received")
        .map((order) => order.id),
    );
    setSoundEnabled(true);
  }

  function moveTo(order: KitchenOrder, to: "preparing" | "ready") {
    if (moveInFlight.current || moving || !canMoveOrder(order.status, to)) {
      return;
    }

    moveInFlight.current = true;
    setError("");
    setMovingOrderId(order.id);
    startTransition(async () => {
      try {
        const result = await moveOrderAction({
          orderId: order.id,
          from: order.status,
          to,
        });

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

  function requestReady(order: KitchenOrder) {
    if (moving || !canMoveOrder(order.status, "ready")) {
      return;
    }

    setError("");
    setConfirmation(order);
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-5">
        <div className="min-w-0">
          <p className="mono-label">Operação do festival</p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">
            Cozinha
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex gap-6 border-t border-line pt-3 sm:border-t-0 sm:pt-0">
            {stats.map(([value, label]) => (
              <div key={label}>
                <p className="font-display text-2xl font-semibold">{value}</p>
                <p className="mono-label mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          <div className="border-t border-line pt-3 sm:border-t-0 sm:pt-0">
            <p className="font-mono text-[13px] leading-none font-medium tabular-nums">
              {now ? formatClock(now) : "--:--"}
            </p>
            <p className="mono-label mt-1">
              {now ? formatDay(now) : "\u00a0"}
            </p>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            aria-label={
              soundEnabled
                ? "Desativar alerta sonoro"
                : "Ativar alerta sonoro para novos pedidos"
            }
            title={
              soundEnabled
                ? "Som ligado: avisa quando chega um novo pedido"
                : "Som desligado: ative para ouvir novos pedidos"
            }
            className={`inline-flex min-h-9 items-center gap-2 border px-3 text-[11px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
              soundEnabled
                ? "border-ink bg-ink text-paper hover:opacity-85"
                : "border-line text-ink-2 hover:border-ink hover:text-ink"
            }`}
          >
            <SpeakerIcon muted={!soundEnabled} />
            {soundEnabled ? "Som ligado" : "Som desligado"}
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <p className="inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.08em] text-ink-3 uppercase">
          <span
            aria-hidden="true"
            className={`size-1.5 ${
              receivedCount > 0 ? "animate-pulse bg-ink" : "bg-line"
            }`}
          />
          Mais antigos primeiro · atualiza a cada 5 s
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
          className="mt-3 border border-ink bg-surface-2 px-3 py-2 text-[11px]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
        {columns.map((column) => {
          const columnOrders = orders.filter(
            (order) => order.status === column.status,
          );

          return (
            <section
              key={column.status}
              aria-label={`${column.title}: ${columnOrders.length}`}
              className="flex min-h-[240px] min-w-0 flex-col border border-line bg-surface"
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
                  const pending = movingOrderId === order.id;
                  const wait = now
                    ? formatElapsed(order.createdAt, now)
                    : order.elapsed;

                  return (
                    <article
                      key={order.id}
                      aria-labelledby={`kitchen-order-${order.id}`}
                      className="border border-line bg-paper"
                    >
                      <div className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3
                              id={`kitchen-order-${order.id}`}
                              className="font-mono text-[13px] font-medium"
                            >
                              {order.code}
                              {order.pickupCode !== order.code ? (
                                <span className="font-normal text-ink-3">
                                  {" "}
                                  · {order.pickupCode}
                                </span>
                              ) : null}
                            </h3>
                            {order.customerName ? (
                              <p className="mt-1 truncate text-[10px] text-ink-3">
                                {order.customerName}
                              </p>
                            ) : null}
                          </div>
                          <time
                            dateTime={order.createdAt}
                            aria-label={`${wait} de espera`}
                            className="shrink-0 font-mono text-[10px] whitespace-nowrap tabular-nums text-ink-2"
                          >
                            {wait}
                          </time>
                        </div>

                        <ul className="mt-2.5 grid gap-1.5 border-t border-line pt-2.5">
                          {order.items.length === 0 ? (
                            <li className="text-[10px] text-ink-3">
                              Itens não informados.
                            </li>
                          ) : null}

                          {order.items.map((item, index) => (
                            <li
                              key={`${order.id}-${item.name}-${index}`}
                              className="min-w-0"
                            >
                              <div className="flex items-baseline gap-2 text-[12px] leading-5">
                                <span className="w-5 shrink-0 text-right font-mono text-[10px] tabular-nums text-ink-3">
                                  {item.quantity}×
                                </span>
                                <span className="min-w-0 break-words">
                                  {item.name}
                                </span>
                              </div>

                              {item.notes ? (
                                <p className="mt-1 ml-7 flex items-start gap-1.5 bg-surface-2 px-2 py-1 text-[10px] leading-4 text-ink-2">
                                  <span className="mt-0.5 shrink-0 text-ink-3">
                                    <NoteIcon />
                                  </span>
                                  <span className="min-w-0 whitespace-pre-wrap break-words">
                                    {item.notes}
                                  </span>
                                </p>
                              ) : null}
                            </li>
                          ))}
                        </ul>

                        <div className="mt-2.5">
                          {order.status === "received" ? (
                            <button
                              type="button"
                              disabled={moving}
                              onClick={() => moveTo(order, "preparing")}
                              aria-label={`Iniciar preparo: pedido ${order.code}`}
                              className={`${actionBase} border border-ink bg-ink text-paper hover:opacity-85`}
                            >
                              <PlayIcon />
                              {pending ? "Movendo…" : "Iniciar preparo"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={moving}
                              onClick={() => requestReady(order)}
                              aria-label={`Marcar pronto: pedido ${order.code}`}
                              className={`${actionBase} border border-ink bg-ink text-paper hover:opacity-85`}
                            >
                              <CheckIcon />
                              {pending ? "Movendo…" : "Marcar pronto"}
                            </button>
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
        target="ready"
        order={confirmation}
        pending={moving}
        onConfirm={() => {
          if (confirmation) {
            moveTo(confirmation, "ready");
          }
        }}
        onCancel={() => {
          if (moveInFlight.current) {
            return;
          }

          setConfirmation(null);
          setError("");
        }}
      />
    </div>
  );
}
