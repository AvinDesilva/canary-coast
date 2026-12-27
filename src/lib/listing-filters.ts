import type { CachedListing, ListingFilters } from "@/types/listing";

/**
 * The listings that pass every active filter. A listing whose value for a
 * filter is unknown (no price, bedroom count or safety score) is kept, so
 * missing data never hides a home.
 */
export function filterListings(
  listings: CachedListing[],
  filters: ListingFilters
): CachedListing[] {
  const { priceMin, priceMax, bedroomsMin, safetyScoreMin } = filters;

  return listings.filter((l) => {
    if (priceMin && l.price && l.price < priceMin) return false;
    if (priceMax && l.price && l.price > priceMax) return false;
    if (bedroomsMin && l.bedrooms && l.bedrooms < bedroomsMin) return false;
    if (safetyScoreMin && l.safety_score !== null && l.safety_score < safetyScoreMin)
      return false;
    return true;
  });
}
