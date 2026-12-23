"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import {
  formatListingPrice,
  type MarketplaceListing,
  type SellerAccount,
} from "@/lib/marketplace";
import { MarketplaceHeader } from "./MarketplaceHeader";

export function ConnectReturnClient() {
  const searchParams = useSearchParams();
  const accountId = (searchParams.get("account") ?? "").trim();
  const email = (searchParams.get("email") ?? "").trim().toLowerCase();

  const [loading, setLoading] = useState(Boolean(accountId));
  const [error, setError] = useState<string | null>(
    accountId ? null : "Missing Stripe account identifier in return URL."
  );
  const [sellerAccount, setSellerAccount] = useState<SellerAccount | null>(null);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);

  useEffect(() => {
    if (!accountId) return;

    let active = true;

    async function verifyAccount() {
      try {
        const params = new URLSearchParams({ account: accountId });
        if (email) params.set("email", email);

        const response = await fetch(
          `/api/stripe/account-status?${params.toString()}`,
          { cache: "no-store" }
        );
        const payload = (await response.json()) as {
          sellerAccount?: SellerAccount;
          listings?: MarketplaceListing[];
          error?: string;
        };

        if (!active) return;

        if (!response.ok || !payload.sellerAccount) {
          setError(payload.error ?? "Could not verify your Stripe Connect account.");
        } else {
          setSellerAccount(payload.sellerAccount);
          setListings(payload.listings ?? []);
        }
      } catch {
        if (active) {
          setError("Network error while verifying Stripe onboarding status.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void verifyAccount();

    return () => {
      active = false;
    };
  }, [accountId, email]);

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-[#111827]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-[680px] px-4 py-8 sm:px-6">
        <section className="rounded-xl border border-[#DCE1E8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          {loading ? (
            <div className="flex flex-col items-center py-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#1877F2]" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[#111827]">
                Verifying your Stripe Connect onboarding...
              </p>
            </div>
          ) : error || !sellerAccount ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#B91C1C]">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
                <h1 className="text-lg font-bold">Could not verify Stripe account</h1>
              </div>
              <p className="text-sm text-[#4B5563]">
                {error ?? "Please retry Stripe Connect onboarding."}
              </p>
              <Link
                href={email ? `/connect?email=${encodeURIComponent(email)}` : "/connect"}
                className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#1565D8]"
              >
                <span>Back to Connect with Stripe</span>
              </Link>
            </div>
          ) : sellerAccount.onboarding_complete ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h1
                    data-testid="connect-complete-heading"
                    className="text-xl font-bold text-[#111827]"
                  >
                    Stripe Connect is active
                  </h1>
                  <p className="mt-1 text-sm text-[#4B5563]">
                    Your connected account{" "}
                    <span className="font-mono text-xs font-semibold text-[#111827]">
                      {sellerAccount.stripe_account_id}
                    </span>{" "}
                    is saved in Supabase for{" "}
                    <strong className="text-[#111827]">{sellerAccount.email}</strong>.
                    Buyers can now purchase your listings with{" "}
                    <strong>Buy Now</strong>.
                  </p>
                </div>
              </div>

              {listings.length > 0 ? (
                <div className="border-t border-[#E5E7EB] pt-4">
                  <h2 className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
                    Your Buy Now Enabled Listings
                  </h2>
                  <ul className="mt-2.5 space-y-2">
                    {listings.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/listings/${item.id}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-sm transition-colors hover:border-[#1877F2] hover:bg-white"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#111827]">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#0F766E]">
                              {formatListingPrice(item.price)} ·{" "}
                              {item.status === "sold" ? "Sold" : "Buy Now Ready"}
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-[#1877F2]" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link
                  href="/"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#1565D8]"
                >
                  <span>Browse Marketplace</span>
                </Link>
                <Link
                  href="/create"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#1F2937] hover:bg-[#F3F4F6]"
                >
                  <span>Create a New Listing</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-[#111827]">
                Stripe onboarding needs one more step
              </h1>
              <p className="text-sm text-[#4B5563]">
                Stripe has not marked charges enabled yet for{" "}
                <span className="font-mono text-xs">{sellerAccount.stripe_account_id}</span>.
                Return to Stripe Connect to finish entering test details.
              </p>
              <Link
                href={`/connect?email=${encodeURIComponent(sellerAccount.email)}`}
                className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#1565D8]"
              >
                <span>Continue Onboarding</span>
              </Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
