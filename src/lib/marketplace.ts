export const LISTING_IMAGE_BUCKET = "listing-images";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 120;
export const MIN_TITLE_LENGTH = 2;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_LOCATION_LENGTH = 120;
export const MAX_MESSAGE_LENGTH = 1000;
export const MIN_MESSAGE_LENGTH = 2;
export const MAX_PRICE = 9_999_999.99;
export const DEFAULT_LOCATION = "Palo Alto, CA";
export const PLATFORM_FEE_RATE = 0.1;
export const MIN_STRIPE_CHECKOUT_CENTS = 50;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MARKETPLACE_CATEGORIES = [
  "Vehicles",
  "Property Rentals",
  "Apparel",
  "Classifieds",
  "Electronics",
  "Entertainment",
  "Family",
  "Free Stuff",
  "Garden & Outdoor",
  "Hobbies",
  "Home Goods",
  "Home Improvement",
  "Home Sales",
  "Musical Instruments",
  "Office Supplies",
  "Pet Supplies",
  "Sporting Goods",
  "Toys & Games",
] as const;

export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number];

export type ListingSortOption = "newest" | "price_asc" | "price_desc";
export type ListingStatus = "available" | "sold";

export interface MarketplaceListing {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly price: number;
  readonly category: MarketplaceCategory;
  readonly seller_email: string;
  readonly image_url: string | null;
  readonly location: string;
  readonly status: ListingStatus;
  readonly sold_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly seller_stripe_ready?: boolean;
}

export interface SellerAccount {
  readonly email: string;
  readonly stripe_account_id: string;
  readonly onboarding_complete: boolean;
  readonly charges_enabled: boolean;
  readonly payouts_enabled: boolean;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface MarketplaceOrder {
  readonly id: string;
  readonly listing_id: string;
  readonly stripe_checkout_session_id: string;
  readonly stripe_payment_intent_id: string | null;
  readonly stripe_account_id: string;
  readonly seller_email: string;
  readonly buyer_email: string;
  readonly amount_cents: number;
  readonly platform_fee_cents: number;
  readonly currency: string;
  readonly status: "paid" | "pending" | "refunded";
  readonly created_at: string;
}

export interface MarketplaceMessage {
  readonly id: string;
  readonly listing_id: string;
  readonly buyer_email: string;
  readonly seller_email: string;
  readonly message: string;
  readonly created_at: string;
}

export interface ListingInput {
  readonly title: string;
  readonly description: string;
  readonly price: string | number;
  readonly category: string;
  readonly sellerEmail: string;
  readonly location?: string;
}

export interface ListingValidationResult {
  readonly ok: boolean;
  readonly fieldErrors: Partial<
    Record<"title" | "price" | "category" | "sellerEmail" | "location" | "description", string>
  >;
  readonly normalized?: {
    readonly title: string;
    readonly description: string;
    readonly price: number;
    readonly category: MarketplaceCategory;
    readonly seller_email: string;
    readonly location: string;
  };
}

export interface MessageInput {
  readonly listingId: string;
  readonly buyerEmail: string;
  readonly message: string;
}

export interface MessageValidationResult {
  readonly ok: boolean;
  readonly fieldErrors: Partial<Record<"listingId" | "buyerEmail" | "message", string>>;
  readonly normalized?: {
    readonly listing_id: string;
    readonly buyer_email: string;
    readonly message: string;
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STRIPE_ACCOUNT_REGEX = /^acct_[A-Za-z0-9]+$/;
const STRIPE_SESSION_REGEX = /^cs_[A-Za-z0-9_]+$/;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isValidStripeAccountId(value: string): boolean {
  return STRIPE_ACCOUNT_REGEX.test(value.trim());
}

export function isValidCheckoutSessionId(value: string): boolean {
  return STRIPE_SESSION_REGEX.test(value.trim());
}

export function calculateStripeAmounts(priceDollars: number): {
  readonly amountCents: number;
  readonly platformFeeCents: number;
  readonly sellerPayoutCents: number;
} {
  const safeDollars = Number.isFinite(priceDollars) && priceDollars > 0 ? priceDollars : 0;
  const amountCents = Math.round(safeDollars * 100);
  const platformFeeCents = Math.round(amountCents * PLATFORM_FEE_RATE);
  const sellerPayoutCents = Math.max(0, amountCents - platformFeeCents);
  return { amountCents, platformFeeCents, sellerPayoutCents };
}

export function formatCentsUsd(cents: number): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeCents / 100);
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length <= 255 && EMAIL_REGEX.test(trimmed);
}

export function isMarketplaceCategory(value: string): value is MarketplaceCategory {
  return (MARKETPLACE_CATEGORIES as readonly string[]).includes(value);
}

export function isValidSortOption(value: string | null): value is ListingSortOption {
  return value === "newest" || value === "price_asc" || value === "price_desc";
}

export function validateListingInput(input: ListingInput): ListingValidationResult {
  const fieldErrors: ListingValidationResult["fieldErrors"] = {};

  const title = input.title.trim();
  if (title.length < MIN_TITLE_LENGTH) {
    fieldErrors.title = `Title must be at least ${MIN_TITLE_LENGTH} characters.`;
  } else if (title.length > MAX_TITLE_LENGTH) {
    fieldErrors.title = `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`;
  }

  const description = input.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    fieldErrors.description = `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
  }

  const rawPrice =
    typeof input.price === "number" ? String(input.price) : input.price.trim();
  const parsedPrice = rawPrice === "" ? Number.NaN : Number(rawPrice);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    fieldErrors.price = "Enter a valid non-negative price (use 0 for Free).";
  } else if (parsedPrice > MAX_PRICE) {
    fieldErrors.price = `Price cannot exceed $${MAX_PRICE.toLocaleString("en-US")}.`;
  }

  const category = input.category.trim();
  if (!isMarketplaceCategory(category)) {
    fieldErrors.category = "Select a valid Marketplace category.";
  }

  const sellerEmail = input.sellerEmail.trim().toLowerCase();
  if (!isValidEmail(sellerEmail)) {
    fieldErrors.sellerEmail = "Enter a valid seller email address.";
  }

  const location = (input.location ?? DEFAULT_LOCATION).trim() || DEFAULT_LOCATION;
  if (location.length < 2 || location.length > MAX_LOCATION_LENGTH) {
    fieldErrors.location = `Location must be between 2 and ${MAX_LOCATION_LENGTH} characters.`;
  }

  if (Object.keys(fieldErrors).length > 0 || !isMarketplaceCategory(category)) {
    return { ok: false, fieldErrors };
  }

  const roundedPrice = Math.round(parsedPrice * 100) / 100;

  return {
    ok: true,
    fieldErrors: {},
    normalized: {
      title,
      description,
      price: roundedPrice,
      category,
      seller_email: sellerEmail,
      location,
    },
  };
}

export function validateMessageInput(input: MessageInput): MessageValidationResult {
  const fieldErrors: MessageValidationResult["fieldErrors"] = {};

  const listingId = input.listingId.trim();
  if (!isValidUuid(listingId)) {
    fieldErrors.listingId = "Invalid listing identifier.";
  }

  const buyerEmail = input.buyerEmail.trim().toLowerCase();
  if (!isValidEmail(buyerEmail)) {
    fieldErrors.buyerEmail = "Enter a valid email address so the seller can reply.";
  }

  const message = input.message.trim();
  if (message.length < MIN_MESSAGE_LENGTH) {
    fieldErrors.message = "Write a short message for the seller.";
  } else if (message.length > MAX_MESSAGE_LENGTH) {
    fieldErrors.message = `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    fieldErrors: {},
    normalized: {
      listing_id: listingId,
      buyer_email: buyerEmail,
      message,
    },
  };
}

