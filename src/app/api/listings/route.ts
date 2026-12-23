import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import {
  filterAndSortListings,
  isMarketplaceCategory,
  isValidSortOption,
  validateListingInput,
  type MarketplaceListing,
} from "@/lib/marketplace";

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const categoryParam = searchParams.get("category");
  const queryParam = searchParams.get("q") ?? "";
  const sortParam = searchParams.get("sort");

  const category =
    categoryParam && isMarketplaceCategory(categoryParam) ? categoryParam : "All";
  const sort = isValidSortOption(sortParam) ? sortParam : "newest";

  let query = supabase
    .from("listings")
    .select(
      "id, title, description, price, category, seller_email, image_url, location, status, sold_at, created_at, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (category !== "All") {
    query = query.eq("category", category);
  }

  const [{ data, error }, { data: readySellers }] = await Promise.all([
    query,
    supabase
      .from("seller_accounts")
      .select("email")
      .eq("onboarding_complete", true),
  ]);
  if (error) {
    return NextResponse.json(
      { error: `Failed to fetch listings: ${error.message}` },
      { status: 500 }
    );
  }

  const readyEmailSet = new Set(
    ((readySellers ?? []) as Array<{ email: string }>).map((row) =>
      row.email.toLowerCase()
    )
  );

  const normalized = ((data ?? []) as MarketplaceListing[]).map((row) => ({
    ...row,
    price: Number(row.price),
    status: row.status ?? "available",
    sold_at: row.sold_at ?? null,
    seller_stripe_ready: readyEmailSet.has(row.seller_email.toLowerCase()),
  }));

  const listings = filterAndSortListings(normalized, {
    category,
    query: queryParam,
    sort,
  });

  return NextResponse.json({ listings });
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

  const validation = validateListingInput({
    title: typeof body.title === "string" ? body.title : "",
    description: typeof body.description === "string" ? body.description : "",
    price:
      typeof body.price === "number" || typeof body.price === "string"
        ? body.price
        : "",
    category: typeof body.category === "string" ? body.category : "",
    sellerEmail: typeof body.sellerEmail === "string" ? body.sellerEmail : "",
    location: typeof body.location === "string" ? body.location : undefined,
  });

  if (!validation.ok || !validation.normalized) {
    return NextResponse.json(
      { error: "Please fix the highlighted fields.", fieldErrors: validation.fieldErrors },
      { status: 400 }
    );
  }

  let imageUrl: string | null = null;
  if (typeof body.imageUrl === "string" && body.imageUrl.trim() !== "") {
    const trimmedUrl = body.imageUrl.trim();
    if (!/^https:\/\//i.test(trimmedUrl)) {
      return NextResponse.json(
        { error: "Listing photo URL must use HTTPS." },
        { status: 400 }
      );
    }
    imageUrl = trimmedUrl;
  }

  const { data, error } = await supabase
    .from("listings")
    .insert({
      ...validation.normalized,
      image_url: imageUrl,
    })
    .select(
      "id, title, description, price, category, seller_email, image_url, location, status, sold_at, created_at, updated_at"
    )
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: `Could not create listing: ${error?.message ?? "Unknown error"}` },
      { status: 500 }
    );
  }

  const listing: MarketplaceListing = {
    ...(data as MarketplaceListing),
    price: Number((data as MarketplaceListing).price),
  };

  return NextResponse.json({ listing }, { status: 201 });
}
