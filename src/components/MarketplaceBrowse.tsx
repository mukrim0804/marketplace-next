"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, MapPin, Plus, RotateCcw, SearchX } from "lucide-react";
import { useListings } from "@/hooks/useListings";
import {
  filterAndSortListings,
  isMarketplaceCategory,
  type ListingSortOption,
  type MarketplaceCategory,
} from "@/lib/marketplace";
import { MarketplaceHeader } from "./MarketplaceHeader";
import { CategorySidebar } from "./CategorySidebar";
import { ListingCard } from "./ListingCard";

export function MarketplaceBrowse() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("category");
  const initialCategory: MarketplaceCategory | "All" =
    initialParam && isMarketplaceCategory(initialParam) ? initialParam : "All";

  const { listings, loading, error, realtimeState, nowMs, refresh } = useListings();
  const [selectedCategory, setSelectedCategory] = useState<
    MarketplaceCategory | "All"
  >(initialCategory);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState<ListingSortOption>("newest");

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const listing of listings) {
      counts[listing.category] = (counts[listing.category] ?? 0) + 1;
    }
    return counts;
  }, [listings]);

  const visibleListings = useMemo(
    () =>
      filterAndSortListings(listings, {
        category: selectedCategory,
        query: searchQuery,
        sort: sortOption,
      }),
    [listings, selectedCategory, searchQuery, sortOption]
  );

  const hasFilters = selectedCategory !== "All" || searchQuery.trim() !== "";

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-[#111827]">
      <MarketplaceHeader
        showSearch
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        realtimeState={realtimeState}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:gap-6">
          <CategorySidebar
            selectedCategory={selectedCategory}
            categoryCounts={categoryCounts}
            totalCount={listings.length}
            onSelectCategory={setSelectedCategory}
          />

          <section aria-label="Marketplace listings" className="min-w-0 flex-1">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
                  {selectedCategory === "All" ? "Today's picks" : selectedCategory}
                </h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[#65676B]">
                  <MapPin className="h-3.5 w-3.5 text-[#1877F2]" aria-hidden="true" />
                  <span>Palo Alto &amp; Bay Area</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {visibleListings.length}{" "}
                    {visibleListings.length === 1 ? "listing" : "listings"}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("All");
                      setSearchQuery("");
                    }}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCE1E8] bg-white px-3 text-xs font-semibold text-[#374151] transition-colors hover:bg-[#F9FAFB]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear filters</span>
                  </button>
                ) : null}

                <label htmlFor="sort-listings" className="sr-only">
                  Sort listings
                </label>
                <div className="relative flex items-center">
                  <ArrowUpDown
                    className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#65676B]"
                    aria-hidden="true"
                  />
                  <select
                    id="sort-listings"
                    value={sortOption}
                    onChange={(event) =>
                      setSortOption(event.target.value as ListingSortOption)
                    }
                    className="min-h-10 cursor-pointer rounded-lg border border-[#DCE1E8] bg-white py-2 pl-8 pr-3 text-xs font-semibold text-[#1F2937] focus:border-[#1877F2] focus:outline-none"
                  >
                    <option value="newest">Newest first</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                </div>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#991B1B]"
              >
                <p className="font-semibold">Unable to load listings</p>
                <p className="mt-1 text-xs">{error}</p>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="mt-3 inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-[#DC2626] bg-white px-3.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                >
                  Retry
                </button>
              </div>
            ) : loading && listings.length === 0 ? (
              <div
                aria-label="Loading marketplace listings"
                className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4"
              >
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-white p-2.5 ring-1 ring-[#E2E6EC]"
                  >
                    <div className="aspect-square w-full animate-pulse rounded-lg bg-[#E4E6EB]" />
                    <div className="mt-2.5 h-5 w-20 animate-pulse rounded bg-[#E4E6EB]" />
                    <div className="mt-1.5 h-4 w-full animate-pulse rounded bg-[#EFF1F4]" />
                    <div className="mt-1.5 h-3.5 w-2/3 animate-pulse rounded bg-[#EFF1F4]" />
                  </div>
                ))}
              </div>
            ) : visibleListings.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#DCE1E8] bg-white px-6 py-14 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F0F2F5] text-[#65676B]">
                  <SearchX className="h-6 w-6" aria-hidden="true" />
                </span>
                <h2 className="mt-3 text-base font-semibold text-[#111827]">
                  No listings found
                </h2>
                <p className="mt-1 max-w-sm text-sm text-[#65676B]">
                  {hasFilters
                    ? "Try a different keyword or browse another category, or post the first item here."
                    : "Be the first to share an item on the marketplace."}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {hasFilters ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory("All");
                        setSearchQuery("");
                      }}
                      className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCE1E8] bg-white px-4 text-sm font-semibold text-[#1F2937] hover:bg-[#F3F4F6]"
                    >
                      Show all listings
                    </button>
                  ) : null}
                  <Link
                    href="/create"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#1565D8]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Create Listing</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div
                data-testid="listings-grid"
                className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4"
              >
                {visibleListings.map((listing) => (
                  <ListingCard key={listing.id} listing={listing} nowMs={nowMs} />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
