"use client";

import { banUserAction } from "@/features/admin/actions";
import { ConfirmAction } from "@/features/admin/confirm-action";

export function BanUserButton({ userId }: { userId: string }) {
  return (
    <ConfirmAction
      label="Ban"
      prompt="Ban this account?"
      confirmLabel="Ban"
      pendingLabel="Banning…"
      doneLabel="Banned"
      onConfirm={() => banUserAction(userId)}
    />
  );
}
