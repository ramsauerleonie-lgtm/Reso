"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { StepProgress } from "@/components/ui/progress";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { FormAlert } from "@/features/auth/components/form-alert";
import { selectClass } from "@/features/classes/components/class-forms";
import { downloadText } from "@/lib/browser/download";
import { MAX_IMPORT_ROWS } from "@/lib/validation/school";
import { importStudentsAction, type StudentsResultState } from "../actions";
import { buildPreview, cellToText, guessMapping, parseCsv, toCsv, type Cell, type Mapping } from "../import-utils";
import { CodesResult } from "./codes-result";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

type Parsed = { source: "csv" | "xlsx"; fileName: string; rows: Cell[][] };

export function ImportWizard({
  classId,
  className,
  existing,
}: {
  classId: string;
  className: string;
  existing: { displayNames: string[]; usernames: string[] };
}) {
  const t = useTranslations("teach.import");
  const te = useTranslations("authErrors");
  const tv = useTranslations("validation");
  const locale = useLocale() as AppLocale;
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [mapping, setMapping] = useState<Mapping>({ displayName: 0, username: null });
  const [hasHeader, setHasHeader] = useState(true);
  const [fileError, setFileError] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [result, setResult] = useState<StudentsResultState>({ status: "idle" });
  const [pending, start] = useTransition();

  const preview = useMemo(
    () => (parsed ? buildPreview(parsed.rows, mapping, hasHeader, existing) : null),
    [parsed, mapping, hasHeader, existing],
  );
  const columns = useMemo(() => {
    if (!parsed) return [];
    const width = Math.max(...parsed.rows.slice(0, 20).map((r) => r.length), 1);
    const header = parsed.rows[0] ?? [];
    return Array.from({ length: width }, (_, i) => {
      const label = hasHeader ? cellToText(header[i]) : "";
      return { index: i, label: label ? `${t("column", { n: i + 1 })}: ${label}` : t("column", { n: i + 1 }) };
    });
  }, [parsed, hasHeader, t]);

  const okRows = preview?.rows.filter((r) => r.status === "ok") ?? [];
  const skipped = preview?.rows.filter((r) => r.status !== "ok") ?? [];

  async function onFile(file: File | undefined) {
    setFileError(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return setFileError("fileTooLarge");
    const isXlsx = /\.xlsx$/i.test(file.name);
    const isCsv = /\.(csv|txt)$/i.test(file.name);
    if (!isXlsx && !isCsv) return setFileError("fileType");
    try {
      let rows: Cell[][];
      if (isXlsx) {
        const { readSheet } = await import("read-excel-file/browser");
        rows = (await readSheet(file)) as Cell[][];
      } else {
        rows = parseCsv(await file.text());
      }
      rows = rows.filter((r) => r.some((c) => cellToText(c) !== ""));
      if (rows.length === 0) return setFileError("fileEmpty");
      const guess = guessMapping(rows[0]!.map(cellToText));
      setMapping(guess.mapping);
      setHasHeader(guess.hasHeader);
      setParsed({ source: isXlsx ? "xlsx" : "csv", fileName: file.name, rows });
      setStep(2);
    } catch {
      setFileError("fileUnreadable");
    }
  }

  function submit() {
    if (!parsed || okRows.length === 0) return;
    start(async () => {
      const res = await importStudentsAction(locale, {
        classId,
        source: parsed.source,
        rows: okRows.map((r) => ({ row: r.row, displayName: r.displayName, username: r.username })),
        skipped: skipped.map((r) => ({ row: r.row, code: r.issue ?? "invalid" })),
      });
      setResult(res);
    });
  }

  if (result.status === "success") {
    return (
      <div className="flex flex-col gap-4">
        <FormAlert tone="success">
          {t("done", { created: result.created.length, failed: result.failed.length, skipped: skipped.length })}
        </FormAlert>
        {result.created.length > 0 ? <CodesResult codes={result.created} /> : null}
        {result.failed.length > 0 ? (
          <Card>
            <h2 className="text-h3">{t("failedTitle")}</h2>
            <ul className="mt-2 flex flex-col gap-1 text-small text-body">
              {result.failed.map((f) => (
                <li key={f.row}>{t("failedRow", { row: f.row, reason: t(`issues.${f.code}` as never) })}</li>
              ))}
            </ul>
          </Card>
        ) : null}
        <Button asChild variant="secondary" size="md">
          <Link href={`/teach/classes/${classId}?tab=students`}>{t("backToClass", { name: className })}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <StepProgress total={3} current={step} label={t("step", { current: step, total: 3 })} />

      {step === 1 ? (
        <Card className="flex flex-col gap-4">
          <h2 className="text-h3">{t("uploadTitle")}</h2>
          <p className="text-small text-body">{t("uploadText", { max: MAX_IMPORT_ROWS })}</p>
          <FormAlert tone="info">{t("privacyHint")}</FormAlert>
          {fileError ? <FormAlert>{t(`errors.${fileError}` as never)}</FormAlert> : null}
          <label
            htmlFor="import-file"
            className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border-strong px-6 py-8 text-center hover:border-accent focus-within:border-accent"
          >
            <Upload aria-hidden className="size-7 text-foreground" />
            <span className="font-semibold text-foreground">{t("chooseFile")}</span>
            <span className="text-caption text-muted">{t("fileTypes")}</span>
            <input
              id="import-file"
              type="file"
              accept=".csv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </label>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadText(`${t("templateFilename")}.csv`, toCsv([[t("templateName"), t("templateUsername")]]))
            }
          >
            <Download aria-hidden />
            {t("template")}
          </Button>
        </Card>
      ) : null}

      {step >= 2 && parsed && preview ? (
        <Card className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <FileSpreadsheet aria-hidden className="size-5 text-foreground" />
            <p className="min-w-0 flex-1 truncate text-small text-body">
              {t("fileInfo", { name: parsed.fileName, rows: parsed.rows.length })}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setParsed(null);
                setStep(1);
              }}
            >
              {t("otherFile")}
            </Button>
          </div>
          {step === 2 ? (
            <>
              <h2 className="text-h3">{t("mappingTitle")}</h2>
              <Checkbox label={t("hasHeader")} checked={hasHeader} onCheckedChange={(c) => setHasHeader(c === true)} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="map-name" className="text-small font-medium text-foreground">
                    {t("mapName")}
                  </label>
                  <select
                    id="map-name"
                    className={selectClass}
                    value={mapping.displayName}
                    onChange={(e) => setMapping((m) => ({ ...m, displayName: Number(e.target.value) }))}
                  >
                    {columns.map((c) => (
                      <option key={c.index} value={c.index}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="map-username" className="text-small font-medium text-foreground">
                    {t("mapUsername")}
                  </label>
                  <select
                    id="map-username"
                    className={selectClass}
                    value={mapping.username ?? ""}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, username: e.target.value === "" ? null : Number(e.target.value) }))
                    }
                  >
                    <option value="">{t("mapGenerate")}</option>
                    {columns.map((c) => (
                      <option key={c.index} value={c.index}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Button type="button" variant="primary" size="md" onClick={() => setStep(3)}>
                {t("toPreview")}
              </Button>
            </>
          ) : null}
        </Card>
      ) : null}

      {step === 3 && preview ? (
        <Card className="flex flex-col gap-4">
          <h2 className="text-h3">{t("previewTitle")}</h2>
          <div className="flex flex-wrap gap-2" aria-live="polite">
            <Badge tone="success">{t("countOk", { count: okRows.length })}</Badge>
            <Badge tone="next">
              {t("countDuplicate", { count: skipped.filter((r) => r.status === "duplicate").length })}
            </Badge>
            <Badge tone="danger">
              {t("countError", { count: skipped.filter((r) => r.status === "error").length })}
            </Badge>
          </div>
          {preview.truncated ? <FormAlert tone="info">{t("truncated", { max: MAX_IMPORT_ROWS })}</FormAlert> : null}
          <div className="max-h-[28rem] overflow-auto rounded-md border border-border">
            <table className="w-full text-left text-small">
              <caption className="sr-only">{t("previewTitle")}</caption>
              <thead className="sticky top-0 bg-surface-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("row")}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("mapName")}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("mapUsername")}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t("status")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.row} className="border-t border-border">
                    <td className="tabular px-3 py-2 text-muted">{r.row}</td>
                    <td className="px-3 py-2 text-foreground">{r.displayName || "–"}</td>
                    <td className="px-3 py-2 text-body">{r.username || t("generated")}</td>
                    <td className="px-3 py-2">
                      {r.status === "ok" ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <CheckCircle2 aria-hidden className="size-4" />
                          {t("statusOk")}
                        </span>
                      ) : (
                        <span className={r.status === "error" ? "text-danger" : "text-foreground"}>
                          {r.issue && ["duplicateName", "duplicateUsername"].includes(r.issue)
                            ? t(`issues.${r.issue}` as never)
                            : tv((r.issue ?? "required") as never)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.status === "error" ? <FormAlert>{te(result.formError as never)}</FormAlert> : null}
          <p className="text-small text-body">{t("confirmText")}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="secondary" size="md" onClick={() => setStep(2)}>
              {t("backToMapping")}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={pending}
              disabled={okRows.length === 0}
              onClick={submit}
            >
              {t("confirm", { count: okRows.length })}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
