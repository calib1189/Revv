"use client";

import { useState } from "react";
import {
  createBuildPartAction,
  updateBuildPartAction,
} from "@/features/builds/actions";
import { ModificationForm } from "@/features/builds/modification-form";
import { ModificationActions } from "@/features/builds/modification-actions";
import { ModificationPhotoUploader } from "@/features/builds/modification-photo-uploader";
import { getCategoryIcon } from "@/features/builds/category-icon";
import { ProductCard } from "@/features/builds/product-card";
import { BuyButton } from "@/features/parts/buy-button";
import { buildPartSearchUrl } from "@/lib/affiliate/amazon-search-link";
import { Button } from "@/components/ui/button";
import { MediaImg } from "@/components/ui/media-img";
import { SearchIcon, PlusIcon, WrenchIcon } from "@/components/ui/icons";
import { SectionTitle } from "@/components/ui/grouped-list";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCents } from "@/lib/format/money";
import { formatDateOnly } from "@/lib/format/date";
import { formatCompactNumber } from "@/lib/format/compact-number";
import { PointerIcon } from "@/components/ui/icons";
import type { BuildPart } from "@/lib/db/build-parts";
import type { Part } from "@/lib/db/parts";

const STATUS_LABEL: Record<BuildPart["status"], string> = {
  planned: "Planned",
  ordered: "Ordered",
  installed: "Installed",
};

const STATUS_DOT: Record<BuildPart["status"], string> = {
  installed: "bg-success",
  ordered: "bg-[#0a84ff]",
  planned: "bg-foreground/35",
};

/** The order the groups read in: what's on the car, what's on the way,
 * what's next. */
const STATUS_ORDER: BuildPart["status"][] = ["installed", "ordered", "planned"];

/** Separator between rows, starting at the text edge (16px pad + 48px
 * thumbnail + 14px gap), like a Settings list. */
const ROW_LIST_CLASS =
  "glass-raised elev-1 overflow-hidden rounded-[22px] [&>li+li]:before:absolute [&>li+li]:before:left-[4.875rem] [&>li+li]:before:right-0 [&>li+li]:before:top-0 [&>li+li]:before:h-px [&>li+li]:before:bg-border [&>li+li]:before:content-['']";

/** Read-only equivalent of ModificationPhotoUploader for a viewer who
 * isn't the owner — same automatic-icon-until-there's-a-real-photo
 * behavior, just without the upload control. */
function ModificationIcon({
  photoUrl,
  category,
  rawName,
}: {
  photoUrl: string | null;
  category: string | null;
  rawName: string;
}) {
  return (
    <div className="relative flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-foreground/[0.06] text-muted">
      {photoUrl ? (
        <MediaImg src={photoUrl} sizes="48px" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        // Invoked as a plain function rather than <CategoryIcon /> — it's
        // always one of a fixed, stable set of icons under the hood, but
        // resolving *which* one happens at render time, which the
        // react-hooks/static-components rule (rightly, in the general
        // case) won't allow as a JSX tag.
        getCategoryIcon(category, rawName)({ className: "h-[22px] w-[22px]" })
      )}
    </div>
  );
}

