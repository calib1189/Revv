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

function ExploreSkeleton() {
  return (
    <div className="mt-6 grid grid-cols-3 gap-1 overflow-hidden rounded-[14px]" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="aspect-[3/4] animate-pulse bg-surface" />
      ))}
    </div>
  );
}
