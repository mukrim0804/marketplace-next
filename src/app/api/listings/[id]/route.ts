import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  isValidUuid,
  type MarketplaceListing,
  type MarketplaceMessage,
  type MarketplaceOrder,
  type SellerAccount,
} from "@/lib/marketplace";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  const [listingResult, messagesResult, orderResult] = await Promise.all([
    supabase
      .from("listings")
      .select(
        "id, title, description, price, category, seller_email, image_url, location, status, sold_at, created_at, updated_at"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, listing_id, buyer_email, seller_email, message, created_at")
      .eq("listing_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("orders")
      .select(
        "id, listing_id, stripe_checkout_session_id, stripe_payment_intent_id, stripe_account_id, seller_email, buyer_email, amount_cents, platform_fee_cents, currency, status, created_at"
      )
      .eq("listing_id", id)
      .eq("status", "paid")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (listingResult.error) {
    return NextResponse.json(
      { error: `Failed to fetch listing: ${listingResult.error.message}` },
      { status: 500 }
    );
  }

  if (!listingResult.data) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const rawListing = listingResult.data as MarketplaceListing;

  const { data: sellerRow } = await supabase
    .from("seller_accounts")
    .select(
      "email, stripe_account_id, onboarding_complete, charges_enabled, payouts_enabled, created_at, updated_at"
    )
    .eq("email", rawListing.seller_email.toLowerCase())
    .maybeSingle();

  const sellerAccount = (sellerRow as SellerAccount | null) ?? null;

  const listing: MarketplaceListing = {
    ...rawListing,
    price: Number(rawListing.price),
    status: rawListing.status ?? "available",
    sold_at: rawListing.sold_at ?? null,
    seller_stripe_ready: Boolean(sellerAccount?.onboarding_complete),
  };

  const messages = (messagesResult.data ?? []) as MarketplaceMessage[];
  const order = (orderResult.data as MarketplaceOrder | null) ?? null;

  return NextResponse.json({ listing, messages, sellerAccount, order });
}
