"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { POINT_PACKS, formatUsd, type PointPack } from "@/lib/points/packs";
import {
  appStorePrices,
  buyWithApple,
  finishAppleTransaction,
  storeEnvironment,
  unfinishedAppleTransactions,
  type StoreEnvironment,
} from "@/lib/native/points-store";
import {
  confirmApplePurchaseAction,
  confirmGooglePurchaseAction,
  googlePlayPacksReadyAction,
  startPointsCheckoutAction,
} from "@/features/store/points-actions";
import { buyWithGoogle, playBillingAvailable, playPrices, unconsumedGooglePurchases } from "@/lib/native/play-billing";
import { Sheet } from "@/components/ui/sheet";
import { PointsIcon } from "@/components/ui/points-icon";
import Link from "next/link";
import { ChevronRightIcon, PlusIcon } from "@/components/ui/icons";

type Message = { tone: "ok" | "error"; text: string };

/**
 * The store's wallet: a points pill beside the page title, and (once
 * points packs are switched on) a "Get points" sheet with the packs. Stripe on the web, Apple's
 * in-app purchase in the iPhone app, Google Play Billing in the Android
 * app (each store requires its own billing there for points).
 * Points only buy cosmetics, every one of which can be earned for free.
 */
export function PointsWallet({
  balance,
  userId,
  packsEnabled,
  open,
  onOpenChange,
  title,
  trailing,
  earnHref,
}: {
  /** The page title, above the wallet. */
  title?: ReactNode;
  /** Beside the title (the orders button). */
  trailing?: ReactNode;
  /** Where Coins are earned free, as a row under the balance. */
  earnHref?: string;
  balance: number;
  userId: string;
  packsEnabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [env, setEnv] = useState<StoreEnvironment | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  // The Android app sells packs only once it can reach Play Billing and the
  // server can check purchases with Google.
  const [androidReady, setAndroidReady] = useState(false);
  const [message, setMessage] = useState<Message | null>(
    params.get("points") === "added" ? { tone: "ok", text: "Thanks! Your Coins show up in a moment." } : null,
  );
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!packsEnabled) return;
    let cancelled = false;
    void (async () => {
      const found = await storeEnvironment();
      if (cancelled) return;
      setEnv(found);
      if (found === "android-app") {
        const [billing, server] = await Promise.all([playBillingAvailable(), googlePlayPacksReadyAction().catch(() => false)]);
        if (cancelled || !billing || !server) return;
        setAndroidReady(true);
        playPrices(POINT_PACKS.map((p) => p.id))
          .then((p) => !cancelled && setPrices(p))
          .catch(() => undefined);
        // Purchases Google completed that were never confirmed here.
        const owed = await unconsumedGooglePurchases();
        for (const purchase of owed) await confirmGooglePurchaseAction(purchase.itemId, purchase.purchaseToken);
        if (owed.length && !cancelled) router.refresh();
        return;
      }
      if (found !== "app") return;
      appStorePrices(POINT_PACKS.map((p) => p.appleProductId))
        .then((p) => !cancelled && setPrices(p))
        .catch(() => undefined);
      // A purchase Apple completed but SORZA never confirmed (the app
      // closed mid-way, no signal): add those points now.
      const pending = await unfinishedAppleTransactions().catch(() => [] as string[]);
      for (const id of pending) {
        const result = await confirmApplePurchaseAction(id);
        // In the background: telling Apple "done" can be slow, and the
        // points are already in. A repeat is harmless (credited once).
        if (result.ok) void finishAppleTransaction(id).catch(() => undefined);
      }
      if (pending.length && !cancelled) router.refresh();
    })();
    return () => {
      cancelled = true;
    };
  }, [packsEnabled, router]);

  async function buy(pack: PointPack) {
    setMessage(null);
    setBusy(pack.id);
    // Leaving for Stripe: the packs stay disabled until the page goes.
    let leaving = false;
    try {
      if (env === "android-app") {
        const result = await buyWithGoogle(pack.id);
        if (result.status !== "purchased") return;
        const confirmed = await confirmGooglePurchaseAction(pack.id, result.purchaseToken);
        if (!confirmed.ok) {
          setMessage({ tone: "error", text: confirmed.error });
          return;
        }
        setMessage({ tone: "ok", text: `+${confirmed.points.toLocaleString()} Coins added` });
        onOpenChange(false);
        startTransition(() => router.refresh());
      } else if (env === "app") {
        const result = await buyWithApple(pack.appleProductId, userId);
        if (result.status === "pending") {
          setMessage({ tone: "ok", text: "Waiting for approval. The Coins arrive once it goes through." });
          onOpenChange(false);
          return;
        }
        if (result.status !== "purchased" || !result.transactionId) return;
        const confirmed = await confirmApplePurchaseAction(result.transactionId);
        if (!confirmed.ok) {
          setMessage({ tone: "error", text: confirmed.error });
          return;
        }
        setMessage({ tone: "ok", text: `+${confirmed.points.toLocaleString()} Coins added` });
        onOpenChange(false);
        void finishAppleTransaction(result.transactionId).catch(() => undefined);
        startTransition(() => router.refresh());
      } else {
        const result = await startPointsCheckoutAction(pack.id);
        if (!result.ok) {
          setMessage({ tone: "error", text: result.error });
          return;
        }
        leaving = true;
        window.location.assign(result.url);
      }
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "That didn't go through. Try again." });
    } finally {
      if (!leaving) setBusy(null);
    }
  }

  const canBuy = packsEnabled && env !== null && (env !== "android-app" || androidReady);

  const balanceLabel = `${balance.toLocaleString("en-US")} SORZA Coins`;

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          {title}
          {trailing}
        </div>
        {/* The wallet: the balance, the one way to top it up, and the free
            way to earn more, grouped like a settings list. */}
        <div className="overflow-hidden rounded-[20px] bg-surface ring-1 ring-border">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <PointsIcon large className="h-11 w-11" />
            <p className="min-w-0 flex-1" aria-label={balanceLabel}>
              <span className="numeral block text-[1.75rem] font-bold leading-none tracking-[-0.03em]" aria-hidden>
                {balance.toLocaleString("en-US")}
              </span>
              <span className="mt-1 block text-[0.75rem] font-medium text-muted" aria-hidden>
                SORZA Coins
              </span>
            </p>
            {canBuy && (
              <button
                type="button"
                onClick={() => onOpenChange(true)}
                aria-label={`${balanceLabel}. Get SORZA Coins`}
                className="pressable flex h-11 flex-shrink-0 items-center gap-1.5 rounded-full bg-accent pl-3.5 pr-4 text-[0.875rem] font-semibold text-accent-foreground"
              >
                <PlusIcon className="h-4 w-4" />
                Get Coins
              </button>
            )}
          </div>
          {earnHref && (
            <Link
              href={earnHref}
              className="flex min-h-11 items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-[0.8125rem] text-muted transition-colors hover:text-foreground active:bg-foreground/[0.04]"
            >
              <span>
                Earn Coins free in <span className="font-semibold text-foreground">Sorza Daily</span>
              </span>
              <ChevronRightIcon className="h-4 w-4 flex-shrink-0" />
            </Link>
          )}
        </div>
        {message && (
          <p
            role="status"
            className={`rounded-[14px] px-3.5 py-2.5 text-[0.875rem] font-semibold ${
              message.tone === "error" ? "bg-danger/15 text-[#ff8a80]" : "bg-accent/15 text-accent"
            }`}
          >
            {message.text}
          </p>
        )}
      </div>

      {canBuy && (
        <Sheet open={open} onClose={() => onOpenChange(false)} title="Get SORZA Coins">
          {env === "old-app" ? (
            <p className="py-2 text-[0.9375rem] leading-relaxed text-muted">Update SORZA from the App Store to buy SORZA Coins in the app.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <ul className="grid grid-cols-2 gap-2.5">
                {POINT_PACKS.map((pack) => {
                  const price = env === "app" ? prices[pack.appleProductId] : env === "android-app" ? (prices[pack.id] ?? formatUsd(pack.priceCents)) : formatUsd(pack.priceCents);
                  return (
                    <li key={pack.id}>
                      <button
                        type="button"
                        disabled={busy !== null || !price}
                        onClick={() => void buy(pack)}
                        aria-label={`${pack.points.toLocaleString()} SORZA Coins${pack.bonus ? `, ${pack.bonus}` : ""}, ${price ?? "loading price"}`}
                        className="pressable flex h-full w-full flex-col items-start rounded-[20px] bg-foreground/[0.05] p-3.5 text-left ring-1 ring-border disabled:opacity-60"
                      >
                        <PointsIcon className="h-8 w-8" />
                        <span className="numeral mt-3 block text-[1.625rem] font-bold leading-none tracking-[-0.03em]">
                          {pack.points.toLocaleString()}
                        </span>
                        <span className="mt-1 block text-[0.75rem] text-muted">SORZA Coins</span>
                        {/* Always a line, so every pack's price sits level. */}
                        <span className="mt-0.5 block min-h-[1.125rem] text-[0.75rem] font-semibold text-success">{pack.bonus ?? ""}</span>
                        <span className="numeral mt-3 flex h-10 w-full items-center justify-center rounded-full bg-foreground text-[0.9375rem] font-semibold text-background">
                          {busy === pack.id ? "…" : (price ?? "…")}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {message?.tone === "error" && <p className="text-[0.8125rem] text-danger">{message.text}</p>}
              <p className="text-[0.8125rem] leading-relaxed text-muted">
                SORZA Coins buy cosmetics. Everything in the store can also be earned free from Daily, achievements and
                challenges.
              </p>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
