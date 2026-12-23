import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckoutSuccessClient } from "@/components/CheckoutSuccessClient";

export const metadata: Metadata = {
  title: "Order Confirmed | Marketplace",
  description: "Your Marketplace payment was confirmed via Stripe Connect.",
};

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2F5] p-6 text-sm text-[#65676B]">
          Confirming order...
        </div>
      }
    >
      <CheckoutSuccessClient />
    </Suspense>
  );
}
