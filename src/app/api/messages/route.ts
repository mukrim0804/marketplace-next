import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  isValidUuid,
  validateMessageInput,
  type MarketplaceMessage,
} from "@/lib/marketplace";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const listingId = searchParams.get("listingId") ?? "";

  if (!isValidUuid(listingId)) {
    return NextResponse.json(
      { error: "Valid listingId query parameter is required." },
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

  const { data, error } = await supabase
    .from("messages")
    .select("id, listing_id, buyer_email, seller_email, message, created_at")
    .eq("listing_id", listingId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { error: `Failed to load messages: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ messages: (data ?? []) as MarketplaceMessage[] });
}

export async function POST(request: NextRequest) {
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

  const validation = validateMessageInput({
    listingId: typeof body.listingId === "string" ? body.listingId : "",
    buyerEmail: typeof body.buyerEmail === "string" ? body.buyerEmail : "",
    message: typeof body.message === "string" ? body.message : "",
  });

  if (!validation.ok || !validation.normalized) {
    return NextResponse.json(
      { error: "Please check your email and message.", fieldErrors: validation.fieldErrors },
      { status: 400 }
    );
  }

  // Look up authoritative seller_email on the server rather than trusting client input.
  const { data: listingRow, error: listingErr } = await supabase
    .from("listings")
    .select("id, seller_email")
    .eq("id", validation.normalized.listing_id)
    .maybeSingle();

  if (listingErr) {
    return NextResponse.json(
      { error: `Could not verify listing: ${listingErr.message}` },
      { status: 500 }
    );
  }

  if (!listingRow) {
    return NextResponse.json(
      { error: "This listing no longer exists." },
      { status: 404 }
    );
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      listing_id: validation.normalized.listing_id,
      buyer_email: validation.normalized.buyer_email,
      seller_email: listingRow.seller_email,
      message: validation.normalized.message,
    })
    .select("id, listing_id, buyer_email, seller_email, message, created_at")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: `Could not send message: ${error?.message ?? "Unknown error"}` },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { message: data as MarketplaceMessage },
    { status: 201 }
  );
}
