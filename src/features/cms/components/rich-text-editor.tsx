"use client";

import { useId, useRef, useState } from "react";
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { inputBase, TextField } from "@/components/ui/field";
import { RichText } from "@/components/ui/rich-text";
import { safeHref } from "@/lib/rich-text/parse";
import { cn } from "@/lib/utils";
import type { MediaAsset } from "../queries";
import { assetSrc, MediaChooser } from "./media";

const TOOLS = [
  { key: "h2", icon: Heading2 },
  { key: "h3", icon: Heading3 },
  { key: "bold", icon: Bold },
  { key: "italic", icon: Italic },
  { key: "list", icon: List },
  { key: "numbered", icon: ListOrdered },
  { key: "link", icon: Link2 },
] as const;
type ToolKey = (typeof TOOLS)[number]["key"];

type Edit = { text: string; start: number; end: number };

/** Markierung umschließen (z. B. **fett**); ohne Auswahl wird ein Platzhalter eingefügt. */
export function wrapSelection(value: string, start: number, end: number, mark: string, fallback: string): Edit {
  const selected = value.slice(start, end) || fallback;
  const text = value.slice(0, start) + mark + selected + mark + value.slice(end);
  return { text, start: start + mark.length, end: start + mark.length + selected.length };
}

/** Zeilenpräfix (## , - , 1. ) für alle markierten Zeilen setzen. */
export function prefixLines(value: string, start: number, end: number, prefix: (i: number) => string): Edit {
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = value.indexOf("\n", end) === -1 ? value.length : value.indexOf("\n", end);
  const lines = value
    .slice(lineStart, lineEnd)
    .split("\n")
    .map((l, i) => prefix(i) + l.replace(/^(#{2,3} |[-*] |\d+\. )/, ""));
  const block = lines.join("\n");
  return {
    text: value.slice(0, lineStart) + block + value.slice(lineEnd),
    start: lineStart,
    end: lineStart + block.length,
  };
}

/** Block (z. B. Bildzeile) als eigene Zeile einfügen. */
export function insertBlock(value: string, at: number, block: string): Edit {
  const before = value.slice(0, at);
  const after = value.slice(at);
  const pre = before.length === 0 || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const post = after.startsWith("\n") ? "" : "\n\n";
  const text = before + pre + block + post + after;
  const pos = before.length + pre.length + block.length;
  return { text, start: pos, end: pos };
}

/**
 * Editor für einfache Formatierung (Überschriften, Listen, fett/kursiv, https-Links, Bilder).
 * Gespeichert wird reiner Text; die Vorschau nutzt dieselbe sichere Darstellung wie die App.
 */
export function RichTextEditor({
  label,
  value,
  onChange,
  maxLength,
  images,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  /** Bildbibliothek; ohne sie gibt es keine Bild-Schaltfläche. */
  images?: MediaAsset[];
  hint?: string;
}) {
  const t = useTranslations("cms.editor");
  const tc = useTranslations("common");
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [linkOpen, setLinkOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");
  const [linkError, setLinkError] = useState(false);
  const [extraImages, setExtraImages] = useState<MediaAsset[]>([]);
  const selection = useRef({ start: 0, end: 0 });

  const apply = (edit: Edit) => {
    if (edit.text.length > maxLength) return;
    onChange(edit.text);
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(edit.start, edit.end);
    });
  };
  const sel = () => {
    const el = area.current;
    return el ? { start: el.selectionStart, end: el.selectionEnd } : { start: value.length, end: value.length };
  };
  const remember = () => {
    selection.current = sel();
  };

  const runTool = (key: ToolKey) => {
    const { start, end } = sel();
    switch (key) {
      case "h2":
        return apply(prefixLines(value, start, end, () => "## "));
      case "h3":
        return apply(prefixLines(value, start, end, () => "### "));
      case "bold":
        return apply(wrapSelection(value, start, end, "**", t("sample")));
      case "italic":
        return apply(wrapSelection(value, start, end, "*", t("sample")));
      case "list":
        return apply(prefixLines(value, start, end, () => "- "));
      case "numbered":
        return apply(prefixLines(value, start, end, (i) => `${i + 1}. `));
      case "link":
        remember();
        setLinkUrl("https://");
        setLinkError(false);
        setLinkOpen(true);
    }
  };

  const insertLink = () => {
    const href = safeHref(linkUrl.trim());
    if (!href) {
      setLinkError(true);
      return;
    }
    const { start, end } = selection.current;
    const label = value.slice(start, end) || t("linkText");
    const md = `[${label.replace(/[[\]]/g, "")}](${href})`;
    setLinkOpen(false);
    apply({ text: value.slice(0, start) + md + value.slice(end), start: start + 1, end: start + 1 + label.length });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label htmlFor={id} className="text-small font-medium text-foreground">
          {label}
        </label>
        <div role="tablist" aria-label={t("mode")} className="flex gap-1 rounded-md bg-surface-muted p-1">
          {(["write", "preview"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "h-9 rounded px-3 text-small font-medium focus-visible:outline-2 focus-visible:outline-ring",
                mode === m ? "bg-surface text-foreground shadow-card" : "text-body",
              )}
            >
              {t(m)}
            </button>
          ))}
        </div>
      </div>
      {mode === "write" ? (
        <>
          <div role="toolbar" aria-label={t("toolbar")} className="flex flex-wrap gap-1">
            {TOOLS.map((tool) => (
              <Button
                key={tool.key}
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t(`tools.${tool.key}`)}
                title={t(`tools.${tool.key}`)}
                onClick={() => runTool(tool.key)}
              >
                <tool.icon aria-hidden />
              </Button>
            ))}
            {images ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("tools.image")}
                title={t("tools.image")}
                onClick={() => {
                  remember();
                  setImageOpen(true);
                }}
              >
                <ImagePlus aria-hidden />
              </Button>
            ) : null}
          </div>
          <textarea
            id={id}
            ref={area}
            value={value}
            maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)}
            aria-describedby={`${id}-hint`}
            className={cn(inputBase, "min-h-64 resize-y py-3 font-mono text-small leading-relaxed")}
          />
        </>
      ) : (
        <div className="min-h-64 rounded-md border border-border bg-surface p-4">
          {value.trim() ? (
            <RichText text={value} imageSrc={assetSrc} />
          ) : (
            <p className="text-small text-muted">{t("emptyPreview")}</p>
          )}
        </div>
      )}
      <p id={`${id}-hint`} className="flex flex-wrap justify-between gap-2 text-caption text-muted">
        <span>{hint ?? t("hint")}</span>
        <span className="tabular" aria-hidden>
          {value.length}/{maxLength}
        </span>
      </p>

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent title={t("linkTitle")} description={t("linkText2")} closeLabel={tc("close")}>
          <TextField
            label={t("linkUrl")}
            type="url"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              setLinkError(false);
            }}
            error={linkError ? t("linkInvalid") : undefined}
          />
          <Button type="button" variant="primary" onClick={insertLink}>
            {t("linkInsert")}
          </Button>
        </DialogContent>
      </Dialog>

      {images ? (
        <Dialog open={imageOpen} onOpenChange={setImageOpen}>
          <DialogContent
            title={t("imageTitle")}
            description={t("imageText")}
            closeLabel={tc("close")}
            className="sm:max-w-xl"
          >
            <MediaChooser
              kind="image"
              items={[...extraImages, ...images].filter((a) => a.kind === "image" && a.status === "ready")}
              onPick={(assetId, alt) => {
                setImageOpen(false);
                apply(insertBlock(value, selection.current.end, `![${alt.replace(/[[\]]/g, "")}](media:${assetId})`));
              }}
              onUploaded={(a) => {
                setExtraImages((e) => [
                  {
                    id: a.id,
                    kind: "image",
                    title: a.title,
                    originalName: null,
                    mimeType: "",
                    sizeBytes: null,
                    locale: null,
                    status: "ready",
                    createdAt: new Date().toISOString(),
                  },
                  ...e,
                ]);
                setImageOpen(false);
                apply(insertBlock(value, selection.current.end, `![${a.title.replace(/[[\]]/g, "")}](media:${a.id})`));
              }}
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
