import { Suspense } from "react";
import type { Metadata } from "next";
import { ConnectReturnClient } from "@/components/ConnectReturnClient";

export const metadata: Metadata = {
  title: "Stripe Onboarding Status | Marketplace",
  description: "Verify your Stripe Connect seller onboarding status.",
};

export default function ConnectReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F0F2F5] p-6 text-sm text-[#65676B]">
          Verifying Stripe Connect...
        </div>
      }
    >
      <ConnectReturnClient />
    </Suspense>
  );
}
