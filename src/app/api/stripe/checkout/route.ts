import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  getRequestOrigin,
  getStripeServerClient,
  syncSellerAccountFromStripe,
} from "@/lib/stripe";
import {
  MIN_STRIPE_CHECKOUT_CENTS,
  calculateStripeAmounts,
  isValidUuid,
  type MarketplaceListing,
  type SellerAccount,
} from "@/lib/marketplace";

export async function POST(request: NextRequest) {
  const stripe = getStripeServerClient();
  if (!stripe) {
    return NextResponse.json(
      {
        error:
          "Stripe Checkout is not configured on the server yet. Add STRIPE_SECRET_KEY in environment variables.",
      },
      { status: 503 }
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const listingId = typeof body.listingId === "string" ? body.listingId.trim() : "";
  if (!isValidUuid(listingId)) {
    return NextResponse.json(
      { error: "Valid listingId is required." },
      { status: 400 }
    );
  }

  const { data: listingRow, error: listingErr } = await supabase
    .from("listings")
    .select(
      "id, title, description, price, category, seller_email, image_url, location, status"
    )
    .eq("id", listingId)
    .maybeSingle();

  if (listingErr || !listingRow) {
    return NextResponse.json(
      { error: "Listing not found." },
      { status: 404 }
    );
  }

  const listing = listingRow as MarketplaceListing;
  if (listing.status === "sold") {
    return NextResponse.json(
      { error: "This listing has already been sold." },
      { status: 409 }
    );
  }

  const { amountCents, platformFeeCents } = calculateStripeAmounts(
    Number(listing.price)
  );
  if (amountCents < MIN_STRIPE_CHECKOUT_CENTS) {
    return NextResponse.json(
      { error: "Listings priced below $0.50 cannot be checked out via Stripe." },
      { status: 400 }
    );
  }

  const { data: sellerRow } = await supabase
    .from("seller_accounts")
    .select(
      "email, stripe_account_id, onboarding_complete, charges_enabled, payouts_enabled, created_at, updated_at"
    )
    .eq("email", listing.seller_email.toLowerCase())
    .maybeSingle();

  let sellerAccount = (sellerRow as SellerAccount | null) ?? null;

  if (!sellerAccount) {
    return NextResponse.json(
      { error: "This seller has not completed Stripe Connect onboarding yet." },
      { status: 400 }
    );
  }

  if (!sellerAccount.onboarding_complete) {
    const refreshed = await syncSellerAccountFromStripe(
      sellerAccount.stripe_account_id,
      sellerAccount.email
    );
    if (refreshed) sellerAccount = refreshed;
  }

  if (!sellerAccount.onboarding_complete) {
    return NextResponse.json(
      { error: "This seller's Stripe Connect onboarding is not complete yet." },
      { status: 400 }
    );
  }

  try {
    const origin = getRequestOrigin(request);
    const encodedAccount = encodeURIComponent(sellerAccount.stripe_account_id);

    // Direct charge on the seller's connected account with a 10% platform application fee.
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: amountCents,
              product_data: {
                name: listing.title,
                description: `${listing.category} · ${listing.location}`,
                ...(listing.image_url ? { images: [listing.image_url] } : {}),
              },
            },
            quantity: 1,
          },
        ],
        payment_intent_data: {
          application_fee_amount: platformFeeCents,
        },
        metadata: {
          listing_id: listing.id,
          seller_email: listing.seller_email,
          stripe_account_id: sellerAccount.stripe_account_id,
          platform_fee_cents: String(platformFeeCents),
        },
        success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}&account=${encodedAccount}`,
        cancel_url: `${origin}/listings/${listing.id}?checkout=cancelled`,
      },
      {
        stripeAccount: sellerAccount.stripe_account_id,
      }
    );

    if (!session.url) {
      return NextResponse.json(
        { error: "Stripe did not return a Checkout URL." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create Stripe Checkout session.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
