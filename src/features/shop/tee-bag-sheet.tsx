"use client";

import { openCheckout } from "@/lib/native/open-checkout";
import { useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { CloseIcon, PlusIcon } from "@/components/ui/icons";
import { startTeeBagCheckoutAction } from "@/features/merch/actions";
import { teeBag, useTeeBag } from "@/features/shop/use-tee-bag";
import { bagCount, bagSubtotalCents, TEE_BAG_MAX } from "@/lib/merch/bag";
import { isTeeColor, isTeeFit, teeById, teeOrderLine, teePhotos3d, TEE_BLANKS, TEE_COLOR_INFO } from "@/lib/merch/products";
import { formatUsd } from "@/lib/points/packs";

/** The shirt bag: every tee picked so far, quantities, the total, and one
 * checkout for all of it. */
export function TeeBagSheet({ open, onClose, onBrowse }: { open: boolean; onClose: () => void; onBrowse: () => void }) {
  const bag = useTeeBag();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = bagCount(bag);
  const subtotal = bagSubtotalCents(bag);
  // A line that stopped being sold (a drop that ended) blocks checkout
  // until it's removed; the server refuses it anyway.
  const unavailable = bag.some((item) => !teeOrderLine(item.designId, item.size, item.color, undefined, item.fit));

  async function checkout() {
    setBusy(true);
    setError(null);
    const result = await startTeeBagCheckoutAction(bag).catch(() => null);
    if (!result?.ok) {
      setError(result?.error ?? "Couldn't start checkout. Check your connection and try again.");
      setBusy(false);
      return;
    }
    // On the website it stays busy on purpose: the page is leaving for
    // Stripe, and a second tap would start a second order. In the app the
    // checkout opens over the page, which stays. The bag empties once the
    // order comes back placed.
    if ((await openCheckout(result.url).catch(() => "sheet")) === "sheet") setBusy(false);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Your bag">
      {count === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <p className="text-[1.0625rem] font-semibold">Your bag is empty</p>
          <p className="max-w-[16rem] text-[0.875rem] text-muted">Pick a tee, a fit and a size, then add it here. Up to {TEE_BAG_MAX} shirts in one order.</p>
          <button
            type="button"
            onClick={onBrowse}
            className="pressable mt-3 rounded-full bg-foreground px-5 py-2.5 text-[0.875rem] font-semibold text-background"
          >
            Shop tees
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <ul className="flex flex-col divide-y divide-border">
            {bag.map((item, i) => {
              const design = teeById(item.designId);
              const line = teeOrderLine(item.designId, item.size, item.color, undefined, item.fit);
              const fit = isTeeFit(item.fit) ? item.fit : "mens";
              const color = isTeeColor(item.color) ? item.color : "black";
              const photo = design ? teePhotos3d(design.id, color, fit).back : null;
              const atCap = count >= TEE_BAG_MAX;
              return (
                <li key={`${item.designId}-${item.fit}-${item.color}-${item.size}`} className="flex gap-3.5 py-3.5 first:pt-0">
                  <div className="h-[88px] w-[76px] flex-shrink-0 overflow-hidden rounded-[16px] bg-[radial-gradient(70%_60%_at_50%_40%,#5a5a64,#1e1e23_75%)] p-1.5">
                    {photo && (
                      // eslint-disable-next-line @next/next/no-img-element -- transparent cut-out
                      <img src={photo} alt="" draggable={false} className="h-full w-full object-contain" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-[0.9375rem] font-semibold">{design?.name ?? "SORZA tee"}</p>
                      <button
                        type="button"
                        onClick={() => teeBag.setQuantity(i, 0)}
                        aria-label={`Remove ${design?.name ?? "shirt"}, size ${item.size}`}
                        className="pressable -mr-1.5 -mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-muted hover:text-foreground"
                      >
                        <CloseIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-[0.8125rem] text-muted">
                      {TEE_COLOR_INFO[color].label} · {TEE_BLANKS[fit].label} · {item.size}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-full bg-foreground/[0.06]">
                        <button
                          type="button"
                          onClick={() => teeBag.setQuantity(i, item.quantity - 1)}
                          aria-label="One fewer"
                          className="pressable flex h-8 w-9 items-center justify-center text-[1.125rem] leading-none"
                        >
                          <span aria-hidden className="block h-[1.5px] w-3 rounded-full bg-current" />
                        </button>
                        <span className="numeral w-5 text-center text-[0.875rem] font-semibold" aria-label={`Quantity ${item.quantity}`}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => teeBag.setQuantity(i, item.quantity + 1)}
                          disabled={atCap || !line}
                          aria-label="One more"
                          className="pressable flex h-8 w-9 items-center justify-center disabled:opacity-35"
                        >
                          <PlusIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {line ? (
                        <p className="numeral text-[0.9375rem] font-semibold">{formatUsd(line.priceCents * item.quantity)}</p>
                      ) : (
                        <p className="text-[0.8125rem] font-medium text-danger">No longer available</p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-1.5 rounded-[18px] bg-foreground/[0.04] px-4 py-3.5 ring-1 ring-border">
            <div className="flex justify-between text-[0.875rem] text-muted">
              <span>
                {count} {count === 1 ? "shirt" : "shirts"}
              </span>
              <span className="numeral">{formatUsd(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[0.875rem] text-muted">
              <span>US shipping</span>
              <span>Free</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-border pt-2.5 text-[1rem] font-bold">
              <span>Total</span>
              <span className="numeral">{formatUsd(subtotal)}</span>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => void checkout()}
              disabled={busy || unavailable}
              className="pressable h-[52px] w-full rounded-full bg-accent text-[1rem] font-semibold text-accent-foreground disabled:opacity-55"
            >
              {busy ? "Opening checkout…" : unavailable ? "Remove unavailable items" : `Checkout · ${formatUsd(subtotal)}`}
            </button>
            <p className="mt-2 text-center text-[0.75rem] text-muted">
              Printed to order and shipped together · Up to {TEE_BAG_MAX} per order
            </p>
            {error && <p className="mt-2 text-center text-[0.8125rem] text-danger">{error}</p>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
