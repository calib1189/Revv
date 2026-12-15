"use client";

import { useState } from "react";
import { PartForm } from "@/features/admin/part-form";
import { PartRow } from "@/features/admin/part-row";
import { createPartAction } from "@/features/admin/parts-actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { WrenchIcon } from "@/components/ui/icons";
import type { Part } from "@/lib/db/parts";

export function AdminPartsClient({ parts }: { parts: Part[] }) {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3 px-1">
        <p className="text-[0.875rem] text-muted">
          <span className="numeral">{parts.length}</span> part{parts.length === 1 ? "" : "s"} in the catalog
        </p>
        {!isAdding && <Button onClick={() => setIsAdding(true)}>Add a part</Button>}
      </div>

      {isAdding && (
        <div className="mb-4">
          <PartForm
            action={createPartAction}
            submitLabel="Add part"
            onSuccess={() => setIsAdding(false)}
            onCancel={() => setIsAdding(false)}
          />
        </div>
      )}

      {parts.length === 0 ? (
        !isAdding && (
          <EmptyState
            card
            icon={<WrenchIcon />}
            title="No parts yet"
            body="Verified parts added here back the product cards on tagged posts."
          />
        )
      ) : (
        <ul className="glass-raised elev-1 overflow-hidden rounded-[22px]">
          {parts.map((part) => (
            <PartRow key={part.id} part={part} />
          ))}
        </ul>
      )}
    </div>
  );
}
