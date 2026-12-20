"use client";

import { useSyncExternalStore } from "react";
import { addToBag, setBagQuantity, TEE_BAG_MAX, type BagItem } from "@/lib/merch/bag";

// The shirt bag lives on this device (localStorage), so it survives a
// reload or a trip to Stripe and back. Prices are never stored: the shop
// and checkout read them from the catalog.
const KEY = "sorza:tee-bag";
const EMPTY: BagItem[] = [];
const listeners = new Set<() => void>();
let cache: BagItem[] | null = null;

function isBagItem(v: unknown): v is BagItem {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.designId === "string" &&
    typeof o.fit === "string" &&
    typeof o.color === "string" &&
    typeof o.size === "string" &&
    typeof o.quantity === "number" &&
    Number.isInteger(o.quantity) &&
    o.quantity > 0 &&
    o.quantity <= TEE_BAG_MAX
  );
}

function read(): BagItem[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed) ? parsed.filter(isBagItem) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: BagItem[]) {
  cache = next;
  try {
    if (next.length === 0) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode or full storage: the bag still works until reload
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const teeBag = {
  add: (item: BagItem) => write(addToBag(read(), item)),
  setQuantity: (index: number, quantity: number) => write(setBagQuantity(read(), index, quantity)),
  clear: () => write(EMPTY),
};

/** The bag, kept in step across every component showing it. */
export function useTeeBag(): BagItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
