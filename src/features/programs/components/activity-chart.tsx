"use client";

import { useTranslations } from "next-intl";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ActivityPoint = { label: string; fullLabel: string; completed: number };

/**
 * „Dein Verlauf – letzte 7 Tage“ (Tafel 08): abgeschlossene Lerneinheiten pro Tag.
 * Eine Reihe → keine Legende; Tooltip beim Überfahren; Tabellenansicht für Screenreader/Ausdruck.
 */
export function ActivityChart({ points }: { points: ActivityPoint[] }) {
  const t = useTranslations("progress");
  const max = Math.max(2, ...points.map((p) => p.completed));
  return (
    <figure className="flex flex-col gap-2">
      <div className="h-44 w-full" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -28 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--foreground-muted)", fontSize: 12 }}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, max]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--foreground-muted)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as ActivityPoint | undefined;
                if (!active || !p) return null;
                return (
                  <div className="rounded-md border border-border bg-surface px-3 py-2 text-small shadow-card">
                    <p className="text-muted">{p.fullLabel}</p>
                    <p className="font-medium text-foreground">{t("chartTooltip", { count: p.completed })}</p>
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="completed"
              stroke="var(--accent)"
              strokeWidth={2}
              dot={{ r: 4, fill: "var(--accent)", stroke: "var(--surface)", strokeWidth: 2 }}
              activeDot={{ r: 6, fill: "var(--accent)", stroke: "var(--surface)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-caption text-muted">{t("chartCaption")}</figcaption>
      <details className="text-small">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-foreground underline-offset-4 hover:underline">
          {t("showTable")}
        </summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-1.5 font-medium">
                {t("tableDay")}
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {t("tableCompleted")}
              </th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.fullLabel} className="border-b border-border last:border-0">
                <td className="py-1.5 text-body">{p.fullLabel}</td>
                <td className="tabular py-1.5 text-right text-foreground">{p.completed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
