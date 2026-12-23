"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  formatListingPrice,
  isValidEmail,
  type MarketplaceListing,
  type SellerAccount,
} from "@/lib/marketplace";
import { MarketplaceHeader } from "./MarketplaceHeader";

export function ConnectSellerClient() {
  const searchParams = useSearchParams();
  const initialEmail = (searchParams.get("email") ?? "").trim().toLowerCase();
  const refreshed = searchParams.get("refresh") === "1";

  const [email, setEmail] = useState(initialEmail);
  const [checkedEmail, setCheckedEmail] = useState<string | null>(null);
  const [sellerAccount, setSellerAccount] = useState<SellerAccount | null>(null);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loadingStatus, setLoadingStatus] = useState(
    Boolean(initialEmail && isValidEmail(initialEmail))
  );
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkSellerStatus = useCallback(async (targetEmail: string) => {
    const normalized = targetEmail.trim().toLowerCase();
    if (!isValidEmail(normalized)) {
      setError("Enter a valid email address matching your marketplace listings.");
      return;
    }

    setError(null);
    setLoadingStatus(true);
    try {
      const response = await fetch(
        `/api/stripe/connect?email=${encodeURIComponent(normalized)}`,
        { cache: "no-store" }
      );
      const payload = (await response.json()) as {
        sellerAccount?: SellerAccount | null;
        listings?: MarketplaceListing[];
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "Could not check seller status.");
        return;
      }

      setCheckedEmail(normalized);
      setSellerAccount(payload.sellerAccount ?? null);
      setListings(payload.listings ?? []);
    } catch {
      setError("Network error while checking Stripe Connect status.");
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!initialEmail || !isValidEmail(initialEmail)) return;

    let active = true;

    async function loadInitialStatus() {
      try {
        const response = await fetch(
          `/api/stripe/connect?email=${encodeURIComponent(initialEmail)}`,
          { cache: "no-store" }
        );
        const payload = (await response.json()) as {
          sellerAccount?: SellerAccount | null;
          listings?: MarketplaceListing[];
          error?: string;
        };

        if (!active) return;

        if (!response.ok) {
          setError(payload.error ?? "Could not check seller status.");
          return;
        }

        setCheckedEmail(initialEmail);
        setSellerAccount(payload.sellerAccount ?? null);
        setListings(payload.listings ?? []);
      } catch {
        if (active) {
          setError("Network error while checking Stripe Connect status.");
        }
      } finally {
        if (active) setLoadingStatus(false);
      }
    }

    void loadInitialStatus();

    return () => {
      active = false;
    };
  }, [initialEmail]);

  async function handleStartOnboarding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!isValidEmail(normalized)) {
      setError("Enter a valid email address matching your marketplace listings.");
      return;
    }

    setError(null);
    setConnecting(true);

    try {
      const response = await fetch("/api/stripe/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalized }),
      });

      const payload = (await response.json()) as {
        url?: string;
        error?: string;
      };

      if (!response.ok || !payload.url) {
        setError(payload.error ?? "Could not start Stripe Connect onboarding.");
        setConnecting(false);
        return;
      }

      window.location.assign(payload.url);
    } catch {
      setError("Network error while connecting to Stripe.");
      setConnecting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-[#111827]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-[920px] px-4 py-6 sm:px-6">
        <div className="mb-5">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-[#374151] transition-colors hover:bg-[#E4E6EB] hover:text-[#111827]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Marketplace</span>
          </Link>
        </div>

        {refreshed ? (
          <div
            role="status"
            className="mb-5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm font-medium text-[#92400E]"
          >
            Your previous Stripe onboarding link expired. Enter your email below and click Connect with Stripe to generate a fresh link.
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
          {/* Left: Onboarding Form */}
          <section
            aria-labelledby="connect-heading"
            className="rounded-xl border border-[#DCE1E8] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:p-6"
          >
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F3FF] px-2.5 py-1 text-xs font-semibold text-[#1877F2]">
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Stripe Connect · Sandbox</span>
            </div>

            <h1
              id="connect-heading"
              className="mt-3 text-2xl font-bold tracking-tight text-[#111827]"
            >
              Get paid on Marketplace
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">
              Enter the seller email used on your listings to connect a Stripe Standard account. Once onboarding is complete, every listing under that email automatically shows a{" "}
              <strong className="font-semibold text-[#111827]">Buy Now</strong>{" "}
              button.
            </p>

            <form onSubmit={handleStartOnboarding} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="seller-connect-email"
                  className="block text-xs font-semibold text-[#374151]"
                >
                  Seller Email <span className="text-[#B91C1C]">*</span>
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="seller-connect-email"
                    data-testid="connect-email-input"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="mukrim0804@gmail.com"
                    className="h-11 min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void checkSellerStatus(email)}
                    disabled={loadingStatus}
                    data-testid="check-status-button"
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#1F2937] transition-colors hover:bg-[#F3F4F6] disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>Check</span>
                  </button>
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                >
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={connecting}
                data-testid="connect-stripe-button"
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#1565D8] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {connecting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Redirecting to Stripe...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {sellerAccount?.onboarding_complete
                        ? "Manage or Re-verify with Stripe"
                        : sellerAccount
                          ? "Continue Stripe Onboarding"
                          : "Connect with Stripe"}
                    </span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 text-xs text-[#4B5563]">
              <p className="flex items-center gap-1.5 font-semibold text-[#111827]">
                <ShieldCheck className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                <span>How payouts work</span>
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Direct charges route buyer payments straight to your connected Stripe account.</li>
                <li>Marketplace retains a 10% platform fee via Stripe Connect application fees.</li>
                <li>When a buyer pays, a verified Stripe webhook records the order and marks the item Sold.</li>
              </ul>
            </div>
          </section>

          {/* Right: Live Seller Status + Matching Listings */}
          <section className="rounded-xl border border-[#DCE1E8] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:p-6">
            <h2 className="text-base font-bold text-[#111827]">Seller Status</h2>

            {!checkedEmail ? (
              <p className="mt-2 text-sm text-[#65676B]">
                Enter an email and click <strong>Check</strong> to inspect existing Stripe onboarding status and matching listings.
              </p>
            ) : sellerAccount ? (
              <div className="mt-3 space-y-3">
                <div
                  data-testid="seller-status-card"
                  className={`rounded-lg border p-3.5 ${
                    sellerAccount.onboarding_complete
                      ? "border-[#A7F3D0] bg-[#ECFDF5]"
                      : "border-[#FDE68A] bg-[#FFFBEB]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        sellerAccount.onboarding_complete
                          ? "text-[#059669]"
                          : "text-[#D97706]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-bold text-[#111827]">
                      {sellerAccount.onboarding_complete
                        ? "Connected & ready for Buy Now"
                        : "Onboarding incomplete"}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-[#374151]">
                    {sellerAccount.stripe_account_id}
                  </p>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    Charges enabled: <strong>{sellerAccount.charges_enabled ? "Yes" : "No"}</strong> · Payouts enabled:{" "}
                    <strong>{sellerAccount.payouts_enabled ? "Yes" : "No"}</strong>
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 text-sm text-[#4B5563]">
                No Stripe Connect account is linked to{" "}
                <strong className="text-[#111827]">{checkedEmail}</strong> yet.
              </div>
            )}

            {checkedEmail ? (
              <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                <h3 className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
                  Listings for {checkedEmail} ({listings.length})
                </h3>
                {listings.length === 0 ? (
                  <p className="mt-2 text-xs text-[#65676B]">
                    No listings found for this email yet.{" "}
                    <Link href="/create" className="font-semibold text-[#1877F2] hover:underline">
                      Create one now
                    </Link>
                    .
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {listings.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/listings/${item.id}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 text-sm transition-colors hover:border-[#CBD5E1] hover:bg-white"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#111827]">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#65676B]">
                              {formatListingPrice(item.price)} ·{" "}
                              {item.status === "sold"
                                ? "Sold"
                                : sellerAccount?.onboarding_complete
                                  ? "Buy Now active"
                                  : "Awaiting Stripe onboarding"}
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-[#65676B]" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