function ModificationRow({
  part,
  linkedPart,
  photoUrl,
  vehicleId,
  vehicleLabel,
  userId,
  isOwner,
  clickCount,
}: {
  part: BuildPart;
  linkedPart: Part | null;
  photoUrl: string | null;
  vehicleId: string;
  vehicleLabel: string;
  userId: string | null;
  isOwner: boolean;
  /** Total Buy-button clicks on this listing — only ever shown to the
   * owner (see render below), so it's fine to always compute this for
   * every viewer rather than threading isOwner into the query itself. */
  clickCount: number;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  if (isEditing) {
    return (
      <li className="relative p-4">
        <p className="mb-4 px-1 text-[1.0625rem] font-semibold tracking-[-0.01em]">Edit mod</p>
        <ModificationForm
          action={updateBuildPartAction.bind(null, part.id, vehicleId)}
          buildPart={part}
          initialPart={linkedPart}
          submitLabel="Save"
          onSuccess={() => setIsEditing(false)}
          onCancel={() => setIsEditing(false)}
        />
      </li>
    );
  }

  // Wheels are sold by their own size/bolt-pattern spec, not "for a
  // specific car" the way an exhaust or intake is — adding the vehicle
  // to a wheel search narrows toward OEM-fitment results and away from
  // the aftermarket wheel the mod probably actually is. Everything else
  // benefits from the vehicle in the query so the search actually lands
  // on the version that fits this car, not a generic/wrong-application
  // listing.
  const isWheelCategory = part.category?.toLowerCase().includes("wheel") ?? false;
  const searchQuery = [part.category, part.raw_name, !isWheelCategory && vehicleLabel]
    .filter(Boolean)
    .join(" ");

  // Install date reads as part of the status ("Installed Aug 14");
  // the category is whatever the owner typed, shown as the row's label.
  const dateLine = part.installed_at
    ? part.status === "installed"
      ? `Installed ${formatDateOnly(part.installed_at)}`
      : formatDateOnly(part.installed_at)
    : null;

  return (
    <li className="relative flex gap-3.5 py-3.5 pl-4 pr-2">
      {isOwner && userId ? (
        <ModificationPhotoUploader
          buildPartId={part.id}
          userId={userId}
          photoUrl={photoUrl}
          category={part.category}
          rawName={part.raw_name}
          onError={setPhotoError}
        />
      ) : (
        <ModificationIcon photoUrl={photoUrl} category={part.category} rawName={part.raw_name} />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 pt-0.5">
            {part.category && (
              <p className="micro-label truncate text-muted">{part.category}</p>
            )}
            <p className="mt-0.5 break-words text-[0.9375rem] font-semibold leading-snug">{part.raw_name}</p>
          </div>
          {part.price_cents != null && (
            <span className="numeral flex-shrink-0 pt-0.5 text-[0.9375rem]">
              {formatCents(part.price_cents)}
            </span>
          )}
          {isOwner ? (
            <ModificationActions
              buildPartId={part.id}
              vehicleId={vehicleId}
              name={part.raw_name}
              onEdit={() => setIsEditing(true)}
            />
          ) : (
            <span className="w-2 flex-shrink-0" />
          )}
        </div>

        {(dateLine || part.install_cost_cents != null) && (
          <p className="mt-0.5 text-[0.8125rem] text-muted">
            {[dateLine, part.install_cost_cents != null && `${formatCents(part.install_cost_cents)} install`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {photoError && (
          <p role="alert" className="mt-1.5 text-[0.8125rem] leading-snug text-danger">
            {photoError}
          </p>
        )}
        {part.notes && (
          <p className="mt-1.5 pr-2 text-[0.8125rem] leading-snug text-muted">{part.notes}</p>
        )}

        <div className="pr-2">
          {linkedPart ? (
            <div className="mt-3 max-w-md">
              <ProductCard part={linkedPart} />
              <div className="mt-2.5 flex items-center gap-3">
                <BuyButton
                  partId={linkedPart.id}
                  ownerAffiliateUrl={part.owner_affiliate_url}
                  buildPartId={part.id}
                />
                {isOwner && clickCount > 0 && (
                  <span className="flex items-center gap-1 text-[0.75rem] text-muted">
                    <PointerIcon className="h-3.5 w-3.5" />
                    <span className="numeral">{formatCompactNumber(clickCount)}</span>
                    {clickCount === 1 ? "tap" : "taps"}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <a
              href={buildPartSearchUrl(searchQuery)}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="-my-1 mt-1 inline-flex min-h-8 items-center gap-1 text-[0.8125rem] font-medium text-muted transition-colors hover:text-foreground active:opacity-60"
            >
              {/* Muted, not accent: it sits on every unlinked mod, and ten
                  red links in a row drowned out the mods themselves. */}
              <SearchIcon className="h-3.5 w-3.5" />
              Find this part
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

export function ModificationList({
  buildParts,
  partsById,
  partMediaUrlById,
  vehicleId,
  vehicleLabel,
  userId,
  isOwner,
  clickCountsByBuildPart,
}: {
  buildParts: BuildPart[];
  partsById: Map<string, Part>;
  partMediaUrlById: Map<string, string>;
  vehicleId: string;
  vehicleLabel: string;
  userId: string | null;
  isOwner: boolean;
  clickCountsByBuildPart: Map<string, number>;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const groups = STATUS_ORDER.map((status) => ({
    status,
    parts: buildParts.filter((p) => p.status === status),
  })).filter((g) => g.parts.length > 0);

  const renderRow = (part: BuildPart) => (
    <ModificationRow
      key={part.id}
      part={part}
      linkedPart={part.part_id ? (partsById.get(part.part_id) ?? null) : null}
      photoUrl={part.media_id ? (partMediaUrlById.get(part.media_id) ?? null) : null}
      vehicleId={vehicleId}
      vehicleLabel={vehicleLabel}
      userId={userId}
      isOwner={isOwner}
      clickCount={clickCountsByBuildPart.get(part.id) ?? 0}
    />
  );

  return (
    <div>
      <SectionTitle
        action={
          <span className="flex items-center gap-3">
            <span className="numeral text-[0.9375rem]">{buildParts.length}</span>
            {isOwner && !isAdding && (
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                aria-label="Add modification"
                // 44pt hit area around a 32pt disc.
                className="pressable -m-1.5 flex h-11 w-11 items-center justify-center rounded-full"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <PlusIcon className="h-4 w-4" />
                </span>
              </button>
            )}
          </span>
        }
      >
        Modifications
      </SectionTitle>

      {isAdding && (
        <div className="glass-raised elev-1 animate-tab-content-in mb-6 rounded-[22px] p-4">
          <p className="mb-4 px-1 text-[1.0625rem] font-semibold tracking-[-0.01em]">New modification</p>
          <ModificationForm
            action={createBuildPartAction.bind(null, vehicleId)}
            submitLabel="Add mod"
            onSuccess={() => setIsAdding(false)}
            onCancel={() => setIsAdding(false)}
          />
        </div>
      )}

      {buildParts.length === 0 ? (
        !isAdding && (
          <EmptyState
            card
            icon={<WrenchIcon />}
            title="No mods yet"
            body={
              isOwner
                ? "Log every part on the car. Mods feed your build score and budget."
                : "The owner hasn't logged any mods yet."
            }
            action={
              isOwner ? (
                <Button className="h-11 px-6 font-semibold" onClick={() => setIsAdding(true)}>
                  Add a mod
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <section key={group.status} aria-label={STATUS_LABEL[group.status]}>
              <h3 className="mb-2 flex items-center gap-2 px-1">
                <span aria-hidden className={`h-2 w-2 rounded-full ${STATUS_DOT[group.status]}`} />
                <span className="micro-label text-muted">{STATUS_LABEL[group.status]}</span>
                <span className="numeral text-[0.75rem] text-muted/70">{group.parts.length}</span>
              </h3>
              <ul className={ROW_LIST_CLASS}>{group.parts.map(renderRow)}</ul>
            </section>
          ))}
        </div>
      )}
      {buildParts.length > 0 && (
        // Every row links out to Amazon, so the disclosure sits with the
        // links themselves, not only in the site footer (which the app
        // doesn't show).
        <p className="mt-3 px-1 text-[0.6875rem] text-muted/70">
          As an Amazon Associate, SORZA earns from qualifying purchases.
        </p>
      )}
    </div>
  );
}
