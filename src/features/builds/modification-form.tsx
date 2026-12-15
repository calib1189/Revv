"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { PartPicker } from "@/features/builds/part-picker";
import {
  InsetField,
  InsetGroup,
  InsetMoneyField,
  InsetTextarea,
} from "@/features/builds/inset-form";
import type { BuildPart } from "@/lib/db/build-parts";
import type { Part } from "@/lib/db/parts";
import type { BuildPartFormState } from "@/features/builds/actions";

const initialState: BuildPartFormState = { error: null };

const STATUS_OPTIONS: { value: BuildPart["status"]; label: string }[] = [
  { value: "installed", label: "Installed" },
  { value: "ordered", label: "Ordered" },
  { value: "planned", label: "Planned" },
];

function centsToDollarsInput(cents: number | null): string {
  if (cents == null) return "";
  return (cents / 100).toString();
}

interface ModificationFormProps {
  action: (
    prevState: BuildPartFormState,
    formData: FormData,
  ) => Promise<BuildPartFormState>;
  buildPart?: BuildPart;
  initialPart?: Part | null;
  submitLabel: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function ModificationForm({
  action,
  buildPart,
  initialPart,
  submitLabel,
  onSuccess,
  onCancel,
}: ModificationFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [, startTransition] = useTransition();
  const wasPending = useRef(false);
  const [status, setStatus] = useState<BuildPart["status"]>(buildPart?.status ?? "planned");
  // The add form and any number of edit forms can be open at once on the
  // same page, so every field id is scoped to this form: fixed ids sent
  // a tap on one form's label into another form's field.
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
          label="Name"
          id={id("rawName")}
          name="rawName"
          placeholder="Apex EC-7 18x9.5 +35"
          autoCapitalize="words"
          enterKeyHint="next"
          defaultValue={buildPart?.raw_name ?? ""}
          required
        />
        <InsetField
          label="Category"
          id={id("category")}
          name="category"
          placeholder="Wheels"
          autoCapitalize="words"
          enterKeyHint="next"
          defaultValue={buildPart?.category ?? ""}
        />
      </InsetGroup>

      <div>
        <p id={id("statusLabel")} className="micro-label mb-2 px-1 text-muted">
          Status
        </p>
        <input type="hidden" name="status" value={status} />
        <div aria-labelledby={id("statusLabel")}>
          <SegmentedControl options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        </div>
      </div>

      <InsetGroup title="Cost">
        <InsetMoneyField
          label="Price"
          id={id("price")}
          name="price"
          placeholder="0"
          defaultValue={centsToDollarsInput(buildPart?.price_cents ?? null)}
        />
        <InsetMoneyField
          label="Install"
          id={id("installCost")}
          name="installCost"
          placeholder="0"
          aria-label="Install cost"
          defaultValue={centsToDollarsInput(buildPart?.install_cost_cents ?? null)}
        />
        <InsetField
          label="Installed on"
          id={id("installedAt")}
          name="installedAt"
          type="date"
          defaultValue={buildPart?.installed_at?.slice(0, 10) ?? ""}
        />
      </InsetGroup>

      <PartPicker initialPart={initialPart} inputId={id("partQuery")} />

      <InsetGroup title="Details" footer="Your affiliate link shows instead of SORZA's, so the retailer pays you directly.">
        <InsetField
          label="Affiliate link"
          id={id("ownerAffiliateUrl")}
          name="ownerAffiliateUrl"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Optional"
          defaultValue={buildPart?.owner_affiliate_url ?? ""}
        />
        <InsetTextarea
          id={id("notes")}
          name="notes"
          rows={2}
          aria-label="Notes"
          placeholder="Notes: how it drives, install tips"
          defaultValue={buildPart?.notes ?? ""}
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
