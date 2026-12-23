"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  formatCentsUsd,
  type MarketplaceListing,
  type MarketplaceOrder,
} from "@/lib/marketplace";
import { MarketplaceHeader } from "./MarketplaceHeader";

export function CheckoutSuccessClient() {
  const searchParams = useSearchParams();
  const sessionId = (searchParams.get("session_id") ?? "").trim();
  const accountId = (searchParams.get("account") ?? "").trim();

  const [loading, setLoading] = useState(Boolean(sessionId));
  const [error, setError] = useState<string | null>(
    sessionId ? null : "Missing checkout session_id."
  );
  const [order, setOrder] = useState<MarketplaceOrder | null>(null);
  const [listing, setListing] = useState<MarketplaceListing | null>(null);

  const loadOrder = useCallback(async () => {
    if (!sessionId) return;

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ session_id: sessionId });
      if (accountId) params.set("account", accountId);

      const response = await fetch(`/api/orders/by-session?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        order?: MarketplaceOrder;
        listing?: MarketplaceListing | null;
        error?: string;
      };

      if (!response.ok || !payload.order) {
        setError(payload.error ?? "Order confirmation is still being processed.");
      } else {
        setOrder(payload.order);
        setListing(payload.listing ?? null);
      }
    } catch {
      setError("Network error while loading your order confirmation.");
    } finally {
      setLoading(false);
    }
  }, [sessionId, accountId]);

  useEffect(() => {
    if (!sessionId) return;

    let active = true;

    async function fetchInitialOrder() {
      try {
        const params = new URLSearchParams({ session_id: sessionId });
        if (accountId) params.set("account", accountId);

        const response = await fetch(`/api/orders/by-session?${params.toString()}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          order?: MarketplaceOrder;
          listing?: MarketplaceListing | null;
          error?: string;
        };

        if (!active) return;

        if (!response.ok || !payload.order) {
          setError(payload.error ?? "Order confirmation is still being processed.");
        } else {
          setOrder(payload.order);
          setListing(payload.listing ?? null);
        }
      } catch {
        if (active) {
          setError("Network error while loading your order confirmation.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchInitialOrder();

    return () => {
      active = false;
    };
  }, [sessionId, accountId]);

  const sellerPayoutCents = order
    ? Math.max(0, order.amount_cents - order.platform_fee_cents)
    : 0;

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-[#111827]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-[720px] px-4 py-8 sm:px-6">
        <section className="rounded-xl border border-[#DCE1E8] bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          {loading ? (
            <div className="flex flex-col items-center py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#0F766E]" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[#111827]">
                Confirming your Stripe payment and saving your order...
              </p>
            </div>
          ) : error || !order ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#B91C1C]">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
                <h1 className="text-lg font-bold">Order confirmation pending</h1>
              </div>
              <p className="text-sm text-[#4B5563]">
                {error ?? "Could not locate your order yet."}
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void loadOrder()}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#1565D8]"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Check again</span>
                </button>
                <Link
                  href="/"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#1F2937] hover:bg-[#F3F4F6]"
                >
                  <span>Back to Marketplace</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <span className="inline-flex items-center rounded-full bg-[#111827] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
                    Sold · Paid
                  </span>
                  <h1
                    data-testid="order-confirmed-heading"
                    className="mt-2 text-2xl font-bold tracking-tight text-[#111827]"
                  >
                    Payment confirmed
                  </h1>
                  <p className="mt-1 text-sm text-[#4B5563]">
                    Your order has been recorded in Supabase and the listing is now marked as{" "}
                    <strong className="text-[#111827]">Sold</strong>.
                  </p>
                </div>
              </div>

              {listing ? (
                <div className="flex items-center gap-4 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                  {listing.image_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={listing.image_url}
                      alt={listing.title}
                      className="h-20 w-20 shrink-0 rounded-lg object-cover"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-[#111827]">
                      {listing.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#65676B]">
                      {listing.category} · {listing.location}
                    </p>
                  </div>
                </div>
              ) : null}

              <dl className="divide-y divide-[#E5E7EB] rounded-xl border border-[#E5E7EB] bg-white text-sm">
                <div className="flex items-center justify-between px-4 py-3">
                  <dt className="text-[#65676B]">Total Paid</dt>
                  <dd className="font-bold tabular-nums text-[#111827]">
                    {formatCentsUsd(order.amount_cents)}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <dt className="text-[#65676B]">Platform Fee (10%)</dt>
                  <dd className="font-medium tabular-nums text-[#374151]">
                    {formatCentsUsd(order.platform_fee_cents)}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <dt className="text-[#65676B]">Seller Payout (90%)</dt>
                  <dd className="font-semibold tabular-nums text-[#0F766E]">
                    {formatCentsUsd(sellerPayoutCents)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-[#65676B]">Buyer Email</dt>
                  <dd className="truncate font-medium text-[#111827]">
                    {order.buyer_email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-[#65676B]">Seller Email</dt>
                  <dd className="truncate font-medium text-[#111827]">
                    {order.seller_email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-[#65676B]">Order ID</dt>
                  <dd className="truncate font-mono text-xs text-[#374151]">
                    {order.id}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-[#65676B]">Stripe Account</dt>
                  <dd className="truncate font-mono text-xs text-[#374151]">
                    {order.stripe_account_id}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2.5">
                {listing ? (
                  <Link
                    href={`/listings/${listing.id}`}
                    className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#1565D8]"
                  >
                    <span>View Sold Listing</span>
                  </Link>
                ) : null}
                <Link
                  href="/"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#1F2937] hover:bg-[#F3F4F6]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back to Marketplace</span>
                </Link>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
