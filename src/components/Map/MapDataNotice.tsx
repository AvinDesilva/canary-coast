"use client";

import { DEMO_MODE } from "@/lib/constants";

interface MapDataNoticeProps {
  unavailableOverlays: string[];
}

/** Tells visitors when the map is showing sample data, or is missing a layer they switched on. */
export default function MapDataNotice({ unavailableOverlays }: MapDataNoticeProps) {
  if (!DEMO_MODE && unavailableOverlays.length === 0) return null;

  return (
    <div
      role="status"
      className="absolute top-3 left-3 md:top-4 md:left-4 z-10 w-56 md:w-72 bg-twilight-indigo border-2 border-fresh-sky p-3 pointer-events-none"
    >
      {DEMO_MODE ? (
        <>
          <div className="font-fraunces text-base font-bold leading-tight text-alice-blue">
            Sample data only
          </div>
          <p className="mt-1 text-xs text-alice-blue">
            The listings, scores and map layers here are examples, not real
            health, flood or property data.
          </p>
        </>
      ) : (
        <>
          <div className="font-fraunces text-base font-bold leading-tight text-alice-blue">
            Data unavailable
          </div>
          <p className="mt-1 text-xs text-alice-blue">
            We couldn’t load: {unavailableOverlays.join(", ")}. A blank map does
            not mean low risk. Please try again later.
          </p>
        </>
      )}
    </div>
  );
}
