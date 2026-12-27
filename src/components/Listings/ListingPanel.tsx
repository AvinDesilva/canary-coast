"use client";

import { useState, useMemo } from "react";
import type { CachedListing, ListingFilters } from "@/types/listing";
import ListingCard from "./ListingCard";
import ListingFiltersPanel from "./ListingFilters";
import EmptyListings from "@/components/Listings/EmptyListings";
import type { ListingsStatus } from "@/hooks/useMapListings";
import { LoadingSkeleton } from "@/components/UI/LoadingOverlay";

interface ListingPanelProps {
  listings: CachedListing[];
  loading: boolean;
  status: ListingsStatus;
  onSelectListing: (listing: CachedListing) => void;
}

export default function ListingPanel({
  listings,
  loading,
  status,
  onSelectListing,
}: ListingPanelProps) {
  const [filters, setFilters] = useState<ListingFilters>({});
  const [collapsed, setCollapsed] = useState(false);

  const filtered = useMemo(() => {
    return listings.filter((l) => {
      if (filters.priceMin && l.price && l.price < filters.priceMin)
        return false;
      if (filters.priceMax && l.price && l.price > filters.priceMax)
        return false;
      if (filters.bedroomsMin && l.bedrooms && l.bedrooms < filters.bedroomsMin)
        return false;
      if (
        filters.safetyScoreMin &&
        l.safety_score !== null &&
        l.safety_score < filters.safetyScoreMin
      )
        return false;
      return true;
    });
  }, [listings, filters]);

  // Only claim a count when an area has actually been searched
  const showCount = listings.length > 0 || (status === "ready" && !loading);

  return (
    <div
      className={`flex-shrink-0 bg-twilight-indigo border-r-2 border-sapphire-sky flex flex-col h-full overflow-hidden transition-all duration-300 ${
        collapsed ? "w-10" : "w-[380px]"
      }`}
    >
      {/* Collapsed strip */}
      {collapsed && (
        <div className="flex flex-col items-center py-3 gap-3 h-full">
          <button
            onClick={() => setCollapsed(false)}
            className="w-full h-11 -my-3 flex items-center justify-center text-alice-blue/60 hover:text-fresh-sky transition-colors"
            aria-label="Expand listings panel"
            title="Show listings"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <div
            className="font-fraunces text-xs font-bold text-alice-blue/40 tracking-widest select-none"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            {showCount ? `${filtered.length} LISTINGS` : "LISTINGS"}
          </div>
        </div>
      )}

      {/* Expanded content */}
      {!collapsed && (
        <>
          <div className="px-4 py-3 border-b-2 border-sapphire-sky flex items-center justify-between flex-shrink-0">
            <h2 className="font-fraunces text-lg font-bold text-alice-blue">
              {showCount ? `${filtered.length} Listings` : "Listings"}
            </h2>
            <button
              onClick={() => setCollapsed(true)}
              className="w-11 h-11 -m-3 flex items-center justify-center text-alice-blue/60 hover:text-fresh-sky transition-colors"
              aria-label="Collapse listings panel"
              title="Hide listings"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>

          <ListingFiltersPanel filters={filters} onChange={setFilters} />

          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
            {loading ? (
              <LoadingSkeleton count={4} />
            ) : filtered.length === 0 ? (
              <EmptyListings status={listings.length > 0 ? "ready" : status} />
            ) : (
              filtered.map((listing, i) => (
                <ListingCard
                  key={listing.external_id}
                  listing={listing}
                  index={i}
                  onClick={() => onSelectListing(listing)}
                />
              ))
            )}
          </div>

          <div className="px-4 py-2 border-t-2 border-sapphire-sky text-alice-blue/30 flex-shrink-0" style={{ fontSize: "8px" }}>
            Listings: Rentcast (MLS data). Safety scores are informational only.
          </div>
        </>
      )}
    </div>
  );
}
