# Marketplace with Stripe Connect (Next.js 16 + React 19 + Supabase)

A local classifieds marketplace inspired by Facebook Marketplace, extended with Stripe Connect seller onboarding, direct Buy Now checkout with a 10% platform fee, and verified webhook order fulfillment.

## Features

- **Browse, Category Filter, Search & Sort (`/`):** Responsive grid of listings with a sticky category sidebar on desktop, horizontal category pills on mobile (sorted by listing count then A-Z), live keyword search, price/date sorting, Sold and Buy Now status badges, and Supabase Realtime updates.
- **Create Listing with Photo Upload & Live Preview (`/create`):** Upload a photo up to 5 MB (JPEG, PNG, WebP, GIF) to Supabase Storage (`listing-images`), enter title, price (`0` renders as `Free`), category, location, seller email, and description with instant live preview and field-level validation.
- **Seller Onboarding with Stripe Connect (`/connect` & `/connect/return`):** Sellers enter the email used on their listings, complete Stripe Standard hosted onboarding in sandbox mode, and their connected account ID (`acct_...`) and payout status are stored in `public.seller_accounts`.
- **Direct Buy Now Checkout & Platform Fee (`/listings/[id]` & `/api/stripe/checkout`):** Listings from onboarded sellers show a **Buy Now** button that launches Stripe Checkout using direct charges on the connected account with a 10% platform `application_fee_amount`. Non-onboarded listings cannot be purchased directly.
- **Verified Webhook Fulfillment & Order Confirmation (`/api/stripe/webhook` & `/checkout/success`):** Verifies Stripe webhook signatures (`checkout.session.completed` and `account.updated`), records the paid order in `public.orders`, marks the listing `sold` in `public.listings`, and renders a full payment/fee breakdown on the success page.
- **Persistent Seller Messaging (`/api/messages`):** Server-validated buyer-to-seller inquiries stored in `public.messages`.

## Tech Stack

- **Frontend:** Next.js 16.5 (App Router), React 19.3, Strict TypeScript, Tailwind CSS v4, Lucide React
- **Backend & Storage:** Supabase Postgres (with Row Level Security and composite indexes), Supabase Realtime, Supabase Storage (`listing-images`)
- **Payments:** Official `stripe` Node SDK (Stripe Connect Standard Accounts, Direct Charges Checkout, Connect Webhooks)

## Database Migrations

- [supabase/migrations/20261223_create_marketplace_schema_and_storage.sql](supabase/migrations/20261223_create_marketplace_schema_and_storage.sql) (`listings`, `messages`, Storage bucket `listing-images`)
- [supabase/migrations/20261223_add_stripe_connect_and_orders.sql](supabase/migrations/20261223_add_stripe_connect_and_orders.sql) (`seller_accounts`, `orders`, `listings.status` & `listings.sold_at`)

## Environment Variables

Copy `.env.example` to `.env.local` (never commit `.env.local` or real Stripe keys):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
STRIPE_SECRET_KEY=sk_test_your_secret_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_signing_secret_here
```

## Registering the Production Connect Webhook

Once deployed to your public Vercel production URL, register the Connect webhook endpoint (`connect: true`):

```bash
STRIPE_SECRET_KEY=sk_test_... node scripts/register-stripe-webhook.mjs https://your-app.vercel.app/api/stripe/webhook
```

Copy the printed `STRIPE_WEBHOOK_SECRET` (`whsec_...`) into Vercel Environment Variables and redeploy.

## Verification Scripts

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```
