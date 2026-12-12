import { SorzaLoader } from "@/components/ui/sorza-loader";

export default function GarageLoading() {
  return (
    <div className="flex min-h-[60svh] w-full flex-1 items-center justify-center" aria-busy="true">
      <SorzaLoader className="h-16 w-16 text-foreground" />
    </div>
  );
}
