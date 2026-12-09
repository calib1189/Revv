"use client";

import { Callout } from "@/components/ui/callout";
import { Button } from "@/components/ui/button";

export default function AdminCreatorsError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <Callout tone="danger">Couldn&apos;t load creators. If this is new, migration 0150 may not be applied yet.</Callout>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
