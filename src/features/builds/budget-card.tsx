"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { updateBudgetAction, type BudgetFormState } from "@/features/builds/actions";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { formatCents } from "@/lib/format/money";
import type { BudgetSummary } from "@/lib/builds/budget";

const initialState: BudgetFormState = { error: null };

/** One legend entry under the meter: a swatch, a quiet label, the
 * figure in tabular numerals. */
function LegendItem({ swatch, label, cents }: { swatch: string; label: string; cents: number }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-[0.75rem] text-muted">
        <span aria-hidden className={`h-2 w-2 flex-shrink-0 rounded-full ${swatch}`} />
        {label}
      </p>
      <p className="numeral mt-0.5 truncate text-[0.9375rem]">{formatCents(cents)}</p>
    </div>
  );
}

export function BudgetCard({
  summary,
  vehicleId,
  isOwner,
}: {
  summary: BudgetSummary;
  vehicleId: string;
  isOwner: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const action = updateBudgetAction.bind(null, vehicleId);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [, startTransition] = useTransition();
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !isPending && !state.error) {
      setIsEditing(false);
    }
    wasPending.current = isPending;
  }, [isPending, state.error]);

  if (isEditing) {
    return (
      <div className="glass-raised elev-1 rounded-[22px] p-4">
        <form
          onSubmit={(e) => {
            // By hand, not <form action>: React clears fields after an
            // action, which wiped the budget on a server error.
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            startTransition(() => formAction(formData));
          }}
          className="flex flex-col gap-3"
        >
          {state.error && <Callout tone="danger">{state.error}</Callout>}
          <label htmlFor="budget" className="micro-label px-1 text-muted">
            Build budget
          </label>
          <div className="glass-inset flex h-14 items-center rounded-[14px] px-4 focus-within:border-accent/70">
            <span aria-hidden className="numeral mr-1 text-[1.375rem] text-muted">
              $
            </span>
            <input
              id="budget"
              name="budget"
              inputMode="decimal"
              enterKeyHint="done"
              autoFocus
              placeholder="5,000"
              defaultValue={summary.budgetCents != null ? (summary.budgetCents / 100).toString() : ""}
              className="numeral min-w-0 flex-1 bg-transparent text-[1.375rem] text-foreground placeholder:text-muted/50 focus:outline-none"
            />
          </div>
          <div className="flex gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsEditing(false)}
              disabled={isPending}
              className="h-11 flex-1 font-semibold"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="h-11 flex-1 font-semibold">
              {isPending ? "Saving…" : "Save budget"}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  const budget = summary.budgetCents;
  const overBudget = summary.remainingCents != null && summary.remainingCents < 0;
  // The meter's two fills, as fractions of the budget: what's been
  // bought, then what's planned on top of it, clipped to the track.
  const spentFrac = budget ? Math.min(summary.spentCents / budget, 1) : 0;
  const plannedFrac = budget ? Math.min(summary.plannedCents / budget, 1 - spentFrac) : 0;

  return (
    <section className="glass-raised elev-1 rounded-[22px] p-5" aria-label="Build budget">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="micro-label text-muted">{isOwner ? "Spent on the build" : "Total invested"}</p>
          <p className="numeral mt-1.5 text-[2.5rem] leading-none tracking-[-0.035em]">
            {formatCents(summary.spentCents)}
          </p>
          {budget != null && (
            <p className={`mt-2 text-[0.8125rem] ${overBudget ? "font-medium text-danger" : "text-muted"}`}>
              {overBudget
                ? `${formatCents(-summary.remainingCents!)} over the ${formatCents(budget)} budget`
                : `of a ${formatCents(budget)} budget`}
            </p>
          )}
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="-mr-2 -mt-2 flex h-11 flex-shrink-0 items-center rounded-full px-3 text-[0.875rem] font-semibold text-accent transition-opacity active:opacity-55"
          >
            {budget != null ? "Edit" : "Set budget"}
          </button>
        )}
      </div>

      {budget != null && (
        <>
          <div
            role="meter"
            aria-label="Budget used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(Math.min(summary.percentUsed ?? 0, 100))}
            aria-valuetext={`${Math.round(summary.percentUsed ?? 0)}% of budget spent`}
            className="mt-5 flex h-2 overflow-hidden rounded-full bg-foreground/[0.08]"
          >
            <div
              className={`h-full ${overBudget ? "bg-danger" : "bg-accent"}`}
              style={{ width: `${spentFrac * 100}%` }}
            />
            {plannedFrac > 0 && (
              <div
                className="h-full border-l-2 border-[var(--surface-raised)] bg-foreground/35"
                style={{ width: `${plannedFrac * 100}%` }}
              />
            )}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <LegendItem swatch={overBudget ? "bg-danger" : "bg-accent"} label="Spent" cents={summary.spentCents} />
            <LegendItem swatch="bg-foreground/35" label="Planned" cents={summary.plannedCents} />
            <LegendItem
              swatch="bg-foreground/[0.12]"
              label={overBudget ? "Over" : "Left"}
              cents={Math.abs(summary.remainingCents!)}
            />
          </div>
        </>
      )}

      {/* No budget: the planned figure still has a home. A visitor with
          nothing planned sees just the total. */}
      {budget == null && (summary.plannedCents > 0 || isOwner) && (
        <p className="mt-3 border-t border-border pt-3 text-[0.8125rem] text-muted">
          {summary.plannedCents > 0 ? (
            <>
              Plus <span className="numeral text-foreground">{formatCents(summary.plannedCents)}</span> planned but not
              yet ordered.
            </>
          ) : (
            "Set a budget to track spending against it."
          )}
        </p>
      )}
    </section>
  );
}
