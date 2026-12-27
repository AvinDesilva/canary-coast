import type { ListingsStatus } from "@/hooks/useMapListings";

const MESSAGES: Record<ListingsStatus, { title: string; hint: string }> = {
  idle: {
    title: "Waiting for map",
    hint: "Listings load once the map is ready",
  },
  "zoomed-out": {
    title: "Zoom in to see listings",
    hint: "This view covers too wide an area to search",
  },
  error: {
    title: "Listings unavailable",
    hint: "We couldn't load listings for this area. Move the map to try again",
  },
  ready: {
    title: "No listings found",
    hint: "Try adjusting your filters or panning the map",
  },
};

export default function EmptyListings({ status }: { status: ListingsStatus }) {
  const { title, hint } = MESSAGES[status];
  return (
    <div className="text-center py-8" role="status">
      <div className="font-fraunces text-xl font-bold text-alice-blue/40 mb-2">
        {title}
      </div>
      <div className="text-xs text-alice-blue/30">{hint}</div>
    </div>
  );
}
