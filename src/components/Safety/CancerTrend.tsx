"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
  Tooltip,
} from "recharts";
import { DEMO_MODE, MIN_CANCER_CASES } from "@/lib/constants";
import { MOCK_ZIP_CANCER_DATA } from "@/lib/mock-data";
import { groupCancerRates } from "@/lib/cancer";
import { useTractCancer, type TractCancerState } from "@/hooks/useTractCancer";

interface CancerTrendProps {
  tractGeoid: string | null;
  zipCode: string;
}

const formatType = (type: string) => {
  const label = type.replace(/_/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
};

const getBarColor = (sir: number) => {
  if (sir < 0.8) return "var(--color-score-excellent)";
  if (sir <= 1.2) return "var(--color-score-fair)";
  return "var(--color-score-high-risk)";
};

const STATUS_MESSAGES = {
  loading: "Loading cancer rates…",
  error: "Cancer rates could not be loaded",
  no_tract: "No census tract cancer rates for this address",
} as const;

export default function CancerTrend({ tractGeoid, zipCode }: CancerTrendProps) {
  const fetched = useTractCancer(tractGeoid);
  const state: TractCancerState = DEMO_MODE
    ? {
        status: "ready",
        data: groupCancerRates(
          MOCK_ZIP_CANCER_DATA.filter(
            (d) => d.zip_code === zipCode && d.cancer_type !== "all"
          )
        ),
      }
    : fetched;

  if (state.status !== "ready") {
    return (
      <div className="text-alice-blue/60 text-xs py-4">
        {STATUS_MESSAGES[state.status]}
      </div>
    );
  }

  const { rates, withheld_types, unavailable_types } = state.data;
  if (!rates.length && !withheld_types.length && !unavailable_types.length) {
    return (
      <div className="text-alice-blue/60 text-xs py-4">
        {STATUS_MESSAGES.no_tract}
      </div>
    );
  }

  const chartData = rates
    .map((d) => ({
      name: formatType(d.cancer_type),
      sir: d.sir ?? 0,
      cases: d.observed_cases,
      low: d.confidence_low,
      high: d.confidence_high,
    }))
    .sort((a, b) => b.sir - a.sir);

  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-alice-blue/80 mb-2">
        {DEMO_MODE
          ? "Cancer Type SIR — Sample data"
          : `Cancer Type SIR — Census tract ${tractGeoid}`}
      </div>
      <div className="text-alice-blue/60 text-xs">
        Standardized Incidence Ratio vs Texas average (1.0 = average)
      </div>
      {chartData.length > 0 && (
        <ResponsiveContainer width="100%" height={chartData.length * 32 + 50}>
          <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 10, top: 20, bottom: 0 }}>
            <XAxis type="number" domain={[0, "auto"]} tick={{ fill: "var(--color-alice-blue)", fontSize: 10 }} />
            <YAxis
              type="category"
              dataKey="name"
              interval={0}
              tick={{ fill: "var(--color-alice-blue)", fontSize: 10 }}
              width={90}
            />
            <ReferenceLine x={1.0} stroke="var(--color-alice-blue)" strokeDasharray="3 3" label={{ value: "TX Avg", fill: "var(--color-alice-blue)", fontSize: 9, position: "top" }} />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--color-dusk-blue)",
                border: "2px solid var(--color-sapphire-sky)",
                color: "var(--color-alice-blue)",
                fontSize: 12,
              }}
              itemStyle={{ color: "var(--color-alice-blue)" }}
              formatter={(value, _name, item) => {
                const { cases, low, high } = item.payload;
                const range =
                  low !== null && high !== null
                    ? ` (95% CI ${low.toFixed(2)}–${high.toFixed(2)})`
                    : "";
                return [`${Number(value).toFixed(2)}${range}, ${cases} cases`, "SIR"];
              }}
            />
            <Bar dataKey="sir" radius={0}>
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={getBarColor(entry.sir)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
      {withheld_types.length > 0 && (
        <div className="text-alice-blue/60 text-xs mt-2">
          Fewer than {MIN_CANCER_CASES} cases, too few for a reliable rate:{" "}
          {withheld_types.map((t) => t.replace(/_/g, " ")).join(", ")}.
        </div>
      )}
      {unavailable_types.length > 0 && (
        <div className="text-alice-blue/60 text-xs mt-2">
          No published figure:{" "}
          {unavailable_types.map((t) => t.replace(/_/g, " ")).join(", ")}.
        </div>
      )}
    </div>
  );
}
