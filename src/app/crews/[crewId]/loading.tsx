import { SorzaLoader } from "@/components/ui/sorza-loader";

export default function CrewLoading() {
  return (
    <div className="flex flex-1 items-center justify-center py-24">
      <SorzaLoader className="h-16 w-16 text-foreground" />
    </div>
  );
}
