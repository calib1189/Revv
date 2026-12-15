import { CheckIcon } from "@/components/ui/icons";
import type { Part } from "@/lib/db/parts";

/** Verified or not, said every time a catalog part is shown (CLAUDE.md
 * invariant 7). The unverified label is quiet but never hidden. */
export function PartVerificationLabel({ verified }: { verified: boolean }) {
  return verified ? (
    <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-success/12 py-0.5 pl-1.5 pr-2 text-[0.6875rem] font-semibold text-success">
      <CheckIcon className="h-3 w-3" />
      Verified
    </span>
  ) : (
    <span className="inline-flex flex-shrink-0 items-center rounded-full border border-foreground/15 px-2 py-[1px] text-[0.6875rem] font-semibold text-muted">
      Unverified
    </span>
  );
}

/** A catalog part as a small spec sheet: brand over the product name,
 * the part number, then one spec per line, label left and value right,
 * so it reads the same at 220px (a post's tag popover) as at full width. */
export function ProductCard({ part }: { part: Part }) {
  const specs = Object.entries((part.specs as Record<string, unknown>) ?? {});

  return (
    <div className="rounded-[14px] bg-foreground/[0.045] px-3.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {part.brand && (
            <p className="truncate text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">
              {part.brand}
            </p>
          )}
          <p className="text-[0.875rem] font-semibold leading-snug">{part.product ?? part.brand}</p>
        </div>
        <PartVerificationLabel verified={part.verified} />
      </div>
      {part.part_number && (
        <p className="mt-0.5 break-all font-mono text-[0.6875rem] text-muted">{part.part_number}</p>
      )}
      {specs.length > 0 && (
        <dl className="mt-2.5 border-t border-border pt-1.5 text-[0.8125rem]">
          {specs.map(([key, value]) => (
            <div key={key} className="flex items-baseline justify-between gap-3 py-[3px]">
              <dt className="flex-shrink-0 capitalize text-muted">{key.replace(/_/g, " ")}</dt>
              <dd className="numeral min-w-0 text-right font-medium">{String(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
