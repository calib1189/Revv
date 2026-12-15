"use client";

import { useActionState, useEffect, useId, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Callout } from "@/components/ui/callout";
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
      className="flex flex-col gap-4"
    >
      {state.error && <Callout tone="danger">{state.error}</Callout>}

      <div>
        <Label htmlFor={id("kind")}>Service</Label>
        <Input
          id={id("kind")}
          name="kind"
          placeholder="Oil change"
          defaultValue={record?.kind ?? ""}
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor={id("performedAt")}>Date</Label>
          <Input
            id={id("performedAt")}
            name="performedAt"
            type="date"
            defaultValue={record?.performed_at ?? ""}
            required
          />
        </div>
        <div>
          <Label htmlFor={id("mileage")}>Mileage</Label>
          <Input
            id={id("mileage")}
            name="mileage"
            inputMode="numeric"
            placeholder="Miles"
            defaultValue={record?.mileage ?? ""}
          />
        </div>
        <div className="col-span-2">
          <Label htmlFor={id("cost")}>Cost ($)</Label>
          <Input
            id={id("cost")}
            name="cost"
            inputMode="decimal"
            defaultValue={centsToDollarsInput(record?.cost_cents ?? null)}
          />
        </div>
      </div>

      <div>
        <Label htmlFor={id("notes")}>Notes</Label>
        <Textarea id={id("notes")} name="notes" rows={2} defaultValue={record?.notes ?? ""} />
      </div>

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={isPending} className="h-11 px-6 font-semibold">
          {isPending ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="h-11 rounded-full px-4 text-[0.875rem] font-medium text-muted hover:text-foreground disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
