"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Callout } from "@/components/ui/callout";
import { personalizeFounderDm, FOUNDER_DM_NAME_TOKEN } from "@/lib/admin/founder-dm";
import { sendFounderDmAction } from "@/features/admin/founder-dm-actions";

/** Write the message, see it as one person will, then send in two taps
 * so a stray press can't message everyone. */
export function FounderDmForm({
  initial,
  count,
  sample,
}: {
  initial: string;
  count: number;
  sample: { username: string; display_name: string | null } | null;
}) {
  const router = useRouter();
  const [template, setTemplate] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ error: string | null; sent: number } | null>(null);
  const [pending, startTransition] = useTransition();

  function send() {
    startTransition(async () => {
      const outcome = await sendFounderDmAction(template);
      setResult(outcome);
      setConfirming(false);
      router.refresh();
    });
  }

  const people = count === 1 ? "1 person" : `${count} people`;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <label htmlFor="founder-dm" className="mb-2 block text-sm font-medium">
          Message
        </label>
        <Textarea
          id="founder-dm"
          rows={7}
          maxLength={4000}
          value={template}
          onChange={(e) => {
            setTemplate(e.target.value);
            setConfirming(false);
          }}
          disabled={pending}
        />
        <p className="mt-2 text-xs text-muted">
          {FOUNDER_DM_NAME_TOKEN} becomes each person&apos;s name.
        </p>
      </div>

      {sample && template.trim() && (
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
            What @{sample.username} will see
          </p>
          <p className="whitespace-pre-wrap rounded-[18px] bg-accent px-4 py-3 text-[0.9375rem] leading-snug text-white">
            {personalizeFounderDm(template, sample)}
          </p>
        </div>
      )}

      {result?.error && <Callout tone="danger">{result.error}</Callout>}
      {result && !result.error && (
        <Callout>
          {result.sent === 0 ? "Nobody new to send to." : `Sent to ${result.sent === 1 ? "1 person" : `${result.sent} people`}.`}
        </Callout>
      )}

      {count > 0 &&
        (confirming ? (
          <div className="flex flex-col gap-2">
            <Button onClick={send} disabled={pending} className="h-12 w-full font-semibold">
              {pending ? "Sending…" : `Yes, send to ${people}`}
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending} className="h-11 w-full">
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            onClick={() => setConfirming(true)}
            disabled={!template.trim()}
            className="h-12 w-full font-semibold"
          >
            Send to {people}
          </Button>
        ))}
    </div>
  );
}
