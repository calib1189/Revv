"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/** A submit button for a server-action form that locks while the action
 * runs and says so, so a second tap can't send it twice. */
export function FormSubmitButton({
  children,
  pendingLabel,
  className = "",
}: {
  children: ReactNode;
  pendingLabel: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`disabled:opacity-60 ${className}`}>
      {pending ? pendingLabel : children}
    </button>
  );
}
