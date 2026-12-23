import { Suspense } from "react";
import { MarketplaceBrowse } from "@/components/MarketplaceBrowse";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2F5] p-6 text-sm text-[#65676B]">
          Loading Marketplace...
        </div>
      }
    >
      <MarketplaceBrowse />
    </Suspense>
  );
}
