import {
  CANCER_RATE_GRADIENT,
  CANCER_RATE_OPACITY,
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

const MIN_SIR = CANCER_RATE_GRADIENT[0].sir;
const MAX_SIR = CANCER_RATE_GRADIENT[CANCER_RATE_GRADIENT.length - 1].sir;
/** Position of a rate along the legend's gradient bar, as a CSS percentage. */
const positionOf = (sir: number) => `${((sir - MIN_SIR) / (MAX_SIR - MIN_SIR)) * 100}%`;

/** A color key for each switched-on layer, shared by the desktop and phone legends. */
export default function LegendSections({ overlays }: { overlays: LegendOverlays }) {
  return (
    <>
      {overlays.cancer && (
        <Section
          title="Cancer rate vs. Texas average"
          note="New cases by census tract, not their cause. Source: HCPH/TX Cancer Registry."
        >
          <li>
            <RateGradient />
          </li>
          <Row label="Too few cases to show">
            <span className="w-3 h-3 flex-shrink-0 border border-alice-blue" />
          </Row>
        </Section>
      )}
      {overlays.flood && (
        <Section
          title="FEMA flood zones"
          note="Areas outside these zones can still flood. Source: FEMA NFHL."
        >
          {FLOOD_ZONE_STYLES.map((zone) => (
            <Row key={zone.level} label={zone.label}>
              <MapSwatch background={zone.color} opacity={zone.opacity} />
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

function RateGradient() {
  const stops = CANCER_RATE_GRADIENT.map((stop) => `${stop.color} ${positionOf(stop.sir)}`);
  return (
    <div className="mb-1 text-[11px] leading-tight text-alice-blue">
      <div className="relative h-3" style={{ backgroundColor: MAP_LAND_COLOR }}>
        <div
          className="h-full"
          style={{
            background: `linear-gradient(to right, ${stops.join(", ")})`,
            opacity: CANCER_RATE_OPACITY,
          }}
        />
        <div className="absolute -bottom-1 h-5 w-0.5 bg-alice-blue" style={{ left: positionOf(1) }} />
      </div>
      <div className="relative h-7 mt-1.5">
        <span className="absolute left-0">
          {Math.round((1 - MIN_SIR) * 100)}%<br />below
        </span>
        <span className="absolute -translate-x-1/2 text-center" style={{ left: positionOf(1) }}>
          Texas<br />average
        </span>
        <span className="absolute right-0 text-right">
          {Math.round((MAX_SIR - 1) * 100)}%<br />above
        </span>
      </div>
    </div>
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
