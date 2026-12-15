/** The post's own layout, drawn in placeholders: author, media, actions,
 * caption. */
export default function PostLoading() {
  const bar = "animate-skeleton rounded-full bg-foreground/[0.08]";
  return (
    <div aria-busy="true" aria-label="Loading post" className="mx-auto w-full max-w-lg flex-1 pb-16 sm:px-6 sm:pt-8">
      <div className="flex items-center gap-3 px-4 py-3 sm:px-0">
        <span className={`${bar} h-10 w-10 flex-shrink-0`} />
        <span className="flex flex-1 flex-col gap-2">
          <span className={`${bar} h-3 w-28`} />
          <span className={`${bar} h-2.5 w-40 bg-foreground/[0.06]`} />
        </span>
      </div>
      <div className="animate-skeleton aspect-[4/5] w-full bg-foreground/[0.06] sm:rounded-[20px]" />
      <div className="flex items-center gap-5 px-4 py-3.5 sm:px-0">
        <span className={`${bar} h-6 w-10`} />
        <span className={`${bar} h-6 w-10`} />
        <span className={`${bar} h-4 w-12 bg-foreground/[0.06]`} />
      </div>
      <div className="flex flex-col gap-2 px-4 sm:px-0">
        <span className={`${bar} h-3 w-4/5`} />
        <span className={`${bar} h-3 w-1/2 bg-foreground/[0.06]`} />
      </div>
    </div>
  );
}
