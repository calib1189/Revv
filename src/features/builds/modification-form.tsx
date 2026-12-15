"use client";

import { useActionState, useEffect, useId, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Callout } from "@/components/ui/callout";
import { PartPicker } from "@/features/builds/part-picker";
import type { BuildPart } from "@/lib/db/build-parts";
import type { Part } from "@/lib/db/parts";
import type { BuildPartFormState } from "@/features/builds/actions";

const initialState: BuildPartFormState = { error: null };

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
      className="flex flex-col gap-4"
    >
      {state.error && <Callout tone="danger">{state.error}</Callout>}

      <div>
        <Label htmlFor={id("rawName")}>Name</Label>
        <Input
          id={id("rawName")}
          name="rawName"
          placeholder="Apex EC-7 18x9.5 +35"
          defaultValue={buildPart?.raw_name ?? ""}
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor={id("category")}>Category</Label>
          <Input
            id={id("category")}
            name="category"
            placeholder="Wheels"
            defaultValue={buildPart?.category ?? ""}
          />
        </div>
        <div>
          <Label htmlFor={id("status")}>Status</Label>
          <select
            id={id("status")}
            name="status"
            defaultValue={buildPart?.status ?? "planned"}
            className="glass-inset h-12 w-full rounded-[14px] px-4 text-foreground transition-[box-shadow,border-color] focus:border-accent/70 focus:outline-none"
          >
            <option value="planned">Planned</option>
            <option value="ordered">Ordered</option>
            <option value="installed">Installed</option>
          </select>
        </div>
        <div>
          <Label htmlFor={id("price")}>Price ($)</Label>
          <Input
            id={id("price")}
            name="price"
            inputMode="decimal"
            defaultValue={centsToDollarsInput(buildPart?.price_cents ?? null)}
          />
        </div>
        <div>
          <Label htmlFor={id("installCost")}>Install cost ($)</Label>
          <Input
            id={id("installCost")}
            name="installCost"
            inputMode="decimal"
            defaultValue={centsToDollarsInput(
              buildPart?.install_cost_cents ?? null,
            )}
          />
        </div>
        <div className="col-span-2">
          <Label htmlFor={id("installedAt")}>Install date</Label>
          <Input
            id={id("installedAt")}
            name="installedAt"
            type="date"
            defaultValue={buildPart?.installed_at?.slice(0, 10) ?? ""}
          />
        </div>
      </div>

      <PartPicker initialPart={initialPart} inputId={id("partQuery")} />

      <div>
        <Label htmlFor={id("ownerAffiliateUrl")}>Your affiliate link (optional)</Label>
        <Input
          id={id("ownerAffiliateUrl")}
          name="ownerAffiliateUrl"
          type="url"
          placeholder="https://amzn.to/yourlink"
          defaultValue={buildPart?.owner_affiliate_url ?? ""}
        />
        <p className="mt-1.5 text-xs text-muted">
          Shown instead of SORZA&apos;s link, so the retailer pays you directly.
        </p>
      </div>

      <div>
        <Label htmlFor={id("notes")}>Notes</Label>
        <Textarea id={id("notes")} name="notes" rows={2} defaultValue={buildPart?.notes ?? ""} />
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
