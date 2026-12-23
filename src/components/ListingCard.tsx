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

  return (
    <Link
      href={`/listings/${listing.id}`}
      data-testid="listing-card"
      className="group flex flex-col rounded-xl bg-white p-2.5 ring-1 ring-[#E2E6EC] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] hover:ring-[#CBD5E1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2]"
    >
      <div className="aspect-square w-full overflow-hidden rounded-lg bg-[#E9ECEF]">
        {listing.image_url ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={listing.image_url}
            alt={listing.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#8A94A6]">
            <ImageOff className="h-7 w-7" aria-hidden="true" />
            <span className="text-xs font-medium">No photo</span>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex flex-1 flex-col px-0.5">
        <p className="text-[17px] font-bold tracking-tight tabular-nums text-[#111827]">
          {formattedPrice}
        </p>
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
