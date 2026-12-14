"use client";

import { useTranslations } from "next-intl";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dimension } from "../schemas";

export type DimensionPoint = { label: string; fullLabel: string; value: number | null };

/**
 * Persönliche Auswertung der eigenen Check-ins als kleine Mehrfachdiagramme:
 * je Dimension ein Diagramm mit einer Reihe (keine Legende, keine Farbzuordnung
 * nötig). Gleiche Skala 1–5 in allen Diagrammen, Lücken an Tagen ohne Angabe.
 * Keine Zielwerte, keine Ampeln, keine Deutung.
 */
export function CheckinCharts({
  series,
  dimensions,
}: {
  series: Record<Dimension, DimensionPoint[]>;
  dimensions: readonly Dimension[];
}) {
  const t = useTranslations("growth.insights");
  const tc = useTranslations("growth.checkin");
  const first = series[dimensions[0]!] ?? [];
  const sparse = first.length > 10;
  return (
    <figure className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2" aria-hidden>
        {dimensions.map((d) => (
          <div key={d} className="rounded-lg border border-border bg-surface p-3 shadow-card">
            <p className="mb-1 text-small font-semibold text-foreground">{tc(`dimensions.${d}`)}</p>
            <div className="h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  accessibilityLayer={false}
                  data={series[d]}
                  margin={{ top: 6, right: 8, bottom: 0, left: -32 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval={sparse ? 6 : 0}
                    tick={{ fill: "var(--foreground-muted)", fontSize: 11 }}
                  />
                  <YAxis
                    domain={[1, 5]}
                    ticks={[1, 3, 5]}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--foreground-muted)", fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }}
                    content={({ active, payload }) => {
                      const p = payload?.[0]?.payload as DimensionPoint | undefined;
                      if (!active || !p) return null;
                      return (
                        <div className="rounded-md border border-border bg-surface px-3 py-2 text-small shadow-card">
                          <p className="text-muted">{p.fullLabel}</p>
                          <p className="font-medium text-foreground">
                            {p.value == null ? tc("notGiven") : t("average", { value: p.value })}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="var(--accent)"
                    strokeWidth={2}
                    connectNulls={false}
                    dot={{ r: 4, fill: "var(--accent)", stroke: "var(--surface)", strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: "var(--accent)", stroke: "var(--surface)", strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-muted">{t("chartCaption")}</figcaption>
      <details className="text-small">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-foreground underline-offset-4 hover:underline">
          {t("showTable")}
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">
                  {t("tableDay")}
                </th>
                {dimensions.map((d) => (
                  <th key={d} scope="col" className="py-1.5 pr-3 text-right font-medium">
                    {tc(`dimensions.${d}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {first.map((p, i) => (
                <tr key={p.fullLabel} className="border-b border-border last:border-0">
                  <td className="py-1.5 pr-3 text-body">{p.fullLabel}</td>
                  {dimensions.map((d) => {
                    const v = series[d]?.[i]?.value;
                    return (
                      <td key={d} className="tabular py-1.5 pr-3 text-right text-foreground">
                        {v == null ? "–" : v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
