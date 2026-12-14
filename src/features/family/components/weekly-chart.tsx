"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { dateOnly } from "../schemas";

type Week = { weekStart: string; completed: number };

/**
 * Abgeschlossene Lerneinheiten je Woche (freigegebene Elternansicht). Eine Reihe → keine Legende;
 * Tooltip beim Überfahren; Tabellenansicht für Screenreader und Ausdruck. Keine Uhrzeiten.
 */
export function WeeklyChart({ weeks, childName }: { weeks: Week[]; childName: string }) {
  const t = useTranslations("family.progress");
  const format = useFormatter();
  const label = (w: string) => format.dateTime(dateOnly(w), { day: "2-digit", month: "2-digit" });
  const full = (w: string) => t("weekOf", { date: format.dateTime(dateOnly(w), { dateStyle: "medium" }) });
  const points = weeks.map((w) => ({ ...w, label: label(w.weekStart), fullLabel: full(w.weekStart) }));
  const max = Math.max(2, ...weeks.map((w) => w.completed));
  return (
    <figure className="flex flex-col gap-2">
      <div className="h-48 w-full" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            accessibilityLayer={false}
            data={points}
            margin={{ top: 8, right: 8, bottom: 0, left: -28 }}
            barCategoryGap={4}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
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
              cursor={{ fill: "var(--surface-muted)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof points)[number] | undefined;
                if (!active || !p) return null;
                return (
                  <div className="rounded-md border border-border bg-surface px-3 py-2 text-small shadow-card">
                    <p className="text-muted">{p.fullLabel}</p>
                    <p className="font-medium text-foreground">{t("units", { count: p.completed })}</p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="completed"
              fill="var(--accent)"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="text-caption text-muted">{t("chartCaption", { name: childName })}</figcaption>
      <details className="text-small">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-foreground underline-offset-4 hover:underline">
          {t("showTable")}
        </summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-1.5 font-medium">
                {t("tableWeek")}
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {t("tableUnits")}
              </th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.weekStart} className="border-b border-border last:border-0">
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
