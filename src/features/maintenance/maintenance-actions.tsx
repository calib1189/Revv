"use client";

import { useState, useTransition } from "react";
import { deleteMaintenanceAction } from "@/features/maintenance/actions";
import { Sheet } from "@/components/ui/sheet";
import { EditIcon, MoreIcon, TrashIcon } from "@/components/ui/icons";

/** The owner's "..." on a service record: Edit, or Delete after a
 * confirm. The same control a mod row uses (ModificationActions), so the
 * two lists on the car page behave alike. */
export function MaintenanceActions({
  recordId,
  vehicleId,
  name,
  onEdit,
}: {
  recordId: string;
  vehicleId: string;
  name: string;
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function close() {
    setOpen(false);
    setConfirming(false);
    setError(null);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Options for ${name}`}
        className="pressable -mr-2.5 -mt-2 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-foreground"
      >
        <MoreIcon className="h-[18px] w-[18px]" />
      </button>
      <Sheet open={open} onClose={close} title={name}>
        {confirming ? (
          <div className="flex flex-col gap-3">
            <p className="text-[0.9375rem] text-muted">Delete this service record? This can&apos;t be undone.</p>
            {error && (
              <p role="alert" className="text-[0.8125rem] text-danger">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  try {
                    await deleteMaintenanceAction(recordId, vehicleId);
                    close();
                  } catch {
                    setError("Couldn't delete that. Try again.");
                  }
                })
              }
              className="pressable h-12 rounded-full bg-danger text-[0.9375rem] font-semibold text-white disabled:opacity-60"
            >
              {isPending ? "Deleting…" : "Delete record"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirming(false)}
              className="pressable h-12 rounded-full bg-foreground/[0.08] text-[0.9375rem] font-semibold"
            >
              Keep it
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                close();
                onEdit();
              }}
              className="pressable flex h-12 items-center gap-3 rounded-[14px] bg-foreground/[0.06] px-4 text-left text-[0.9375rem] font-semibold"
            >
              <EditIcon className="h-5 w-5 text-muted" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="pressable flex h-12 items-center gap-3 rounded-[14px] bg-foreground/[0.06] px-4 text-left text-[0.9375rem] font-semibold text-danger"
            >
              <TrashIcon className="h-5 w-5" />
              Delete
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}
