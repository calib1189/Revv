"use client";

import { useActionState, useEffect, useId, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { InsetField, InsetGroup, InsetMoneyField, InsetTextarea } from "@/features/builds/inset-form";
import type { MaintenanceRecord } from "@/lib/db/maintenance";
import type { MaintenanceFormState } from "@/features/maintenance/actions";

const initialState: MaintenanceFormState = { error: null };

function centsToDollarsInput(cents: number | null): string {
  if (cents == null) return "";
  return (cents / 100).toString();
}

export function MaintenanceForm({
  action,
  record,
  submitLabel,
  onSuccess,
  onCancel,
}: {
  action: (
    prevState: MaintenanceFormState,
    formData: FormData,
  ) => Promise<MaintenanceFormState>;
  record?: MaintenanceRecord;
  submitLabel: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [, startTransition] = useTransition();
  const wasPending = useRef(false);
  // An add form and edit forms can be open together: ids are per form.
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  useEffect(() => {
    if (wasPending.current && !isPending && !state.error) {
      onSuccess?.();
    }
    wasPending.current = isPending;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPending, state.error]);

  return (
    <form
      onSubmit={(e) => {
        // Submitted by hand rather than through <form action>: React
        // clears a form's fields after every action, so a server error
        // ("Couldn't save…") used to wipe everything just typed.
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex flex-col gap-5"
    >
      {state.error && <Callout tone="danger">{state.error}</Callout>}

      <InsetGroup>
        <InsetField
          label="Service"
          id={id("kind")}
          name="kind"
          placeholder="Oil change"
          autoCapitalize="sentences"
          enterKeyHint="next"
          defaultValue={record?.kind ?? ""}
          required
        />
        <InsetField
          label="Date"
          id={id("performedAt")}
          name="performedAt"
          type="date"
          defaultValue={record?.performed_at ?? ""}
          required
        />
        <InsetField
          label="Mileage"
          id={id("mileage")}
          name="mileage"
          inputMode="numeric"
          placeholder="Odometer, miles"
          className="numeral font-medium"
          defaultValue={record?.mileage ?? ""}
        />
        <InsetMoneyField
          label="Cost"
          id={id("cost")}
          name="cost"
          placeholder="0"
          defaultValue={centsToDollarsInput(record?.cost_cents ?? null)}
        />
      </InsetGroup>

      <InsetGroup>
        <InsetTextarea
          id={id("notes")}
          name="notes"
          rows={2}
          aria-label="Notes"
          placeholder="Notes: parts used, shop, what's next"
          defaultValue={record?.notes ?? ""}
        />
      </InsetGroup>

      <div className="flex gap-2.5">
        {onCancel && (
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={isPending}
            className="h-12 flex-1 text-[0.9375rem] font-semibold"
          >
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isPending} className="h-12 flex-1 text-[0.9375rem] font-semibold">
          {isPending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
