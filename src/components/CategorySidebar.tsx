"use client";

import { useMemo } from "react";
import Link from "next/link";
import { LayoutGrid, Plus } from "lucide-react";
import {
  sortMarketplaceCategories,
  type MarketplaceCategory,
} from "@/lib/marketplace";
import { CATEGORY_ICONS } from "@/lib/categoryIcons";

interface CategorySidebarProps {
  selectedCategory: MarketplaceCategory | "All";
  categoryCounts: Record<string, number>;
  totalCount: number;
  onSelectCategory: (category: MarketplaceCategory | "All") => void;
}

export function CategorySidebar({
  selectedCategory,
  categoryCounts,
  totalCount,
  onSelectCategory,
}: CategorySidebarProps) {
  const sortedCategories = useMemo(
    () => sortMarketplaceCategories(categoryCounts),
    [categoryCounts]
  );

  return (
    <>
      {/* Mobile / tablet horizontal category bar */}
      <nav
        aria-label="Categories"
        className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        <button
          type="button"
          onClick={() => onSelectCategory("All")}
          aria-pressed={selectedCategory === "All"}
          className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${
            selectedCategory === "All"
              ? "bg-[#1877F2] text-white"
              : "border border-[#DCE1E8] bg-white text-[#1F2937] hover:bg-[#F3F4F6]"
          }`}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          <span>All</span>
          <span
            className={`ml-0.5 text-xs ${
              selectedCategory === "All" ? "text-white/85" : "text-[#65676B]"
            }`}
          >
            {totalCount}
          </span>
        </button>

        {sortedCategories.map((category) => {
          const Icon = CATEGORY_ICONS[category];
          const count = categoryCounts[category] ?? 0;
          const active = selectedCategory === category;

          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              aria-pressed={active}
              className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#1877F2] text-white"
                  : "border border-[#DCE1E8] bg-white text-[#1F2937] hover:bg-[#F3F4F6]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{category}</span>
              {count > 0 ? (
                <span
                  className={`ml-0.5 text-xs ${
                    active ? "text-white/85" : "text-[#65676B]"
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Desktop sticky sidebar */}
      <aside className="hidden w-[272px] shrink-0 lg:block">
        <div className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col rounded-xl border border-[#DCE1E8] bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <Link
            href="/create"
            className="mb-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-[#E7F3FF] px-3 py-2 text-sm font-semibold text-[#1877F2] transition-all duration-150 hover:bg-[#D8EBFF] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create new listing</span>
          </Link>

          <div className="mb-2 flex items-center justify-between px-2 pt-1">
            <h2 className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
              Categories
            </h2>
            <span className="text-xs font-medium text-[#65676B]">
              {totalCount} {totalCount === 1 ? "item" : "items"}
            </span>
          </div>

          <nav
            aria-label="Marketplace categories"
            className="flex-1 space-y-0.5 overflow-y-auto pr-1"
          >
            <button
              type="button"
              onClick={() => onSelectCategory("All")}
              aria-pressed={selectedCategory === "All"}
              data-testid="category-All"
              className={`flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium transition-colors ${
                selectedCategory === "All"
                  ? "bg-[#E7F3FF] text-[#1877F2]"
                  : "text-[#1F2937] hover:bg-[#F0F2F5]"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    selectedCategory === "All"
                      ? "bg-[#1877F2] text-white"
                      : "bg-[#E4E6EB] text-[#1C1E21]"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="truncate">Browse all</span>
              </span>
              <span className="text-xs font-semibold tabular-nums text-[#65676B]">
                {totalCount}
              </span>
            </button>

            {sortedCategories.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              const count = categoryCounts[category] ?? 0;
              const active = selectedCategory === category;

              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  aria-pressed={active}
                  data-testid={`category-${category}`}
                  className={`flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#E7F3FF] text-[#1877F2]"
                      : "text-[#1F2937] hover:bg-[#F0F2F5]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        active
                          ? "bg-[#1877F2] text-white"
                          : "bg-[#E4E6EB] text-[#1C1E21]"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="truncate">{category}</span>
                  </span>
                  {count > 0 ? (
                    <span className="text-xs font-semibold tabular-nums text-[#65676B]">
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
}
