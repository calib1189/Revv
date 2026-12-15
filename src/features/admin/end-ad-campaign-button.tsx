"use client";

import { endAdCampaignAction } from "@/features/ads/actions";
import { ConfirmAction } from "@/features/admin/confirm-action";

export function EndAdCampaignButton({ campaignId }: { campaignId: string }) {
  return (
    <ConfirmAction
      label="End now"
      prompt="End this ad now?"
      confirmLabel="End"
      pendingLabel="Ending…"
      doneLabel="Ended"
      onConfirm={() => endAdCampaignAction(campaignId)}
    />
  );
}
