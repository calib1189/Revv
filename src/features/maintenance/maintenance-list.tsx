"use client";

import { useState } from "react";
import {
  createMaintenanceAction,
  updateMaintenanceAction,
} from "@/features/maintenance/actions";
import { MaintenanceForm } from "@/features/maintenance/maintenance-form";
import { MaintenanceActions } from "@/features/maintenance/maintenance-actions";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/grouped-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PlusIcon, WrenchIcon } from "@/components/ui/icons";
import { formatCents } from "@/lib/format/money";
import { formatDateOnly } from "@/lib/format/date";
import type { MaintenanceRecord } from "@/lib/db/maintenance";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Month and day from a date-only "YYYY-MM-DD", read as written (no
 * timezone shift, same as formatDateOnly). */
function dateParts(dateOnly: string): { month: string; day: number } | null {
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(dateOnly);
  if (!match) return null;
  const month = MONTHS[Number(match[1]) - 1];
  return month ? { month, day: Number(match[2]) } : null;
}

function MaintenanceRow({
  record,
  vehicleId,
  isOwner,
}: {
  record: MaintenanceRecord;
  vehicleId: string;
  isOwner: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <li className="relative p-4">
        <p className="mb-4 px-1 text-[1.0625rem] font-semibold tracking-[-0.01em]">Edit record</p>
        <MaintenanceForm
          action={updateMaintenanceAction.bind(null, record.id, vehicleId)}
          record={record}
          submitLabel="Save"
          onSuccess={() => setIsEditing(false)}
          onCancel={() => setIsEditing(false)}
        />
      </li>
    );
  }

  const date = dateParts(record.performed_at);

  return (
    <li className="relative flex gap-3.5 py-3.5 pl-4 pr-2">
      {/* A calendar-leaf date, so the log scans by when, the way a
          service book does. */}
      <div
        aria-hidden
        className="flex h-12 w-12 flex-shrink-0 flex-col items-center justify-center rounded-[12px] bg-foreground/[0.06]"
      >
        {date ? (
          <>
            <span className="micro-label text-[0.5625rem] text-muted">{date.month}</span>
            <span className="numeral text-[1.125rem] leading-none">{date.day}</span>
          </>
        ) : (
          <WrenchIcon className="h-5 w-5 text-muted" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 break-words pt-0.5 text-[0.9375rem] font-semibold leading-snug">
            {record.kind}
          </p>
          {record.cost_cents != null && (
            <span className="numeral flex-shrink-0 pt-0.5 text-[0.9375rem]">{formatCents(record.cost_cents)}</span>
          )}
          {isOwner && (
            <MaintenanceActions
              recordId={record.id}
              vehicleId={vehicleId}
              name={record.kind}
              onEdit={() => setIsEditing(true)}
            />
          )}
        </div>
        <p className="mt-0.5 text-[0.8125rem] text-muted">
          {/* The leaf shows month and day; the line carries the year. */}
          {date ? (
            <time dateTime={record.performed_at.slice(0, 10)}>
              <span className="sr-only">{formatDateOnly(record.performed_at)}</span>
              <span aria-hidden>{record.performed_at.slice(0, 4)}</span>
            </time>
          ) : (
            formatDateOnly(record.performed_at)
          )}
          {record.mileage != null && (
            <>
              {" · "}
              <span className="numeral font-normal">{record.mileage.toLocaleString()}</span> mi
            </>
          )}
        </p>
        {record.notes && (
          <p className="mt-1.5 pr-2 text-[0.8125rem] leading-snug text-muted">{record.notes}</p>
        )}
      </div>
    </li>
  );
}

export function MaintenanceList({
  records,
  vehicleId,
  isOwner,
}: {
  records: MaintenanceRecord[];
  vehicleId: string;
  isOwner: boolean;
}) {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <div>
      <SectionTitle
        action={
          isOwner && !isAdding ? (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              aria-label="Add service record"
              // 44pt hit area around a 32pt disc.
              className="pressable -m-1.5 flex h-11 w-11 items-center justify-center rounded-full"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <PlusIcon className="h-4 w-4" />
              </span>
            </button>
          ) : undefined
        }
      >
        Service history
      </SectionTitle>

      {isAdding && (
        <div className="glass-raised elev-1 animate-tab-content-in mb-6 rounded-[22px] p-4">
          <p className="mb-4 px-1 text-[1.0625rem] font-semibold tracking-[-0.01em]">New service record</p>
          <MaintenanceForm
            action={createMaintenanceAction.bind(null, vehicleId)}
            submitLabel="Add record"
            onSuccess={() => setIsAdding(false)}
            onCancel={() => setIsAdding(false)}
          />
        </div>
      )}

      {records.length === 0 ? (
        !isAdding && (
          <EmptyState
            card
            icon={<WrenchIcon />}
            title="No service records"
            body="Oil changes, tires, repairs. Keep the car's history in one place."
            action={
              isOwner ? (
                <Button className="h-11 px-6 font-semibold" onClick={() => setIsAdding(true)}>
                  Add a record
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        <ul className="glass-raised elev-1 overflow-hidden rounded-[22px] [&>li+li]:before:absolute [&>li+li]:before:left-[4.875rem] [&>li+li]:before:right-0 [&>li+li]:before:top-0 [&>li+li]:before:h-px [&>li+li]:before:bg-border [&>li+li]:before:content-['']">
          {records.map((record) => (
            <MaintenanceRow
              key={record.id}
              record={record}
              vehicleId={vehicleId}
              isOwner={isOwner}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
