import Link from "next/link";
import { ImageOff } from "lucide-react";
import {
  formatListingPrice,
  formatRelativeTime,
  type MarketplaceListing,
} from "@/lib/marketplace";

interface ListingCardProps {
  listing: MarketplaceListing;
  nowMs: number | null;
}

export function ListingCard({ listing, nowMs }: ListingCardProps) {
  const formattedPrice = formatListingPrice(listing.price);
  const relativeTime = formatRelativeTime(listing.created_at, nowMs);
  const isSold = listing.status === "sold";
  const canBuyNow =
    !isSold && Boolean(listing.seller_stripe_ready) && Number(listing.price) >= 0.5;

  return (
    <Link
      href={`/listings/${listing.id}`}
      data-testid="listing-card"
      className={`group flex flex-col rounded-xl bg-white p-2.5 ring-1 ring-[#E2E6EC] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] hover:ring-[#CBD5E1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2] ${
        isSold ? "opacity-85" : ""
      }`}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[#E9ECEF]">
        {listing.image_url ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={listing.image_url}
            alt={listing.title}
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
              isSold ? "grayscale-[25%]" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#8A94A6]">
            <ImageOff className="h-7 w-7" aria-hidden="true" />
            <span className="text-xs font-medium">No photo</span>
          </div>
        )}

        {isSold ? (
          <span
            data-testid="card-sold-badge"
            className="absolute top-2 left-2 rounded-md bg-[#111827]/90 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase"
          >
            Sold
          </span>
        ) : canBuyNow ? (
          <span
            data-testid="card-buy-now-badge"
            className="absolute top-2 left-2 rounded-md bg-[#0F766E]/90 px-2 py-0.5 text-[11px] font-semibold text-white"
          >
            Buy Now
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 flex flex-1 flex-col px-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[17px] font-bold tracking-tight tabular-nums text-[#111827]">
            {formattedPrice}
          </p>
          {isSold ? (
            <span className="text-[11px] font-semibold text-[#B91C1C]">Sold</span>
          ) : null}
        </div>
        <h3 className="mt-0.5 line-clamp-2 text-[14px] leading-snug font-medium text-[#1F2937] transition-colors group-hover:text-[#1877F2]">
          {listing.title}
        </h3>
        <p className="mt-1 truncate text-xs text-[#65676B]">
          {listing.location}
          {relativeTime ? ` · ${relativeTime}` : ""}
        </p>
      </div>
    </Link>
  );
}
