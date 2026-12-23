import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  isValidUuid,
  type MarketplaceListing,
  type MarketplaceMessage,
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

  const [listingResult, messagesResult] = await Promise.all([
    supabase
      .from("listings")
      .select(
        "id, title, description, price, category, seller_email, image_url, location, created_at, updated_at"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, listing_id, buyer_email, seller_email, message, created_at")
      .eq("listing_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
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

  const listing: MarketplaceListing = {
    ...(listingResult.data as MarketplaceListing),
    price: Number((listingResult.data as MarketplaceListing).price),
  };

  const messages = (messagesResult.data ?? []) as MarketplaceMessage[];

  return NextResponse.json({ listing, messages });
}
