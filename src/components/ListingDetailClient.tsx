"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  ImageOff,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  Tag,
} from "lucide-react";
import {
  MAX_MESSAGE_LENGTH,
  MIN_STRIPE_CHECKOUT_CENTS,
  calculateStripeAmounts,
  formatCentsUsd,
  formatListingPrice,
  formatRelativeTime,
  getSellerDisplayName,
  getSellerInitials,
  validateMessageInput,
  type MarketplaceListing,
  type MarketplaceMessage,
  type MarketplaceOrder,
  type SellerAccount,
} from "@/lib/marketplace";
import { MarketplaceHeader } from "./MarketplaceHeader";

const QUICK_PROMPTS = [
  "Hi, is this still available?",
  "Can we arrange local pickup today?",
] as const;

export function ListingDetailClient() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const listingId = typeof params.id === "string" ? params.id : "";
  const justCreated = searchParams.get("created") === "1";
  const checkoutCancelled = searchParams.get("checkout") === "cancelled";

  const [listing, setListing] = useState<MarketplaceListing | null>(null);
  const [messages, setMessages] = useState<MarketplaceMessage[]>([]);
  const [sellerAccount, setSellerAccount] = useState<SellerAccount | null>(null);
  const [order, setOrder] = useState<MarketplaceOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [buyerEmail, setBuyerEmail] = useState("");
  const [messageText, setMessageText] = useState("Hi, is this still available?");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"buyerEmail" | "message", string>>
  >({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!listingId) return;

    let active = true;

    async function fetchDetail() {
      try {
        const response = await fetch(
          `/api/listings/${encodeURIComponent(listingId)}`,
          { cache: "no-store" }
        );
        const payload = (await response.json()) as {
          listing?: MarketplaceListing;
          messages?: MarketplaceMessage[];
          sellerAccount?: SellerAccount | null;
          order?: MarketplaceOrder | null;
          error?: string;
        };

        if (!active) return;

        if (!response.ok || !payload.listing) {
          setLoadError(payload.error ?? "Listing not found.");
          setListing(null);
        } else {
          setListing(payload.listing);
          setMessages(payload.messages ?? []);
          setSellerAccount(payload.sellerAccount ?? null);
          setOrder(payload.order ?? null);
          setLoadError(null);
          setNowMs(Date.now());
        }
      } catch {
        if (active) {
          setLoadError("Network error while loading this listing.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchDetail();

    return () => {
      active = false;
    };
  }, [listingId]);

  async function handleBuyNow() {
    if (!listing) return;
    setCheckoutError(null);
    setCheckingOut(true);

    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: listing.id }),
      });

      const payload = (await response.json()) as {
        url?: string;
        error?: string;
      };

      if (!response.ok || !payload.url) {
        setCheckoutError(payload.error ?? "Could not start Stripe Checkout.");
        setCheckingOut(false);
        return;
      }

      window.location.assign(payload.url);
    } catch {
      setCheckoutError("Network error while connecting to Stripe Checkout.");
      setCheckingOut(false);
    }
  }

  async function handleSendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!listing) return;

    setSendError(null);
    setSentBanner(null);

    const validation = validateMessageInput({
      listingId: listing.id,
      buyerEmail,
      message: messageText,
    });

    if (!validation.ok) {
      setFieldErrors({
        buyerEmail: validation.fieldErrors.buyerEmail,
        message: validation.fieldErrors.message,
      });
      return;
    }

    setFieldErrors({});
    setSending(true);

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          buyerEmail,
          message: messageText,
        }),
      });

      const payload = (await response.json()) as {
        message?: MarketplaceMessage;
        error?: string;
        fieldErrors?: Partial<Record<"buyerEmail" | "message", string>>;
      };

      if (!response.ok || !payload.message) {
        if (payload.fieldErrors) setFieldErrors(payload.fieldErrors);
        setSendError(payload.error ?? "Could not send message.");
        return;
      }

      setMessages((prev) => [payload.message!, ...prev]);
      setNowMs(Date.now());
      setMessageText("");
      setSentBanner(
        `Message saved and addressed to ${listing.seller_email}.`
      );
    } catch {
      setSendError("Network error while sending your message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-[#111827]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-[1220px] px-4 py-6 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-[#374151] transition-colors hover:bg-[#E4E6EB] hover:text-[#111827]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Marketplace</span>
            </Link>
            {listing ? (
              <>
                <span className="text-[#9CA3AF]" aria-hidden="true">
                  /
                </span>
                <Link
                  href={`/?category=${encodeURIComponent(listing.category)}`}
                  className="inline-flex min-h-10 items-center rounded-lg px-2.5 font-medium text-[#1877F2] hover:bg-[#E7F3FF]"
                >
                  {listing.category}
                </Link>
              </>
            ) : null}
          </div>
        </div>

        {justCreated ? (
          <div
            role="status"
            data-testid="created-banner"
            className="mb-5 flex items-center gap-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#065F46]"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" aria-hidden="true" />
            <span>Your listing is live on Marketplace and saved to Supabase.</span>
          </div>
        ) : null}

        {checkoutCancelled ? (
          <div
            role="status"
            className="mb-5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm font-medium text-[#92400E]"
          >
            Checkout was cancelled. No payment was processed and the item is still available.
          </div>
        ) : null}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="aspect-square w-full animate-pulse rounded-xl bg-[#E4E6EB]" />
            <div className="space-y-4 rounded-xl bg-white p-6 ring-1 ring-[#DCE1E8]">
              <div className="h-7 w-2/3 animate-pulse rounded bg-[#E4E6EB]" />
              <div className="h-8 w-28 animate-pulse rounded bg-[#E4E6EB]" />
              <div className="h-24 w-full animate-pulse rounded bg-[#EFF1F4]" />
            </div>
          </div>
        ) : loadError || !listing ? (
          <div className="rounded-xl border border-[#DCE1E8] bg-white p-8 text-center">
            <h1 className="text-lg font-bold text-[#111827]">
              {loadError ?? "Listing not found"}
            </h1>
            <p className="mt-1 text-sm text-[#65676B]">
              The listing may have been removed or the link may be incorrect.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#1565D8]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Return to Marketplace</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-start">
            {/* Left column: Photo stage */}
            <div className="overflow-hidden rounded-xl border border-[#DCE1E8] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
              <div className="relative flex aspect-square w-full items-center justify-center bg-[#F3F4F6]">
                {listing.image_url ? (
                  <a
                    href={listing.image_url}
                    target="_blank"
                    rel="noreferrer"
                    title="Open full-resolution photo"
                    className="group relative block h-full w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={listing.image_url}
                      alt={listing.title}
                      className="h-full w-full object-contain bg-[#F7F8FA] transition-transform duration-300 group-hover:scale-[1.01]"
                    />
                    <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white opacity-90 transition-opacity group-hover:opacity-100">
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Full photo</span>
                    </span>
                  </a>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-[#8A94A6]">
                    <ImageOff className="h-10 w-10" aria-hidden="true" />
                    <span className="text-sm font-medium">No photo provided</span>
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Details + Seller + Message Seller */}
            <div className="space-y-5">
              <section className="rounded-xl border border-[#DCE1E8] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 rounded-full bg-[#E7F3FF] px-2.5 py-1 text-xs font-semibold text-[#1877F2]">
                    <Tag className="h-3 w-3" aria-hidden="true" />
                    <span>{listing.category}</span>
                  </div>
                  {listing.status === "sold" ? (
                    <span
                      data-testid="detail-sold-badge"
                      className="inline-flex items-center rounded-full bg-[#111827] px-2.5 py-1 text-xs font-bold tracking-wide text-white uppercase"
                    >
                      Sold
                    </span>
                  ) : null}
                </div>

                <h1
                  data-testid="detail-title"
                  className="mt-3 text-2xl font-bold tracking-tight text-[#111827]"
                >
                  {listing.title}
                </h1>

                <p
                  data-testid="detail-price"
                  className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#111827]"
                >
                  {formatListingPrice(listing.price)}
                </p>

                <p className="mt-2 flex items-center gap-1.5 text-sm text-[#65676B]">
                  <MapPin className="h-4 w-4 shrink-0 text-[#1877F2]" aria-hidden="true" />
                  <span>
                    Listed {formatRelativeTime(listing.created_at, nowMs)} in{" "}
                    {listing.location}
                  </span>
                </p>

                {/* Stripe Connect Purchase / Sold Panel */}
                <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                  {listing.status === "sold" ? (
                    <div
                      data-testid="sold-status-panel"
                      className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5"
                    >
                      <p className="text-sm font-bold text-[#111827]">
                        This item has been sold
                      </p>
                      <p className="mt-1 text-xs text-[#65676B]">
                        Payment was confirmed via Stripe Connect and recorded in Supabase.
                        {order
                          ? ` Total paid: ${formatCentsUsd(order.amount_cents)} (10% platform fee: ${formatCentsUsd(order.platform_fee_cents)}).`
                          : ""}
                      </p>
                    </div>
                  ) : sellerAccount?.onboarding_complete &&
                    calculateStripeAmounts(listing.price).amountCents >=
                      MIN_STRIPE_CHECKOUT_CENTS ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => void handleBuyNow()}
                        disabled={checkingOut}
                        data-testid="buy-now-button"
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#0D665F] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
                      >
                        {checkingOut ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>Opening Stripe Checkout...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-4 w-4" aria-hidden="true" />
                            <span>
                              Buy Now · {formatListingPrice(listing.price)}
                            </span>
                          </>
                        )}
                      </button>

                      <p className="flex items-center gap-1.5 text-xs text-[#65676B]">
                        <ShieldCheck
                          className="h-4 w-4 shrink-0 text-[#0F766E]"
                          aria-hidden="true"
                        />
                        <span>
                          Paid directly to seller via Stripe Connect (10% platform fee:{" "}
                          {formatCentsUsd(
                            calculateStripeAmounts(listing.price).platformFeeCents
                          )}
                          ).
                        </span>
                      </p>

                      {checkoutError ? (
                        <div
                          role="alert"
                          className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B]"
                        >
                          {checkoutError}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div
                      data-testid="checkout-unavailable-panel"
                      className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5"
                    >
                      <p className="text-xs font-semibold text-[#374151]">
                        {listing.price <= 0
                          ? "Free local pickup item — message the seller below to coordinate."
                          : "Direct Buy Now is not enabled for this listing yet."}
                      </p>
                      {listing.price > 0 ? (
                        <p className="mt-1 text-xs text-[#65676B]">
                          Are you the seller?{" "}
                          <Link
                            href={`/connect?email=${encodeURIComponent(listing.seller_email)}`}
                            className="font-semibold text-[#1877F2] hover:underline"
                          >
                            Connect with Stripe
                          </Link>{" "}
                          to accept instant payments.
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                  <h2 className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
                    Details
                  </h2>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#1F2937]">
                    {listing.description || "No additional description provided by the seller."}
                  </p>
                </div>

                {/* Seller Information */}
                <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                  <h2 className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
                    Seller Information
                  </h2>
                  <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-sm font-bold text-white">
                        {getSellerInitials(listing.seller_email)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#111827]">
                          {getSellerDisplayName(listing.seller_email)}
                        </p>
                        <a
                          href={`mailto:${listing.seller_email}?subject=${encodeURIComponent(
                            `Marketplace inquiry: ${listing.title}`
                          )}`}
                          data-testid="seller-email"
                          className="flex items-center gap-1 truncate text-xs font-medium text-[#1877F2] hover:underline"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{listing.seller_email}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Message Seller Card */}
              <section
                aria-labelledby="message-seller-heading"
                className="rounded-xl border border-[#DCE1E8] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:p-6"
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-[#1877F2]" aria-hidden="true" />
                  <h2
                    id="message-seller-heading"
                    className="text-base font-bold text-[#111827]"
                  >
                    Message Seller
                  </h2>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setMessageText(prompt)}
                      className="cursor-pointer rounded-full border border-[#DCE1E8] bg-[#F7F8FA] px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#1877F2] hover:bg-[#E7F3FF] hover:text-[#1877F2]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSendMessage} noValidate className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="buyer-email"
                      className="block text-xs font-semibold text-[#374151]"
                    >
                      Your Email <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="buyer-email"
                      data-testid="buyer-email-input"
                      type="email"
                      required
                      value={buyerEmail}
                      onChange={(event) => {
                        setBuyerEmail(event.target.value);
                        if (fieldErrors.buyerEmail) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            buyerEmail: undefined,
                          }));
                        }
                      }}
                      placeholder="buyer@example.com"
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                    />
                    {fieldErrors.buyerEmail ? (
                      <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                        {fieldErrors.buyerEmail}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="buyer-message"
                        className="text-xs font-semibold text-[#374151]"
                      >
                        Message <span className="text-[#B91C1C]">*</span>
                      </label>
                      <span className="text-[11px] tabular-nums text-[#65676B]">
                        {messageText.length}/{MAX_MESSAGE_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id="buyer-message"
                      data-testid="buyer-message-input"
                      rows={3}
                      required
                      maxLength={MAX_MESSAGE_LENGTH}
                      value={messageText}
                      onChange={(event) => {
                        setMessageText(event.target.value);
                        if (fieldErrors.message) {
                          setFieldErrors((prev) => ({ ...prev, message: undefined }));
                        }
                      }}
                      placeholder="Write a message to the seller..."
                      className="mt-1.5 w-full resize-y rounded-lg border border-[#CBD5E1] bg-white p-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                    />
                    {fieldErrors.message ? (
                      <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                        {fieldErrors.message}
                      </p>
                    ) : null}
                  </div>

                  {sendError ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#991B1B]"
                    >
                      {sendError}
                    </div>
                  ) : null}

                  {sentBanner ? (
                    <div
                      role="status"
                      data-testid="message-sent-banner"
                      className="flex items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#065F46]"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
                      <span>{sentBanner}</span>
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={sending}
                    data-testid="send-message-button"
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#1565D8] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {sending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>Message Seller</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Persisted inquiries for this listing */}
                <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
                      Saved Messages ({messages.length})
                    </h3>
                  </div>

                  {messages.length === 0 ? (
                    <p className="mt-2 text-xs text-[#65676B]">
                      No buyer messages yet. Send the first inquiry above.
                    </p>
                  ) : (
                    <ul
                      data-testid="listing-messages-list"
                      className="mt-3 space-y-2.5"
                    >
                      {messages.map((msg) => (
                        <li
                          key={msg.id}
                          data-testid="listing-message-item"
                          className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-[#111827]">
                              {msg.buyer_email}
                            </span>
                            <time
                              dateTime={msg.created_at}
                              className="text-[11px] text-[#65676B]"
                            >
                              {formatRelativeTime(msg.created_at, nowMs)}
                            </time>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[#374151]">
                            {msg.message}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
