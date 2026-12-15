"use client";

import { useState } from "react";
import { PartForm } from "@/features/admin/part-form";
import { updatePartAction, deletePartAction } from "@/features/admin/parts-actions";
import { getPartCategoryLabel } from "@/lib/parts/categories";
import { AdminButton } from "@/features/admin/review-ui";
import { ConfirmAction } from "@/features/admin/confirm-action";
import type { Part } from "@/lib/db/parts";

export function PartRow({ part }: { part: Part }) {
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <li className="border-b border-border p-3 last:border-b-0">
        <PartForm
          action={updatePartAction.bind(null, part.id)}
          part={part}
          submitLabel="Save"
          onSuccess={() => setIsEditing(false)}
          onCancel={() => setIsEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="min-w-0 truncate text-[0.9375rem] font-semibold">
            {part.brand} {part.product}
          </p>
          {part.verified ? (
            <span className="flex-shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
              Verified
            </span>
          ) : (
            <span className="flex-shrink-0 rounded-full bg-fill px-2 py-0.5 text-[11px] font-medium text-muted">
              Unverified
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8125rem] text-muted">
          {part.category && <span>{getPartCategoryLabel(part.category)}</span>}
          {part.part_number && <span>{part.part_number}</span>}
        </div>
      </div>
      <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2">
        <AdminButton tone="neutral" onClick={() => setIsEditing(true)}>
          Edit
        </AdminButton>
        <ConfirmAction
          label="Delete"
          prompt="Delete this part?"
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          onConfirm={() => deletePartAction(part.id)}
        />
      </div>
    </li>
  );
}
