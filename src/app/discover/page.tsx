import { TabsShellContent } from "@/features/shell/tabs-shell-content";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Car Meets Near You",
  description: "Find car meets, cars and coffee and shows near you, see who's going and what they drive. Free on SORZA.",
  alternates: { canonical: "/discover" },
};


export default function DiscoverPage() {
  return <TabsShellContent initialHref="/discover" />;
}
