import Link from "next/link";
import { ProductCard } from "@/features/builds/product-card";
import { FormSubmitButton } from "@/features/builds/form-submit-button";
import { EmptyState } from "@/components/ui/empty-state";
import { InfoIcon, ChevronRightIcon } from "@/components/ui/icons";
import { formatCents } from "@/lib/format/money";
import type { BuildPart } from "@/lib/db/build-parts";
import type { Part } from "@/lib/db/parts";

type FormAction = (formData: FormData) => void | Promise<void>;

/** The copied-build review screen's body: what differs between the two
 * cars, the draft's mods as a spec list the owner can trim, and the one
 * decision (make it the active build, or discard it). Presentational:
 * the route loads the data and binds the actions. */
export function DraftReview({
  buildParts,
  partsById,
  differences,
  totalCents,
  acceptAction,
  discardAction,
  removeActionFor,
}: {
  buildParts: BuildPart[];
  partsById: Map<string, Part>;
  /** Plain field differences between the source car and this one. */
  differences: string[];
  totalCents: number;
  acceptAction: FormAction;
  discardAction: FormAction;
  removeActionFor: (buildPartId: string) => FormAction;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-stretch gap-5 px-1">
        <div>
          <p className="numeral text-[2.25rem] leading-none tracking-[-0.03em]">{buildParts.length}</p>
          <p className="micro-label mt-2 text-muted">{buildParts.length === 1 ? "Mod" : "Mods"}</p>
        </div>
        <div className="w-px bg-border" />
        <div className="min-w-0">
          <p className="numeral truncate text-[2.25rem] leading-none tracking-[-0.03em]">{formatCents(totalCents)}</p>
          <p className="micro-label mt-2 text-muted">Parts total</p>
        </div>
      </div>

      {differences.length > 0 && (
        <section className="glass-raised elev-1 overflow-hidden rounded-[22px]" aria-label="Compatibility">
          <div className="flex gap-3 p-4">
            <InfoIcon aria-hidden className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent" />
            <div className="min-w-0">
              <p className="text-[0.9375rem] font-semibold">Check fitment before installing</p>
              <ul className="mt-1.5 flex flex-col gap-1 text-[0.8125rem] leading-snug text-muted">
                {differences.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          </div>
          <Link
            href="/tools/fitment"
            className="flex min-h-12 items-center justify-between gap-3 border-t border-border px-4 text-[0.9375rem] font-medium transition-colors active:bg-foreground/[0.06]"
          >
            Open the fitment calculator
            <ChevronRightIcon className="h-4 w-4 text-muted/60" />
          </Link>
        </section>
      )}

      {buildParts.length === 0 ? (
        <EmptyState
          card
          title="No mods left in this draft"
          body="Accepting will give you an empty active build."
        />
      ) : (
        <section>
          <h2 className="micro-label mb-2 px-1 text-muted">Parts list</h2>
          <ul className="glass-raised elev-1 overflow-hidden rounded-[22px] [&>li+li]:before:absolute [&>li+li]:before:left-4 [&>li+li]:before:right-0 [&>li+li]:before:top-0 [&>li+li]:before:h-px [&>li+li]:before:bg-border [&>li+li]:before:content-['']">
            {buildParts.map((part) => {
              const linkedPart = part.part_id ? partsById.get(part.part_id) : null;
              return (
                <li key={part.id} className="relative py-3.5 pl-4 pr-2">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 pt-0.5">
                      {part.category && <p className="micro-label truncate text-muted">{part.category}</p>}
                      <p className="mt-0.5 break-words text-[0.9375rem] font-semibold leading-snug">{part.raw_name}</p>
                    </div>
                    {part.price_cents != null && (
                      <span className="numeral flex-shrink-0 pt-0.5 text-[0.9375rem]">
                        {formatCents(part.price_cents)}
                      </span>
                    )}
                    <form action={removeActionFor(part.id)} className="flex-shrink-0">
                      <FormSubmitButton
                        pendingLabel="Removing…"
                        className="-my-2 h-11 rounded-full px-2.5 text-[0.8125rem] font-medium text-muted transition-opacity hover:text-danger active:opacity-55"
                      >
                        Remove
                      </FormSubmitButton>
                    </form>
                  </div>
                  {linkedPart && (
                    <div className="mt-2.5 pr-2">
                      <ProductCard part={linkedPart} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-1.5">
        <form action={acceptAction}>
          <FormSubmitButton
            pendingLabel="Saving…"
            className="pressable h-[52px] w-full rounded-full bg-accent text-[1.0625rem] font-semibold text-accent-foreground shadow-[inset_0_1px_0_0_rgb(255_255_255_/_0.22)]"
          >
            Make this my active build
          </FormSubmitButton>
        </form>
        <form action={discardAction}>
          <FormSubmitButton
            pendingLabel="Discarding…"
            className="h-12 w-full rounded-full text-[0.9375rem] font-medium text-muted transition-opacity active:opacity-55"
          >
            Discard draft
          </FormSubmitButton>
        </form>
      </div>
    </div>
  );
}
