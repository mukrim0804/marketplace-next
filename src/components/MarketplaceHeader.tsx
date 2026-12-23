"use client";

import Link from "next/link";
import { CreditCard, Plus, Search, Store, X } from "lucide-react";
import type { RealtimeState } from "@/hooks/useListings";

interface MarketplaceHeaderProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  showSearch?: boolean;
  realtimeState?: RealtimeState;
}

export function MarketplaceHeader({
  searchQuery = "",
  onSearchChange,
  showSearch = false,
  realtimeState,
}: MarketplaceHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE1E8] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:flex-nowrap sm:px-6">
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-xs transition-transform duration-150 group-hover:scale-[1.04] group-active:scale-95">
            <Store className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-[20px] font-bold tracking-tight text-[#111827]">
            Marketplace
          </span>
        </Link>

        {showSearch && onSearchChange ? (
          <div className="order-3 w-full sm:order-2 sm:max-w-md sm:flex-1">
            <label htmlFor="marketplace-search" className="sr-only">
              Search Marketplace listings
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#65676B]"
                aria-hidden="true"
              />
              <input
                id="marketplace-search"
                type="search"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search Marketplace..."
                className="h-10 w-full rounded-full border border-transparent bg-[#F0F2F5] pl-10 pr-9 text-sm text-[#111827] placeholder:text-[#65676B] transition-colors focus:border-[#1877F2] focus:bg-white focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search query"
                  className="absolute right-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#65676B] transition-colors hover:bg-[#E4E6EB] hover:text-[#111827]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="order-2 flex shrink-0 items-center gap-2.5 sm:order-3">
          {realtimeState ? (
            <div
              data-testid="realtime-status"
              title={
                realtimeState === "live"
                  ? "Connected to Supabase Realtime"
                  : realtimeState === "connecting"
                    ? "Connecting to Supabase Realtime"
                    : "Manual sync active"
              }
              className="hidden items-center gap-1.5 rounded-full border border-[#E2E6EC] bg-[#F7F8FA] px-2.5 py-1 text-xs font-medium text-[#4B5563] md:flex"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  realtimeState === "live"
                    ? "bg-[#10B981]"
                    : realtimeState === "connecting"
                      ? "animate-pulse bg-[#F59E0B]"
                      : "bg-[#9CA3AF]"
                }`}
              />
              <span>{realtimeState === "live" ? "Live" : "Sync"}</span>
            </div>
          ) : null}

          <Link
            href="/connect"
            data-testid="header-connect-stripe"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#DCE1E8] bg-white px-3 py-2 text-sm font-semibold text-[#1F2937] transition-all duration-150 hover:border-[#CBD5E1] hover:bg-[#F3F4F6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2]"
          >
            <CreditCard className="h-4 w-4 text-[#1877F2]" aria-hidden="true" />
            <span className="hidden sm:inline">Connect with Stripe</span>
            <span className="sm:hidden">Sell</span>
          </Link>

          <Link
            href="/create"
            data-testid="header-create-listing"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1877F2] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#1565D8] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877F2]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create Listing</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
