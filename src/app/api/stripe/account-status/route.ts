import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  getStripeServerClient,
  syncSellerAccountFromStripe,
} from "@/lib/stripe";
import {
  isValidEmail,
  isValidStripeAccountId,
  type MarketplaceListing,
} from "@/lib/marketplace";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const accountId = (searchParams.get("account") ?? "").trim();
  const emailParam = (searchParams.get("email") ?? "").trim().toLowerCase();

  if (!isValidStripeAccountId(accountId)) {
    return NextResponse.json(
      { error: "Valid Stripe connected account ID is required." },
      { status: 400 }
    );
  }

  if (!getStripeServerClient()) {
    return NextResponse.json(
      { error: "Stripe is not configured on the server yet." },
      { status: 503 }
    );
  }

  try {
    const sellerAccount = await syncSellerAccountFromStripe(
      accountId,
      isValidEmail(emailParam) ? emailParam : undefined
    );

    if (!sellerAccount) {
      return NextResponse.json(
        { error: "Connected seller account not found." },
        { status: 404 }
      );
    }

    const supabase = getSupabaseClient();
    let listings: MarketplaceListing[] = [];

    if (supabase) {
      const { data } = await supabase
        .from("listings")
        .select(
          "id, title, description, price, category, seller_email, image_url, location, status, sold_at, created_at, updated_at"
        )
        .eq("seller_email", sellerAccount.email)
        .order("created_at", { ascending: false })
        .limit(50);

      listings = ((data ?? []) as MarketplaceListing[]).map((row) => ({
        ...row,
        price: Number(row.price),
        status: row.status ?? "available",
        sold_at: row.sold_at ?? null,
        seller_stripe_ready: sellerAccount.onboarding_complete,
      }));
    }

    return NextResponse.json({ sellerAccount, listings });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not verify Stripe account status.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
