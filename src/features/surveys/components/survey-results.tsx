"use client";

import { useTransition } from "react";
import { Download, EyeOff, FileSpreadsheet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { downloadText } from "@/lib/browser/download";
import { toCsv } from "@/features/students/import-utils";
import { exportSurveyAction } from "../actions";
import { summaryRows, type QuestionResult, type SurveyResults } from "../schemas";

type Row = { label: string; count: number };

function rowsFor(q: QuestionResult): Row[] {
  if (q.kind === "scale") {
    const rows: Row[] = [];
    for (let v = q.scale_min ?? 0; v <= (q.scale_max ?? 0); v++)
      rows.push({ label: String(v), count: q.counts?.[v] ?? 0 });
    return rows;
  }
  return q.options.map((o) => ({ label: o.label, count: q.counts?.[o.id] ?? 0 }));
}

/**
 * Verteilung einer Frage als waagerechte Balken (eine Reihe → keine Legende, Werte direkt am Balken),
 * Tooltip beim Überfahren und Tabellenansicht.
 */
function DistributionChart({ q }: { q: QuestionResult }) {
  const t = useTranslations("surveys.results");
  const rows = rowsFor(q);
  const height = Math.max(120, rows.length * 40 + 16);
  return (
    <figure className="flex flex-col gap-2">
      <div style={{ height }} className="w-full" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            accessibilityLayer={false}
            data={rows}
            layout="vertical"
            margin={{ top: 4, right: 40, bottom: 4, left: 4 }}
            barCategoryGap={8}
          >
            <XAxis type="number" hide allowDecimals={false} domain={[0, (max: number) => Math.max(1, max)]} />
            <YAxis
              type="category"
              dataKey="label"
              width={q.kind === "scale" ? 32 : 140}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--foreground-muted)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "var(--surface-muted)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as Row | undefined;
                if (!active || !p) return null;
                return (
                  <div className="rounded-md border border-border bg-surface px-3 py-2 text-small shadow-card">
                    <p className="text-muted">{p.label}</p>
                    <p className="font-medium text-foreground">{t("answers", { count: p.count })}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="count" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}>
              <LabelList dataKey="count" position="right" fill="var(--foreground)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {q.kind === "scale" && q.average !== null ? (
        <figcaption className="text-small text-body">{t("average", { value: q.average })}</figcaption>
      ) : null}
      <details className="text-small">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-foreground underline-offset-4 hover:underline">
          {t("showTable")}
        </summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-1.5 font-medium">
                {t("tableAnswer")}
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {t("tableCount")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-border last:border-0">
                <td className="py-1.5 text-body">{r.label}</td>
                <td className="tabular py-1.5 text-right text-foreground">{r.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function SurveyResultsView({ results }: { results: SurveyResults }) {
  const t = useTranslations("surveys.results");
  if (results.hidden) {
    return (
      <Card muted className="flex items-start gap-3">
        <EyeOff aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
        <p className="text-body">{t("hidden", { min: 5, count: results.responses })}</p>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {results.questions.map((q, i) => (
        <Card key={q.id} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold text-foreground">
              {i + 1}. {q.prompt}
            </h3>
            <p className="text-caption text-muted">{t("answers", { count: q.answered })}</p>
          </div>
          {q.kind === "free_text" ? (
            q.texts === null ? (
              <p className="flex items-start gap-2 text-small text-body">
                <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
                {t("textHidden", { min: 10 })}
              </p>
            ) : q.texts.length === 0 ? (
              <p className="text-small text-body">{t("noTexts")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {q.texts.map((x, ti) => (
                  <li
                    key={ti}
                    className="rounded-md bg-surface-muted px-3 py-2 text-small whitespace-pre-line text-body"
                  >
                    {x.name ? <span className="mb-1 block font-medium text-foreground">{x.name}</span> : null}
                    {x.text}
                  </li>
                ))}
              </ul>
            )
          ) : (
            <DistributionChart q={q} />
          )}
        </Card>
      ))}
    </div>
  );
}

/** CSV im Browser: anonyme Umfragen nur als Zusammenfassung; namentliche zusätzlich alle Antworten. */
export function SurveyExportButtons({ results, filename }: { results: SurveyResults; filename: string }) {
  const t = useTranslations("surveys.results");
  const tErr = useTranslations("surveys.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const base = `${filename}-${results.round === "2000-01-01" ? "" : results.round + "-"}`;
  return (
    <div className="flex flex-wrap gap-3">
      {!results.hidden ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            downloadText(
              `${base}zusammenfassung.csv`,
              toCsv(
                summaryRows(results, {
                  question: t("csvQuestion"),
                  answer: t("csvAnswer"),
                  count: t("csvCount"),
                  average: t("csvAverage"),
                  texts: t("csvTexts"),
                }),
              ),
            )
          }
        >
          <Download aria-hidden />
          {t("exportSummary")}
        </Button>
      ) : null}
      {!results.is_anonymous ? (
        <Button
          variant="secondary"
          size="sm"
          loading={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await exportSurveyAction(results.id, results.round);
              if (!r.ok || !r.data) return toast({ title: tErr(r.ok ? "generic" : r.error), tone: "error" });
              downloadText(
                `${base}antworten.csv`,
                toCsv([
                  [t("csvPerson"), t("csvDate"), t("csvQuestion"), t("csvAnswer")],
                  ...r.data.map((x) => [
                    x.respondent,
                    x.submitted_on ?? "",
                    `${x.question_position}. ${x.question}`,
                    x.answer ?? "",
                  ]),
                ]),
              );
            })
          }
        >
          <FileSpreadsheet aria-hidden />
          {t("exportAll")}
        </Button>
      ) : null}
    </div>
  );
}
