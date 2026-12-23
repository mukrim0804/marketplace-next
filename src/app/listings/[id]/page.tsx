import { Suspense } from "react";
import type { Metadata } from "next";
import { ListingDetailClient } from "@/components/ListingDetailClient";

export const metadata: Metadata = {
  title: "Listing Details | Marketplace",
  description: "View full item details and send a message directly to the seller.",
};

export default function ListingDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2F5] p-6 text-sm text-[#65676B]">
          Loading listing...
        </div>
      }
    >
      <ListingDetailClient />
    </Suspense>
  );
}
