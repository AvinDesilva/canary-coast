import {
  CANCER_RATE_STEPS,
  FLOOD_STRIPE_COLOR,
  FLOOD_ZONE_STYLES,
  MAP_LAND_COLOR,
  SAFETY_BANDS,
  UNSCORED_PIN_COLOR,
} from "@/lib/constants";

export interface LegendOverlays {
  flood: boolean;
  cancer: boolean;
  listings: boolean;
}

/** A color key for each switched-on layer, shared by the desktop and phone legends. */
export default function LegendSections({ overlays }: { overlays: LegendOverlays }) {
  const floodZones = overlays.cancer
    ? FLOOD_ZONE_STYLES.filter((zone) => zone.stripeGap !== null)
    : FLOOD_ZONE_STYLES;

  return (
    <>
      {overlays.cancer && (
        <Section
          title="Cancer rate vs. Texas average"
          note="New cases by census tract, not their cause. Source: HCPH/TX Cancer Registry."
        >
          {[...CANCER_RATE_STEPS].reverse().map((step) => (
            <Row key={step.min} label={step.label}>
              <MapSwatch background={step.color} opacity={step.opacity} />
            </Row>
          ))}
          <Row label="Too few cases to show">
            <span className="w-3 h-3 flex-shrink-0 border border-alice-blue" />
          </Row>
        </Section>
      )}
      {overlays.flood && (
        <Section
          title="FEMA flood zones"
          note={
            overlays.cancer
              ? "Turn off cancer rates to see 500-year zones. Areas outside these zones can still flood. Source: FEMA NFHL."
              : "Areas outside these zones can still flood. Source: FEMA NFHL."
          }
        >
          {floodZones.map((zone) => (
            <Row key={zone.level} label={zone.label}>
              {overlays.cancer ? (
                <MapSwatch
                  background={`repeating-linear-gradient(135deg, ${FLOOD_STRIPE_COLOR} 0 1px, transparent 1px ${zone.stripeGap}px)`}
                />
              ) : (
                <MapSwatch background={zone.color} opacity={zone.opacity} />
              )}
            </Row>
          ))}
        </Section>
      )}
      {overlays.listings && (
        <Section title="Safety score">
          {SAFETY_BANDS.map((band) => (
            <Row key={band.label} label={`${band.min}–${band.max} ${band.label}`}>
              <MapSwatch background={band.color} />
            </Row>
          ))}
          <Row label="No score">
            <MapSwatch background={UNSCORED_PIN_COLOR} />
          </Row>
        </Section>
      )}
    </>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex-1">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-alice-blue mb-2">
        {title}
      </h2>
      <ul className="flex flex-col gap-1">{children}</ul>
      {note && <p className="mt-2 text-[11px] leading-tight text-alice-blue">{note}</p>}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      {children}
      <span className="text-xs text-alice-blue">{label}</span>
    </li>
  );
}

/** The layer's color over the map's land color, as it appears on the map. */
function MapSwatch({ background, opacity = 1 }: { background: string; opacity?: number }) {
  return (
    <span className="w-3 h-3 flex-shrink-0" style={{ backgroundColor: MAP_LAND_COLOR }}>
      <span className="block w-full h-full" style={{ background, opacity }} />
    </span>
  );
}
