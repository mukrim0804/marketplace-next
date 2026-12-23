import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  finalizePaidCheckoutSession,
  getStripeServerClient,
} from "@/lib/stripe";
import {
  isValidCheckoutSessionId,
  isValidStripeAccountId,
  type MarketplaceListing,
  type MarketplaceOrder,
} from "@/lib/marketplace";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = (searchParams.get("session_id") ?? "").trim();
  const accountId = (searchParams.get("account") ?? "").trim();

  if (!isValidCheckoutSessionId(sessionId)) {
    return NextResponse.json(
      { error: "Valid session_id query parameter is required." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  const { data: existingOrder } = await supabase
    .from("orders")
    .select(
      "id, listing_id, stripe_checkout_session_id, stripe_payment_intent_id, stripe_account_id, seller_email, buyer_email, amount_cents, platform_fee_cents, currency, status, created_at"
    )
    .eq("stripe_checkout_session_id", sessionId)
    .maybeSingle();

  let order = (existingOrder as MarketplaceOrder | null) ?? null;

  // If the buyer arrived before the webhook finished delivering, verify directly with Stripe and finalize idempotently.
  if (!order && isValidStripeAccountId(accountId)) {
    const stripe = getStripeServerClient();
    if (stripe) {
      try {
        const session = await stripe.checkout.sessions.retrieve(
          sessionId,
          {},
          { stripeAccount: accountId }
        );
        if (session.payment_status === "paid") {
          const finalized = await finalizePaidCheckoutSession(session, accountId);
          order = finalized.order;
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not verify checkout session.";
        return NextResponse.json({ error: message }, { status: 500 });
      }
    }
  }

  if (!order) {
    return NextResponse.json(
      { error: "Payment is still being confirmed. Please refresh in a moment." },
      { status: 404 }
    );
  }

  const { data: listingRow } = await supabase
    .from("listings")
    .select(
      "id, title, description, price, category, seller_email, image_url, location, status, sold_at, created_at, updated_at"
    )
    .eq("id", order.listing_id)
    .maybeSingle();

  const listing = listingRow
    ? ({
        ...(listingRow as MarketplaceListing),
        price: Number((listingRow as MarketplaceListing).price),
        status: (listingRow as MarketplaceListing).status ?? "sold",
      } as MarketplaceListing)
    : null;

  return NextResponse.json({ order, listing });
}
