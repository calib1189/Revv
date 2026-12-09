"use client";

import { useActionState, useState } from "react";
import { addCreatorAction, addLedgerEntryAction, type CreatorFormState } from "@/features/creators/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initial: CreatorFormState = { error: null, done: null };

function FormMessage({ state }: { state: CreatorFormState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-[0.8125rem] font-medium text-danger">
        {state.error}
      </p>
    );
  }
  if (state.done) return <p className="text-[0.8125rem] font-medium text-success">{state.done}</p>;
  return null;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[0.8125rem] font-medium">{label}</span>
      {children}
      {hint && <span className="text-[0.75rem] leading-snug text-muted">{hint}</span>}
    </label>
  );
}

/** Put a creator on a revenue-share deal. Defaults are the founding
 * creator terms (15% of referral spend for 12 months, 20% of
 * sponsorships they bring, 50/50 on a merch drop). */
export function AddCreatorForm() {
  const [state, formAction, isPending] = useActionState(addCreatorAction, initial);
  return (
    <form action={formAction} className="glass-raised elev-1 flex flex-col gap-4 rounded-[22px] p-4">
      <h2 className="text-[1.0625rem] font-semibold">Add a creator</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="SORZA username">
          <Input name="username" placeholder="@username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
        </Field>
        <Field label="Invite code (optional)" hint="For a link like sorza.net/download?ref=sixgarage. Their username works too.">
          <Input name="refCode" placeholder="sixgarage" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Field>
        <Field label="Share of referral spend (%)">
          <Input name="referralShare" defaultValue="15" inputMode="decimal" required />
        </Field>
        <Field label="For how many months after each signup">
          <Input name="months" defaultValue="12" inputMode="numeric" required />
        </Field>
        <Field label="Share of sponsorships they bring (%)">
          <Input name="sponsorshipShare" defaultValue="20" inputMode="decimal" required />
        </Field>
        <Field label="Share of merch drop profit (%)">
          <Input name="merchShare" defaultValue="50" inputMode="decimal" required />
        </Field>
      </div>
      <Field label="Notes (optional)">
        <Input name="notes" placeholder="What was agreed, where" />
      </Field>
      <FormMessage state={state} />
      <Button type="submit" disabled={isPending} className="h-11 self-start px-5 font-semibold">
        {isPending ? "Adding…" : "Add creator"}
      </Button>
    </form>
  );
}

/** Record a credit (merch split, sponsorship share) or a payout sent. */
export function LedgerEntryForm({ partnerId, username }: { partnerId: string; username: string }) {
  const [state, formAction, isPending] = useActionState(addLedgerEntryAction, initial);
  const [kind, setKind] = useState<"payout" | "credit">("payout");
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="partnerId" value={partnerId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="flex gap-2 text-[0.8125rem] font-medium">
        {(["payout", "credit"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            aria-pressed={kind === k}
            className={`rounded-full px-3 py-1.5 ${kind === k ? "bg-foreground text-background" : "bg-white/[0.06] text-muted"}`}
          >
            {k === "payout" ? "Paid them" : "Add earnings"}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input name="amount" placeholder="$0.00" inputMode="decimal" required className="sm:w-32" aria-label="Amount" />
        <Input
          name="note"
          required
          placeholder={kind === "payout" ? "How, e.g. Venmo, Dec 2026" : "What for, e.g. 50% of merch drop"}
          className="sm:min-w-0 sm:flex-1"
          aria-label="Note"
        />
        <Button type="submit" disabled={isPending} className="h-12 px-5 font-semibold">
          {isPending ? "Saving…" : "Save"}
        </Button>
      </div>
      <p className="text-[0.75rem] text-muted">
        {kind === "payout"
          ? `Money you've sent @${username}. It comes off what they're owed.`
          : `Money @${username} earned outside invites, like a merch split or a sponsorship share.`}{" "}
        Entries can&apos;t be edited; fix a mistake with another entry.
      </p>
      <FormMessage state={state} />
    </form>
  );
}
