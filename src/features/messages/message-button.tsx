"use client";

import { useState, useTransition } from "react";
import { startConversationAction } from "@/features/messages/actions";
import { Button } from "@/components/ui/button";

export function MessageButton({
  userId,
  className = "px-4 py-1.5 text-sm",
  wrapperClassName = "",
}: {
  userId: string;
  className?: string;
  wrapperClassName?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className={wrapperClassName}>
      <Button
        type="button"
        variant="secondary"
        className={className}
        disabled={isPending}
        aria-busy={isPending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await startConversationAction(userId);
            if (result?.error) setError(result.error);
          })
        }
      >
        Message
      </Button>
      {error && (
        <p role="alert" className="mt-1.5 text-center text-[0.8125rem] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
