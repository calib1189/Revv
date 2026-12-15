"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { copyBuildAction } from "@/features/builds/copy-build-actions";
import { Button, buttonClassName } from "@/components/ui/button";
import { CheckIcon, DraftsIcon } from "@/components/ui/icons";
import type { Vehicle } from "@/lib/db/vehicles";

/** "Copy this build": a card inviting a visitor to start a draft build
 * on one of their own cars from this one's parts. Nothing touches their
 * active build until they review the draft (see copyBuildAction). */
export function CopyBuildButton({
  sourceVehicleId,
  myVehicles,
}: {
  sourceVehicleId: string;
  myVehicles: Vehicle[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [targetId, setTargetId] = useState(myVehicles[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <section className="glass-raised elev-1 rounded-[22px] p-4">
      <div className="flex items-start gap-3.5">
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[12px] bg-foreground/[0.07] text-foreground">
          <DraftsIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-[1rem] font-semibold tracking-[-0.01em]">Copy this build</p>
          <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted">
            Its parts list goes onto one of your cars as a draft. Nothing is
            saved until you review what fits.
          </p>
        </div>
      </div>

      {!isOpen ? (
        <Button
          type="button"
          variant="secondary"
          className="mt-4 h-11 w-full text-[0.9375rem] font-semibold"
          onClick={() => setIsOpen(true)}
        >
          Copy parts list
        </Button>
      ) : myVehicles.length === 0 ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-[16px] bg-foreground/[0.045] py-1.5 pl-4 pr-1.5">
          <p className="text-[0.875rem] text-muted">Add a car to copy onto.</p>
          <Link href="/garage/new" className={buttonClassName("primary", "h-10 px-4 py-0 text-[0.875rem] font-semibold")}>
            Add vehicle
          </Link>
        </div>
      ) : (
        <div className="animate-tab-content-in mt-4 flex flex-col gap-3">
          <p id="copy-onto-label" className="micro-label px-1 text-muted">
            Copy onto
          </p>
          <div
            role="radiogroup"
            aria-labelledby="copy-onto-label"
            className="-mt-1 overflow-hidden rounded-[16px] bg-foreground/[0.045] [&>*+*]:border-t [&>*+*]:border-border"
          >
            {myVehicles.map((v) => {
              const checked = v.id === targetId;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => setTargetId(v.id)}
                  className="flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors active:bg-foreground/[0.06]"
                >
                  <span className="min-w-0 flex-1 truncate text-[0.9375rem]">
                    {v.nickname || `${v.year} ${v.make} ${v.model}`}
                  </span>
                  <span
                    aria-hidden
                    className={`flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full ${
                      checked ? "bg-accent text-accent-foreground" : "border-[1.5px] border-foreground/25"
                    }`}
                  >
                    {checked && <CheckIcon className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
          {error && (
            <p role="alert" className="px-1 text-[0.8125rem] text-danger">
              {error}
            </p>
          )}
          <div className="flex gap-2.5">
            <Button
              type="button"
              variant="secondary"
              className="h-11 flex-1 text-[0.9375rem] font-semibold"
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isPending || !targetId}
              className="h-11 flex-1 text-[0.9375rem] font-semibold"
              onClick={() =>
                startTransition(async () => {
                  setError(null);
                  try {
                    const result = await copyBuildAction(sourceVehicleId, targetId);
                    if (result?.error) setError(result.error);
                  } catch (err) {
                    // Success redirects to the review screen; let that
                    // through untouched.
                    if (String((err as { digest?: unknown })?.digest ?? "").startsWith("NEXT_REDIRECT")) throw err;
                    // A dropped connection used to throw out of the
                    // transition with nothing on screen.
                    setError("Couldn't copy that build. Check your connection and try again.");
                  }
                })
              }
            >
              {isPending ? "Copying…" : "Copy as draft"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
