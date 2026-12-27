import type { SafetyBand, FloodRiskLevel } from "@/types/safety";
import type { AqiBucket } from "@/types/air-quality";

export const DEMO_MODE = !process.env.NEXT_PUBLIC_SUPABASE_URL;

export const HARRIS_COUNTY_CENTER = { lng: -95.3698, lat: 29.7604 };
export const HARRIS_COUNTY_BOUNDS = {
  sw: { lng: -95.95, lat: 29.45 },
  ne: { lng: -94.9, lat: 30.15 },
};
// Minimum zoom level before listings are fetched. Below this, a single Rentcast
// radius query can't meaningfully cover the viewport area.
export const MIN_LISTINGS_ZOOM = 11;
// Must stay at or above MIN_LISTINGS_ZOOM, or the site opens with no listings.
export const DEFAULT_ZOOM = MIN_LISTINGS_ZOOM;

export const LISTING_CACHE_TTL_HOURS = Number(
  process.env.LISTING_CACHE_TTL_HOURS || 168
);

// Minimum observed cases before a census tract's cancer SIR is shown. Matches the
// 11-case cutoff in Harris County's own tract-level SIR maps.
export const MIN_CANCER_CASES = 11;

export const FLOOD_SCORE_MAP: Record<FloodRiskLevel, number> = {
  minimal: 100,
  undetermined: 70,
  moderate: 40,
  high: 15,
  very_high: 0,
};

// Historical flood scoring: tracts with >= this many events score 0 on the historical component.
// The HCFCD dataset covers 1977–2019. Most Harris County tracts saw 0–8 events;
// 15+ events indicates chronically flood-prone areas.
export const HISTORICAL_FLOOD_CAP = 15;

// Weights within the blended flood sub-score (must sum to 1)
export const FLOOD_FEMA_WEIGHT = 0.5;
export const FLOOD_HISTORICAL_WEIGHT = 0.5;

export const SAFETY_BANDS: SafetyBand[] = [
  { label: "Low Risk", color: "#e0e7ff", min: 80, max: 100 },
  { label: "Low-Moderate Risk", color: "#a5b4fc", min: 60, max: 79 },
  { label: "Fair", color: "#818cf8", min: 40, max: 59 },
  { label: "Caution", color: "#c084fc", min: 20, max: 39 },
  { label: "High Risk", color: "#4c1d95", min: 0, max: 19 },
];

// Land color of the Mapbox dark-v11 base map. Legend swatches sit on it, so they
// match what the semi-transparent map fills look like.
export const MAP_LAND_COLOR = "#292929";

// Place and street names: light text with a dark outline reads on every overlay color.
export const MAP_LABEL_COLOR = "#F1F5FB";
export const MAP_LABEL_HALO_COLOR = "#1B1F3A";

// Cancer overlay gradient, by SIR (1.0 = Texas average). One hue family, brighter for
// higher rates, because dark colors sink into the dark base map. Rates beyond the
// ends keep the end color.
export const CANCER_RATE_GRADIENT = [
  { sir: 0.6, color: "#2E2A6B" },
  { sir: 0.8, color: "#4640A0" },
  { sir: 1.0, color: "#6F6BD8" },
  { sir: 1.2, color: "#A5A4F5" },
  { sir: 1.5, color: "#E0E7FF" },
] as const;
export const CANCER_RATE_OPACITY = 0.6;

// Flood zones drawn on the map, most hazardous first. Higher hazard is brighter.
// Minimal-risk zones are left out on purpose: they cover most of the county.
export const FLOOD_ZONE_STYLES = [
  { level: "very_high", label: "100-year, coastal waves", color: "#D6DEE9", opacity: 0.75 },
  { level: "high",      label: "100-year flood zone",     color: "#3BADF6", opacity: 0.6 },
  { level: "moderate",  label: "500-year flood zone",     color: "#3A70BA", opacity: 0.45 },
] as const satisfies readonly {
  level: FloodRiskLevel;
  label: string;
  color: string;
  opacity: number;
}[];

export const CANCER_TYPES = [
  { value: "overall",  label: "All Cancers" },
  { value: "brain",    label: "Brain" },
  { value: "lung",     label: "Lung" },
  { value: "breast",   label: "Breast" },
  { value: "prostate", label: "Prostate" },
  { value: "colon",    label: "Colon" },
] as const;

export type CancerTypeValue = typeof CANCER_TYPES[number]["value"];

export const AQI_BUCKET_COLORS: Record<AqiBucket, string> = {
  "Good":                           "#22c55e",
  "Moderate":                       "#eab308",
  "Unhealthy for Sensitive Groups": "#f97316",
  "Unhealthy":                      "#ef4444",
  "Very Unhealthy":                 "#7c3aed",
  "Hazardous":                      "#7f1d1d",
};

export const AQI_BUCKETS: { label: AqiBucket; min: number; max: number; description: string }[] = [
  { label: "Good",                           min: 0,   max: 50,  description: "AQI 0–50 (EPA: Good). PM2.5 below 9 µg/m³. Satisfactory air quality for all groups." },
  { label: "Moderate",                       min: 51,  max: 100, description: "AQI 51–100 (EPA: Moderate). PM2.5 9–35 µg/m³. Acceptable; sensitive individuals may reduce prolonged outdoor exertion." },
  { label: "Unhealthy for Sensitive Groups", min: 101, max: 150, description: "AQI 101–150 (EPA: Unhealthy for Sensitive Groups). PM2.5 35–55 µg/m³. People with respiratory or heart conditions should limit outdoor activity." },
  { label: "Unhealthy",                      min: 151, max: 200, description: "AQI 151–200 (EPA: Unhealthy). PM2.5 55–125 µg/m³. Everyone may experience health effects; sensitive groups at greater risk." },
  { label: "Very Unhealthy",                 min: 201, max: 300, description: "AQI 201–300 (EPA: Very Unhealthy). PM2.5 125–225 µg/m³. Health alert — everyone should avoid prolonged outdoor exertion." },
  { label: "Hazardous",                      min: 301, max: 500, description: "AQI 301+ (EPA: Hazardous). PM2.5 above 225 µg/m³. Emergency health conditions; entire population affected." },
];

export const AQI_BREAKPOINTS = [
  { pmLo: 0,     pmHi: 9.0,   aqiLo: 0,   aqiHi: 50  },
  { pmLo: 9.1,   pmHi: 35.4,  aqiLo: 51,  aqiHi: 100 },
  { pmLo: 35.5,  pmHi: 55.4,  aqiLo: 101, aqiHi: 150 },
  { pmLo: 55.5,  pmHi: 125.4, aqiLo: 151, aqiHi: 200 },
  { pmLo: 125.5, pmHi: 225.4, aqiLo: 201, aqiHi: 300 },
  { pmLo: 225.5, pmHi: 325.4, aqiLo: 301, aqiHi: 500 },
] as const;

export const PURPLEAIR_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export const MAPBOX_SCORE_INTERPOLATION = [
  "interpolate",
  ["linear"],
  ["get", "safety_score"],
  0,
  "#4c1d95",
  25,
  "#c084fc",
  50,
  "#818cf8",
  75,
  "#a5b4fc",
  100,
  "#e0e7ff",
] as const;

// Pin color for listings with no score. Kept off the score ramp so an unscored
// listing can't be read as a low- or high-risk one.
export const UNSCORED_PIN_COLOR = "#64748b";
