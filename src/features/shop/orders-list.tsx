"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { GemIcon, PackageIcon, ShoppingBagIcon, StarIcon } from "@/components/ui/icons";
import { trackMyOrdersAction } from "@/features/merch/tracking-actions";
import { useAppShell } from "@/lib/native/use-is-native";
import type { ShopOrder } from "@/lib/db/shop-orders";
import type { Tracking } from "@/lib/merch/tracking";
import { formatUsd } from "@/lib/points/packs";

const STEPS = ["Ordered", "Printing", "Shipped", "Delivered"] as const;

type View = { step: number; label: string; note: string | null; tone: "accent" | "good" | "bad" | "muted" };

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Where an order is, from its saved status and, once read, the printer's. */
export function orderView(order: ShopOrder, tracking: Tracking | undefined): View {
  if (order.status === "problem") return { step: 0, label: "Needs attention", note: null, tone: "bad" };
  if (order.status === "processing") return { step: 0, label: "Order placed", note: "Getting it ready for the printer", tone: "accent" };
  switch (tracking?.stage) {
    case "canceled":
      return { step: 0, label: "Canceled", note: null, tone: "muted" };
    case "delivered":
      return { step: 3, label: "Delivered", note: tracking.deliveredAt ? day(tracking.deliveredAt) : null, tone: "good" };
    case "shipped":
      return {
        step: 2,
        label: "On the way",
        note: tracking.estimatedDeliveryAt ? `Arrives around ${day(tracking.estimatedDeliveryAt)}` : tracking.shippedAt ? `Shipped ${day(tracking.shippedAt)}` : null,
        tone: "accent",
      };
    default:
      return {
        step: 1,
        label: "Printing",
        note: tracking?.estimatedDeliveryAt ? `Arrives around ${day(tracking.estimatedDeliveryAt)}` : "Printed to order, usually ships in 2 to 5 business days",
        tone: "accent",
      };
  }
}

const TONE = { accent: "text-foreground", good: "text-[#34c759]", bad: "text-[#ff453a]", muted: "text-muted" } as const;

export function OrdersList({ orders, open }: { orders: ShopOrder[]; open: boolean }) {
  const [tracking, setTracking] = useState<Record<string, Tracking>>({});
  const shell = useAppShell();
  const anyAtPrinter = orders.some((o) => o.status === "printing" && o.printerOrderId);

  // Each time the sheet opens, ask the printers where things are.
  useEffect(() => {
    if (!open || !anyAtPrinter) return;
    let live = true;
    trackMyOrdersAction().then(
      (found) => live && setTracking(found),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [open, anyAtPrinter]);

  // In the iPhone app a link off sorza.net would leave for Safari; the
  // in-app browser sheet keeps them in SORZA.
  function openTracking(e: MouseEvent<HTMLAnchorElement>, url: string) {
    if (shell !== "ios") return;
    e.preventDefault();
    void import("@capacitor/browser").then(({ Browser }) => Browser.open({ url }));
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <PackageIcon className="h-8 w-8 text-muted" />
        <p className="text-[0.9375rem] font-semibold">No orders yet</p>
        <p className="max-w-xs text-[0.8125rem] text-muted">Tees, decals and posters you order show up here, with tracking once they ship.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 pb-2">
      {orders.map((o) => {
        const t = tracking[o.id];
        const view = orderView(o, t);
        const showSteps = view.tone !== "bad" && view.tone !== "muted";
        return (
          <section key={o.id} className="rounded-[18px] bg-foreground/[0.05] p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[12px] bg-foreground/[0.07]">
                {o.kind === "tee" ? <ShoppingBagIcon className="h-5 w-5" /> : o.kind === "decal" ? <GemIcon className="h-5 w-5" /> : <StarIcon className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-semibold">{o.title}</span>
                <span className="block truncate text-[0.75rem] text-muted">
                  {day(o.createdAt)} · {formatUsd(o.amountCents)}
                </span>
              </span>
            </div>

            {o.count > 1 && o.detail && <p className="mt-2 text-[0.75rem] leading-snug text-muted">{o.detail}</p>}
            {o.count === 1 && o.detail && <p className="mt-2 truncate text-[0.75rem] text-muted">{o.detail}</p>}

            <p className={`mt-3 text-[1.0625rem] font-bold leading-tight ${TONE[view.tone]}`}>{view.label}</p>
            {view.note && <p className="mt-0.5 text-[0.8125rem] text-muted">{view.note}</p>}

            {showSteps && (
              <ol className="mt-3 grid grid-cols-4 gap-1.5" aria-label={`${view.label}: step ${view.step + 1} of ${STEPS.length}`}>
                {STEPS.map((step, i) => (
                  <li key={step} className="flex flex-col gap-1.5">
                    <span className={`h-1 rounded-full transition-colors duration-500 ${i <= view.step ? (view.tone === "good" ? "bg-[#34c759]" : "bg-accent") : "bg-foreground/[0.1]"}`} />
                    <span className={`text-[0.6875rem] font-semibold ${i <= view.step ? "text-foreground" : "text-muted"}`}>{step}</span>
                  </li>
                ))}
              </ol>
            )}

            {t && (t.stage === "shipped" || t.stage === "delivered") && (t.number || t.url) && (
              <div className="mt-4 flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">{t.carrier ?? "Tracking"}</span>
                  {t.number && <span className="block select-all truncate text-[0.8125rem] font-medium tabular-nums">{t.number}</span>}
                </span>
                {t.url && (
                  <a
                    href={t.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => openTracking(e, t.url as string)}
                    className="flex-shrink-0 rounded-full bg-foreground px-4 py-2.5 text-[0.8125rem] font-semibold text-background active:opacity-80"
                  >
                    Track package
                  </a>
                )}
              </div>
            )}

            {view.tone === "bad" && (
              <p className="mt-1 text-[0.8125rem] text-muted">
                <Link href="/legal/support" className="font-semibold text-accent">
                  Contact support
                </Link>{" "}
                and we&apos;ll sort it out.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
