import { SorzaLoader } from "@/components/ui/sorza-loader";

export default function FeedLoading() {
  return (
    <div className="flex h-[calc(100dvh-56px-64px)] w-full items-center justify-center" aria-busy="true">
      <SorzaLoader className="h-16 w-16 text-foreground" />
    </div>
  );
}
