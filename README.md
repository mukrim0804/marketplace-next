# Marketplace (Next.js 16 + React 19 + Supabase)

A local classifieds marketplace inspired by Facebook Marketplace. Visitors can browse items by category, filter with keyword search, publish listings with photos and live preview, inspect dedicated item detail pages, and message sellers directly with no sign-in required.

## Features

- **Browse, Category Filter, Search & Sort (`/`):** Responsive grid of listings with a sticky category sidebar on desktop, horizontal category pills on mobile, live keyword search, price/date sorting, and live Supabase Realtime updates when new listings are posted.
- **Create Listing with Photo Upload & Live Preview (`/create`):** Upload a photo up to 5 MB (JPEG, PNG, WebP, GIF) to Supabase Storage (`listing-images`), enter title, price (`0` renders as `Free`), category, location, seller email, and description with instant live preview and field-level validation.
- **Dedicated Listing Detail Page (`/listings/[id]`):** Full-size product photo stage, category breadcrumb, listing timestamp and location, seller card, and a **Message Seller** form with quick-fill prompts.
- **Persistent Seller Messaging (`/api/messages`):** Buyer messages are validated on the server, paired against the authoritative listing seller email in Postgres, stored in `public.messages`, and displayed cleanly across page reloads.

## Tech Stack

- **Frontend:** Next.js 16.5 (App Router), React 19.3, Strict TypeScript, Tailwind CSS v4, Lucide React
- **Backend & Storage:** Supabase Postgres (with Row Level Security and composite indexes), Supabase Realtime, Supabase Storage (`listing-images` public bucket)
- **Verification:** Node native unit tests (`node:test`), TypeScript `tsc --noEmit`, ESLint, production `next build`, and Playwright end-to-end verification

## Database Schema

The full schema, indexes, RLS policies, Realtime publication, and Storage bucket rules live in [supabase/migrations/20261223_create_marketplace_schema_and_storage.sql](supabase/migrations/20261223_create_marketplace_schema_and_storage.sql):

- `public.listings` (`id`, `title`, `description`, `price`, `category`, `seller_email`, `image_url`, `location`, `created_at`, `updated_at`)
- `public.messages` (`id`, `listing_id` FK with cascade delete, `buyer_email`, `seller_email`, `message`, `created_at`)
- Public Storage bucket `listing-images` with 5 MB file limit and strict MIME/path checks

## Local Setup

1. Copy `.env.example` to `.env.local` and set your Supabase credentials:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
   ```
2. Apply `supabase/migrations/20261223_create_marketplace_schema_and_storage.sql` to your Supabase project.
3. Install dependencies and run locally:
   ```bash
   npm install
   npm run dev
   ```

## Verification Scripts

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```
