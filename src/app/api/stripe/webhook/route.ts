import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  finalizePaidCheckoutSession,
  getStripeServerClient,
  syncSellerAccountFromStripe,
} from "@/lib/stripe";
import { isValidStripeAccountId } from "@/lib/marketplace";

export async function POST(request: Request) {
  const stripe = getStripeServerClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook environment variables are not configured." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Invalid Stripe webhook signature.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const connectedAccountId =
        event.account ?? session.metadata?.stripe_account_id ?? "";

      if (isValidStripeAccountId(connectedAccountId)) {
        await finalizePaidCheckoutSession(session, connectedAccountId);
      }
    } else if (event.type === "account.updated") {
      const account = event.data.object as Stripe.Account;
      if (isValidStripeAccountId(account.id)) {
        await syncSellerAccountFromStripe(account.id, account.email ?? undefined);
      }
    }

    return NextResponse.json({ received: true, type: event.type });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Webhook handler failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
