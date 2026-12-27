"use client";

import { useState, useSyncExternalStore } from "react";
import LegendSections, { type LegendOverlays } from "./LegendSections";

// Phones held sideways: an open legend would cover most of the map
const SHORT_SCREEN = "(max-height: 500px)";

function subscribeToShortScreen(onChange: () => void) {
  const query = window.matchMedia(SHORT_SCREEN);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export default function ScoreLegend({ overlays }: { overlays: LegendOverlays }) {
  const shortScreen = useSyncExternalStore(
    subscribeToShortScreen,
    () => window.matchMedia(SHORT_SCREEN).matches,
    () => false
  );
  // Follows the screen height until the user opens or closes the legend
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? !shortScreen;

  if (!overlays.cancer && !overlays.flood && !overlays.listings) return null;

  return (
    <div
      className={`hidden md:flex flex-col absolute bottom-4 left-4 z-10 bg-dusk-blue border-2 border-sapphire-sky max-h-[calc(100%-2rem)] ${
        open ? "w-56" : ""
      }`}
    >
      <button
        onClick={() => setChosen(!open)}
        aria-expanded={open}
        className="flex items-center justify-between gap-3 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-alice-blue hover:text-fresh-sky transition-colors"
      >
        Legend
        <svg
          width="10"
          height="6"
          viewBox="0 0 10 6"
          fill="none"
          aria-hidden="true"
          className={open ? "" : "rotate-180"}
        >
          <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-3 pb-3 overflow-y-auto">
          <LegendSections overlays={overlays} />
        </div>
      )}
    </div>
  );
}
