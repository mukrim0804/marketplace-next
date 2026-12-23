import { Suspense } from "react";
import type { Metadata } from "next";
import { ConnectSellerClient } from "@/components/ConnectSellerClient";

export const metadata: Metadata = {
  title: "Connect with Stripe | Marketplace",
  description: "Onboard your seller email with Stripe Connect to accept direct Buy Now payments.",
};

export default function ConnectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2F5] p-6 text-sm text-[#65676B]">
          Loading Stripe Connect...
        </div>
      }
    >
      <ConnectSellerClient />
    </Suspense>
  );
}
