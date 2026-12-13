"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Download, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { formatCode } from "@/components/ui/code-input";
import { downloadText } from "@/lib/browser/download";
import { toCsv } from "../import-utils";

export type IssuedCode = { displayName: string; username: string; code: string | null; expiresAt: string | null };

/**
 * Einmalig angezeigte Zugangscodes. Der CSV-Export entsteht ausschließlich im
 * Browser aus dieser Antwort; der Server speichert keine Klartext-Codes.
 */
export function CodesResult({
  codes,
  onClose,
  variant = "students",
}: {
  codes: IssuedCode[];
  onClose?: () => void;
  /** licenses: Aktivierungscodes (16 Zeichen) statt Schüler-Einmalcodes. */
  variant?: "students" | "licenses";
}) {
  const t = useTranslations(variant === "licenses" ? "licenses.codes" : "teach.codes");
  const groups = variant === "licenses" ? [4, 4, 4, 4] : [5, 5];
  const tc = useTranslations("common");
  const format = useFormatter();
  const date = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) : "–";
  const withCode = codes.filter((c) => c.code);
  const asText = withCode
    .map((c) => `${c.displayName}\t${variant === "students" ? "@" : ""}${c.username}\t${formatCode(c.code!, groups)}`)
    .join("\n");

  const exportCsv = () => {
    const rows = [
      [t("csvName"), t("csvUsername"), t("csvCode"), t("csvValidUntil")],
      ...withCode.map((c) => [c.displayName, c.username, formatCode(c.code!, groups), date(c.expiresAt)]),
    ];
    downloadText(`${t("csvFilename")}.csv`, toCsv(rows));
  };

  return (
    <Card className="flex flex-col gap-4 border-primary" role="status">
      <div className="flex items-start gap-3">
        <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
        <div>
          <h2 className="text-h3">{t("title", { count: withCode.length })}</h2>
          <p className="mt-1 text-small text-body">{t("text")}</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-small">
          <caption className="sr-only">{t("title", { count: withCode.length })}</caption>
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-2 pr-3 font-medium">
                {t("csvName")}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {t("csvUsername")}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {t("csvCode")}
              </th>
              <th scope="col" className="py-2 font-medium">
                {t("csvValidUntil")}
              </th>
            </tr>
          </thead>
          <tbody>
            {codes.map((c) => (
              <tr key={c.username} className="border-b border-border last:border-0">
                <td className="py-2 pr-3 text-foreground">{c.displayName}</td>
                <td className="py-2 pr-3 text-body">{variant === "students" ? `@${c.username}` : c.username}</td>
                <td className="tabular py-2 pr-3 font-semibold tracking-wider text-foreground">
                  {c.code ? formatCode(c.code, groups) : t("noCode")}
                </td>
                <td className="py-2 text-body">{date(c.expiresAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-small text-body">{t("howTo")}</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton value={asText} label={t("copyAll")} copiedLabel={tc("copied")} />
        <Button type="button" variant="secondary" size="sm" onClick={exportCsv}>
          <Download aria-hidden />
          {t("exportCsv")}
        </Button>
        {onClose ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t("done")}
          </Button>
        ) : null}
      </div>
      <p className="text-caption text-muted">{t("exportHint")}</p>
    </Card>
  );
}
