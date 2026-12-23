"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { mergeListing, type MarketplaceListing } from "@/lib/marketplace";

export type RealtimeState = "live" | "connecting" | "offline";

export function useListings() {
  const configured = isSupabaseConfigured();
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState<boolean>(configured);
  const [error, setError] = useState<string | null>(
    configured
      ? null
      : "Supabase environment variables are missing. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
  );
  const [realtimeState, setRealtimeState] = useState<RealtimeState>(
    configured ? "connecting" : "offline"
  );
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const fetchAndUpdateListings = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const response = await fetch("/api/listings", { cache: "no-store" });
      const payload = (await response.json()) as {
        listings?: MarketplaceListing[];
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? "Could not load marketplace listings.");
      } else {
        setListings(payload.listings ?? []);
        setError(null);
        setNowMs(Date.now());
      }
    } catch {
      setError("Network error while loading listings. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    if (!configured) return;

    let active = true;

    async function loadInitial() {
      try {
        const response = await fetch("/api/listings", { cache: "no-store" });
        const payload = (await response.json()) as {
          listings?: MarketplaceListing[];
          error?: string;
        };
        if (!active) return;
        if (!response.ok) {
          setError(payload.error ?? "Could not load marketplace listings.");
        } else {
          setListings(payload.listings ?? []);
          setError(null);
          setNowMs(Date.now());
        }
      } catch {
        if (active) {
          setError("Network error while loading listings. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitial();

    const supabase = getSupabaseClient();
    if (!supabase) {
      return () => {
        active = false;
      };
    }

    const channel = supabase
      .channel("public-marketplace-listings")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "listings",
        },
        (payload) => {
          if (!active) return;
          const incoming = payload.new as MarketplaceListing;
          if (!incoming || typeof incoming.id !== "string") return;
          const normalized: MarketplaceListing = {
            ...incoming,
            price: Number(incoming.price),
            status: incoming.status ?? "available",
            sold_at: incoming.sold_at ?? null,
          };
          setListings((prev) => mergeListing(prev, normalized));
          setNowMs(Date.now());
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "listings",
        },
        (payload) => {
          if (!active) return;
          const updated = payload.new as MarketplaceListing;
          if (!updated || typeof updated.id !== "string") return;
          setListings((prev) =>
            prev.map((item) =>
              item.id === updated.id
                ? {
                    ...item,
                    status: updated.status ?? item.status,
                    sold_at: updated.sold_at ?? item.sold_at,
                    updated_at: updated.updated_at ?? item.updated_at,
                  }
                : item
            )
          );
          setNowMs(Date.now());
        }
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setRealtimeState("live");
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setRealtimeState("offline");
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [configured]);

  return {
    listings,
    loading,
    error,
    realtimeState,
    nowMs,
    refresh: fetchAndUpdateListings,
  };
}
