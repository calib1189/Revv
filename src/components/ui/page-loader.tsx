import { SorzaLoader } from "@/components/ui/sorza-loader";

/** A whole screen loading: the SORZA mark, animated, centered. */
export function PageLoader() {
  return (
    <div className="flex min-h-[60svh] w-full flex-1 items-center justify-center" aria-busy="true">
      <SorzaLoader className="h-16 w-16 text-foreground" />
    </div>
  );
}
