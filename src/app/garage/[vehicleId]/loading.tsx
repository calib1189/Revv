/** Shaped like the page it stands in for: the photo, then the score's
 * label, big number, hairline and five category rows. */
export default function VehicleLoading() {
  return (
    <div className="flex flex-1 flex-col pb-16" aria-busy="true" aria-label="Loading">
      <div className="relative h-[min(70svh,580px)] w-full animate-pulse bg-surface sm:h-[min(72vh,660px)]">
        <div className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-3xl px-5 pb-7 sm:px-6 sm:pb-10">
          <div className="h-2.5 w-32 rounded-full bg-foreground/10" />
          <div className="mt-3 h-10 w-52 rounded-[10px] bg-foreground/10" />
          <div className="mt-4 h-3.5 w-28 rounded-full bg-foreground/10" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-col px-5 pt-8 sm:px-6 sm:pt-10">
        <div className="flex items-center justify-between">
          <div className="h-2.5 w-24 animate-pulse rounded-full bg-surface" />
          <div className="h-2.5 w-16 animate-pulse rounded-full bg-surface" />
        </div>
        <div className="mt-3 h-[4.25rem] w-60 animate-pulse rounded-[14px] bg-surface" />
        <div className="mt-4 h-[3px] w-full animate-pulse rounded-full bg-surface" />
        <div className="mt-6 flex flex-col gap-3.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="grid grid-cols-[7.25rem_1fr_2.25rem] items-center gap-3">
              <div className="h-3 w-20 animate-pulse rounded-full bg-surface" />
              <div className="h-[5px] animate-pulse rounded-full bg-surface" />
              <div className="h-3 animate-pulse rounded-full bg-surface" />
            </div>
          ))}
        </div>
        <div className="mt-10 h-[120px] animate-pulse rounded-[22px] bg-surface" />
      </div>
    </div>
  );
}
