import Stripe from "stripe";
import { getSupabaseClient } from "./supabase";
import {
  calculateStripeAmounts,
  isValidEmail,
  isValidStripeAccountId,
  isValidUuid,
  type MarketplaceOrder,
  type SellerAccount,
} from "./marketplace";

let stripeInstance: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getStripeServerClient(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) return null;

  if (!stripeInstance) {
    stripeInstance = new Stripe(secretKey, {
      typescript: true,
    });
  }

  return stripeInstance;
}

export function getRequestOrigin(request: Request): string {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = forwardedProto ?? "https";
    return `${proto}://${forwardedHost}`.replace(/\/$/, "");
  }

  const host = request.headers.get("host");
  if (host) {
    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    return `${isLocal ? "http" : "https"}://${host}`.replace(/\/$/, "");
  }

  return new URL(request.url).origin;
}

export async function syncSellerAccountFromStripe(
  stripeAccountId: string,
  fallbackEmail?: string
): Promise<SellerAccount | null> {
  if (!isValidStripeAccountId(stripeAccountId)) return null;

  const stripe = getStripeServerClient();
  const supabase = getSupabaseClient();
  if (!stripe || !supabase) return null;

  const account = await stripe.accounts.retrieve(stripeAccountId);
  const email = (
    fallbackEmail ??
    account.email ??
    account.metadata?.seller_email ??
    ""
  )
    .trim()
    .toLowerCase();

  const chargesEnabled = Boolean(account.charges_enabled);
  const payoutsEnabled = Boolean(account.payouts_enabled);
  const onboardingComplete = Boolean(chargesEnabled && account.details_submitted);

  // Try updating by stripe_account_id first.
  const { data: existingByAcct } = await supabase
    .from("seller_accounts")
    .select(
      "email, stripe_account_id, onboarding_complete, charges_enabled, payouts_enabled, created_at, updated_at"
    )
    .eq("stripe_account_id", stripeAccountId)
    .maybeSingle();

  if (existingByAcct) {
    const { data: updated, error: updateErr } = await supabase
      .from("seller_accounts")
      .update({
        onboarding_complete: onboardingComplete,
        charges_enabled: chargesEnabled,
        payouts_enabled: payoutsEnabled,
      })
      .eq("stripe_account_id", stripeAccountId)
      .select(
        "email, stripe_account_id, onboarding_complete, charges_enabled, payouts_enabled, created_at, updated_at"
      )
      .single();

    if (updateErr) {
      throw new Error(`Failed updating seller account: ${updateErr.message}`);
    }
    return updated as SellerAccount;
  }

  if (!isValidEmail(email)) return null;

  const { data: upserted, error: upsertErr } = await supabase
    .from("seller_accounts")
    .upsert(
      {
        email,
        stripe_account_id: stripeAccountId,
        onboarding_complete: onboardingComplete,
        charges_enabled: chargesEnabled,
        payouts_enabled: payoutsEnabled,
      },
      { onConflict: "email" }
    )
    .select(
      "email, stripe_account_id, onboarding_complete, charges_enabled, payouts_enabled, created_at, updated_at"
    )
    .single();

  if (upsertErr) {
    throw new Error(`Failed saving seller account: ${upsertErr.message}`);
  }

  return upserted as SellerAccount;
}

export async function finalizePaidCheckoutSession(
  session: Stripe.Checkout.Session,
  connectedAccountId: string
): Promise<{
  readonly order: MarketplaceOrder | null;
  readonly listingMarkedSold: boolean;
}> {
  if (session.payment_status !== "paid") {
    return { order: null, listingMarkedSold: false };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const listingId = session.metadata?.listing_id ?? "";
  if (!isValidUuid(listingId)) {
    throw new Error("Checkout session is missing a valid listing_id in metadata.");
  }

  const { data: listingRow, error: listingErr } = await supabase
    .from("listings")
    .select("id, price, seller_email, status")
    .eq("id", listingId)
    .maybeSingle();

  if (listingErr || !listingRow) {
    throw new Error(
      `Listing ${listingId} not found while finalizing order: ${listingErr?.message ?? "missing"}`
    );
  }

  // Check idempotency first: return existing order if already recorded.
  const { data: existingOrder } = await supabase
    .from("orders")
    .select(
      "id, listing_id, stripe_checkout_session_id, stripe_payment_intent_id, stripe_account_id, seller_email, buyer_email, amount_cents, platform_fee_cents, currency, status, created_at"
    )
    .eq("stripe_checkout_session_id", session.id)
    .maybeSingle();

  let recordedOrder = (existingOrder as MarketplaceOrder | null) ?? null;

  if (!recordedOrder) {
    const buyerEmailRaw =
      session.customer_details?.email ??
      session.customer_email ??
      "buyer@example.com";
    const buyerEmail = isValidEmail(buyerEmailRaw)
      ? buyerEmailRaw.trim().toLowerCase()
      : "buyer@example.com";

    const fallbackAmounts = calculateStripeAmounts(Number(listingRow.price));
    const amountCents =
      typeof session.amount_total === "number"
        ? session.amount_total
        : fallbackAmounts.amountCents;
    const feeFromMeta = Number(session.metadata?.platform_fee_cents);
    const platformFeeCents =
      Number.isFinite(feeFromMeta) && feeFromMeta >= 0
        ? Math.round(feeFromMeta)
        : fallbackAmounts.platformFeeCents;

    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null;

    const { data: insertedOrder, error: insertErr } = await supabase
      .from("orders")
      .insert({
        listing_id: listingRow.id,
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
        stripe_account_id: connectedAccountId,
        seller_email: listingRow.seller_email,
        buyer_email: buyerEmail,
        amount_cents: amountCents,
        platform_fee_cents: platformFeeCents,
        currency: (session.currency ?? "usd").toLowerCase().slice(0, 3),
        status: "paid",
      })
      .select(
        "id, listing_id, stripe_checkout_session_id, stripe_payment_intent_id, stripe_account_id, seller_email, buyer_email, amount_cents, platform_fee_cents, currency, status, created_at"
      )
      .single();

    if (insertErr) {
      // Handle race condition if webhook and success page ran concurrently.
      const { data: retryOrder } = await supabase
        .from("orders")
        .select(
          "id, listing_id, stripe_checkout_session_id, stripe_payment_intent_id, stripe_account_id, seller_email, buyer_email, amount_cents, platform_fee_cents, currency, status, created_at"
        )
        .eq("stripe_checkout_session_id", session.id)
        .maybeSingle();

      if (!retryOrder) {
        throw new Error(`Could not save order in Supabase: ${insertErr.message}`);
      }
      recordedOrder = retryOrder as MarketplaceOrder;
    } else {
      recordedOrder = insertedOrder as MarketplaceOrder;
    }
  }

  let listingMarkedSold = listingRow.status === "sold";
  if (!listingMarkedSold) {
    const { error: markErr } = await supabase
      .from("listings")
      .update({
        status: "sold",
        sold_at: new Date().toISOString(),
      })
      .eq("id", listingRow.id)
      .eq("status", "available");

    if (!markErr) {
      listingMarkedSold = true;
    }
  }

  return { order: recordedOrder, listingMarkedSold };
}
