import { SorzaLoader } from "@/components/ui/sorza-loader";

export default function PostLoading() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-8 sm:px-6">
      <SorzaLoader className="h-16 w-16 text-foreground" />
    </div>
  );
}
