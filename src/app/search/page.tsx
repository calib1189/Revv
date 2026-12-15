import { Suspense } from "react";
import { SearchPanel } from "@/features/search/search-panel";
import { SearchExplore } from "@/features/search/search-explore";

export default function SearchPage() {
  return (
    <div className="mx-auto w-full max-w-lg flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <h1 className="mb-4 text-[2.125rem] font-bold leading-tight tracking-[-0.03em]">Search</h1>
      <SearchPanel
        explore={
          <Suspense fallback={<ExploreSkeleton />}>
            <SearchExplore />
          </Suspense>
        }
      />
    </div>
  );
}

/** Matches SearchExplore's layout: heading, then one large tile with
 * the rest filling in around it. */
function ExploreSkeleton() {
  return (
    <div className="mt-7" aria-busy="true">
      <div className="mb-3 h-6 w-28 animate-pulse rounded-md bg-surface" />
      <div className="-mx-4 grid grid-cols-3 gap-[3px] sm:mx-0 sm:overflow-hidden sm:rounded-[16px]">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className={`animate-pulse bg-surface ${i === 0 ? "col-span-2 row-span-2" : "aspect-[3/4]"}`} />
        ))}
      </div>
    </div>
  );
}
