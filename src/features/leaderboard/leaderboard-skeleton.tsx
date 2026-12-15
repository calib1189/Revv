/** The leaderboard's loading placeholder, shaped like the board itself:
 * the title, the filter chips, the No. 1 photograph, No. 2 and No. 3 side
 * by side, then the first rows. One pulse for the whole thing. */
export function LeaderboardSkeleton() {
  const block = "bg-fill";
  return (
    <div
      className="animate-skeleton mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className={`h-3.5 w-52 rounded-full ${block}`} />
      <div className={`mt-3 h-9 w-48 rounded-xl ${block}`} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className={`h-[3.25rem] rounded-[16px] ${block}`} />
        <div className={`h-[3.25rem] rounded-[16px] ${block}`} />
      </div>
      <div className="mb-6 mt-5 flex gap-2 overflow-hidden">
        {[44, 110, 52, 120, 90].map((w, i) => (
          <div key={i} className={`h-8 flex-shrink-0 rounded-full ${block}`} style={{ width: w }} />
        ))}
      </div>
      <div className={`aspect-[5/6] w-full rounded-[28px] sm:aspect-[16/10] ${block}`} />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={`aspect-[3/4] rounded-[22px] ${block}`} />
        ))}
      </div>
      <div className={`mt-9 h-3 w-32 rounded-full ${block}`} />
      <div className="mt-2 flex flex-col">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-2.5">
            <div className={`h-4 w-5 flex-shrink-0 rounded ${block}`} />
            <div className={`h-[3.25rem] w-[4.5rem] flex-shrink-0 rounded-[10px] ${block}`} />
            <div className="flex-1">
              <div className={`h-3.5 w-2/5 rounded-full ${block}`} />
              <div className={`mt-2 h-3 w-3/5 rounded-full ${block}`} />
            </div>
            <div className={`h-5 w-14 rounded-md ${block}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
