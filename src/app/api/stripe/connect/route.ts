import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  getRequestOrigin,
  getStripeServerClient,
  syncSellerAccountFromStripe,
} from "@/lib/stripe";
import {
  isValidEmail,
  type MarketplaceListing,
  type SellerAccount,
} from "@/lib/marketplace";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const emailRaw = (searchParams.get("email") ?? "").trim().toLowerCase();

  if (!isValidEmail(emailRaw)) {
    return NextResponse.json(
      { error: "Enter a valid seller email address." },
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

  const [{ data: sellerRow }, { data: sellerListings }] = await Promise.all([
    supabase
      .from("seller_accounts")
      .select(
        "email, stripe_account_id, onboarding_complete, charges_enabled, payouts_enabled, created_at, updated_at"
      )
      .eq("email", emailRaw)
      .maybeSingle(),
    supabase
      .from("listings")
      .select(
        "id, title, description, price, category, seller_email, image_url, location, status, sold_at, created_at, updated_at"
      )
      .eq("seller_email", emailRaw)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  let sellerAccount = (sellerRow as SellerAccount | null) ?? null;

  // Live-refresh Stripe Connect status if an account exists and Stripe is configured.
  if (sellerAccount && getStripeServerClient()) {
    try {
      const synced = await syncSellerAccountFromStripe(
        sellerAccount.stripe_account_id,
        emailRaw
      );
      if (synced) sellerAccount = synced;
    } catch {
      // Keep stored status if Stripe sandbox cannot be reached transiently.
    }
  }

  const listings = ((sellerListings ?? []) as MarketplaceListing[]).map((item) => ({
    ...item,
    price: Number(item.price),
    status: item.status ?? "available",
    sold_at: item.sold_at ?? null,
    seller_stripe_ready: Boolean(sellerAccount?.onboarding_complete),
  }));

  return NextResponse.json({ sellerAccount, listings });
}

export async function POST(request: NextRequest) {
  const stripe = getStripeServerClient();
  if (!stripe) {
    return NextResponse.json(
      {
        error:
          "Stripe is not configured on the server yet. Add STRIPE_SECRET_KEY in .env.local or Vercel Environment Variables.",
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

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: "Enter a valid email address matching your listings." },
      { status: 400 }
    );
  }

  try {
    const { data: existingSeller } = await supabase
      .from("seller_accounts")
      .select(
        "email, stripe_account_id, onboarding_complete, charges_enabled, payouts_enabled, created_at, updated_at"
      )
      .eq("email", email)
      .maybeSingle();

    let stripeAccountId = (existingSeller as SellerAccount | null)?.stripe_account_id;

    if (!stripeAccountId) {
      // Standard accounts work cleanly in new Stripe sandboxes without losses-collector errors.
      const account = await stripe.accounts.create({
        type: "standard",
        email,
        metadata: {
          seller_email: email,
        },
      });
      stripeAccountId = account.id;

      const { error: saveErr } = await supabase.from("seller_accounts").upsert(
        {
          email,
          stripe_account_id: stripeAccountId,
          onboarding_complete: Boolean(
            account.charges_enabled && account.details_submitted
          ),
          charges_enabled: Boolean(account.charges_enabled),
          payouts_enabled: Boolean(account.payouts_enabled),
        },
        { onConflict: "email" }
      );

      if (saveErr) {
        return NextResponse.json(
          { error: `Failed to save connected seller account: ${saveErr.message}` },
          { status: 500 }
        );
      }
    }

    const origin = getRequestOrigin(request);
    const encodedEmail = encodeURIComponent(email);
    const encodedAccount = encodeURIComponent(stripeAccountId);

    const accountLink = await stripe.accountLinks.create({
      account: stripeAccountId,
      refresh_url: `${origin}/connect?refresh=1&email=${encodedEmail}`,
      return_url: `${origin}/connect/return?account=${encodedAccount}&email=${encodedEmail}`,
      type: "account_onboarding",
    });

    return NextResponse.json({
      url: accountLink.url,
      accountId: stripeAccountId,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not start Stripe Connect onboarding.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