export function validateImageMeta(file: {
  readonly type: string;
  readonly size: number;
}): string | null {
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "Upload a JPEG, PNG, WebP, or GIF image.";
  }
  if (file.size <= 0) {
    return "Selected image file is empty.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Image must be 5 MB or smaller.";
  }
  return null;
}

export function buildListingImagePath(mimeType: string, token: string): string | null {
  const extByMime: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  const ext = extByMime[mimeType];
  if (!ext) return null;

  const cleanToken = token.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  if (!cleanToken) return null;
  return `uploads/${cleanToken}.${ext}`;
}

export function formatListingPrice(price: number | string): string {
  const numeric = typeof price === "number" ? price : Number(price);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return "Free";
  }
  const hasCents = Math.abs(numeric % 1) > 0.001;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function formatRelativeTime(isoDate: string, nowMs: number | null): string {
  const timestamp = Date.parse(isoDate);
  if (Number.isNaN(timestamp)) return "";
  if (nowMs === null) {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(new Date(timestamp));
  }

  const diffSec = Math.max(0, Math.floor((nowMs - timestamp) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}

export function filterAndSortListings(
  listings: readonly MarketplaceListing[],
  options: {
    readonly category: MarketplaceCategory | "All";
    readonly query: string;
    readonly sort: ListingSortOption;
  }
): MarketplaceListing[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  const filtered = listings.filter((listing) => {
    if (options.category !== "All" && listing.category !== options.category) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = `${listing.title} ${listing.description} ${listing.location} ${listing.category}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return [...filtered].sort((a, b) => {
    if (options.sort === "price_asc") {
      return Number(a.price) - Number(b.price);
    }
    if (options.sort === "price_desc") {
      return Number(b.price) - Number(a.price);
    }
    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });
}

export function mergeListing(
  existing: readonly MarketplaceListing[],
  incoming: MarketplaceListing
): MarketplaceListing[] {
  const withoutDup = existing.filter((item) => item.id !== incoming.id);
  return [incoming, ...withoutDup].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  );
}

export function sortMarketplaceCategories(
  counts: Readonly<Record<string, number>>
): MarketplaceCategory[] {
  return [...MARKETPLACE_CATEGORIES].sort((a, b) => {
    const countDiff = (counts[b] ?? 0) - (counts[a] ?? 0);
    if (countDiff !== 0) return countDiff;
    return a.localeCompare(b);
  });
}

export function getSellerDisplayName(email: string): string {
  const localPart = email.split("@")[0] ?? "Seller";
  const words = localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
  return words.length > 0 ? words.join(" ") : "Marketplace Seller";
}

export function getSellerInitials(email: string): string {
  const name = getSellerDisplayName(email);
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}
