"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function ShareBonusError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <ErrorState message="Couldn't load this page." onRetry={retry} />;
}
