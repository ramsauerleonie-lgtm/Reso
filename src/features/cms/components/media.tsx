"use client";

import { useRef, useState } from "react";
import { FileAudio, FileText, FileVideo, ImageIcon, Subtitles, Upload } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { createUploadAction, finishUploadAction } from "../actions";
import type { MediaAsset } from "../queries";
import { guessMime, MEDIA_LIMITS, mediaKindFor, type MediaKind } from "../schemas";

export const MEDIA_ICONS: Record<MediaKind, typeof FileVideo> = {
  video: FileVideo,
  audio: FileAudio,
  pdf: FileText,
  image: ImageIcon,
  captions: Subtitles,
};

/** Redaktionsvorschau eines Mediums (rechtegeprüft, signierte URL über /api/files). */
export function assetSrc(assetId: string) {
  return `/api/files/${assetId}?type=asset`;
}

export function assetLabel(a: Pick<MediaAsset, "title" | "originalName" | "id">) {
  return a.title || a.originalName || a.id.slice(0, 8);
}

/** Dauer einer Video-/Audiodatei im Browser ermitteln (keine Verarbeitung auf dem Server). */
function readDuration(file: File, kind: MediaKind): Promise<number | null> {
  if (kind !== "video" && kind !== "audio") return Promise.resolve(null);
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    const url = URL.createObjectURL(file);
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    el.preload = "metadata";
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? Math.round(el.duration) : null);
    el.onerror = () => done(null);
    el.src = url;
  });
}

/** Datei per signierter Upload-URL direkt in den privaten Speicher (mit Fortschritt). */
function putFile(url: string, file: File, mime: string, onProgress: (p: number) => void) {
  return new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", mime);
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.setRequestHeader("x-upsert", "false");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (key) xhr.setRequestHeader("apikey", key);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });
}

/**
 * Hochladen: Typ/Größe werden im Browser vorgeprüft und in der Datenbank verbindlich geprüft.
 * `accept` begrenzt die erlaubten Medienarten (z. B. nur Bilder im Texteditor).
 */
export function MediaUploader({
  accept,
  onUploaded,
  compact,
}: {
  accept: readonly MediaKind[];
  onUploaded?: (asset: { id: string; kind: MediaKind; title: string }) => void;
  compact?: boolean;
}) {
  const t = useTranslations("cms.media");
  const tErr = useTranslations("cms.errors");
  const format = useFormatter();
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mimes = accept.flatMap((k) => MEDIA_LIMITS[k].mimes);
  const exts = accept.includes("captions") ? [...mimes, ".vtt"] : mimes;

  async function upload(file: File) {
    setError(null);
    const mime = guessMime(file);
    const kind = mediaKindFor(mime, file.size);
    if (!kind || !accept.includes(kind)) {
      const known = accept.find((k) => MEDIA_LIMITS[k].mimes.includes(mime));
      setError(
        known
          ? t("tooLarge", {
              max: format.number(MEDIA_LIMITS[known].maxBytes / 1024 ** 2, { maximumFractionDigits: 0 }),
            })
          : t("wrongType"),
      );
      return;
    }
    setProgress(0);
    const created = await createUploadAction({
      mime,
      size: file.size,
      name: file.name.slice(0, 200),
      title: title.trim(),
      locale: null,
    });
    if (!created.ok || !created.data) {
      setProgress(null);
      setError(tErr(created.ok ? "generic" : created.error));
      return;
    }
    const [sent, duration] = await Promise.all([
      putFile(created.data.uploadUrl, file, mime, setProgress),
      readDuration(file, kind),
    ]);
    if (!sent) {
      setProgress(null);
      setError(t("uploadFailed"));
      return;
    }
    const finished = await finishUploadAction(created.data.id, duration);
    setProgress(null);
    if (!finished.ok) {
      setError(tErr(finished.error));
      return;
    }
    toast({ title: t("uploaded"), tone: "success" });
    onUploaded?.({ id: created.data.id, kind, title: title.trim() || file.name });
    setTitle("");
    if (input.current) input.current.value = "";
  }

  const busy = progress !== null;
  return (
    <div className={cn("flex flex-col gap-3", !compact && "rounded-lg border border-dashed border-border-input p-4")}>
      <TextField
        label={t("titleLabel")}
        optionalLabel={t("optional")}
        value={title}
        maxLength={120}
        onChange={(e) => setTitle(e.target.value)}
        disabled={busy}
      />
      <input
        ref={input}
        type="file"
        accept={exts.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <Button type="button" variant="secondary" loading={busy} onClick={() => input.current?.click()}>
        <Upload aria-hidden />
        {t("choose")}
      </Button>
      <p className="text-caption text-muted">
        {accept
          .map((k) =>
            t("limit", {
              kind: t(`kinds.${k}`),
              max: format.number(MEDIA_LIMITS[k].maxBytes / 1024 ** 2, { maximumFractionDigits: 0 }),
            }),
          )
          .join(" · ")}
      </p>
      {progress !== null ? <Progress value={progress} label={t("progress", { percent: progress })} /> : null}
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Auswahl eines Mediums aus der Bibliothek (nur passende, fertig hochgeladene Dateien)
 * oder neues Hochladen. `value` = ausgewählte ID.
 */
export function MediaPicker({
  label,
  kind,
  library,
  value,
  onChange,
  hint,
}: {
  label: string;
  kind: MediaKind;
  library: MediaAsset[];
  value: string | null;
  onChange: (id: string | null) => void;
  hint?: string;
}) {
  const t = useTranslations("cms.media");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState<MediaAsset[]>([]);
  const items = [...extra, ...library].filter((a) => a.kind === kind && a.status === "ready");
  const selected = items.find((a) => a.id === value);
  const Icon = MEDIA_ICONS[kind];
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-small font-medium text-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-border-input bg-surface p-2">
        <Icon aria-hidden className="ml-1 size-5 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate text-small text-body">
          {selected ? assetLabel(selected) : value ? t("unknownAsset") : t("none")}
        </span>
        {value ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
            {t("remove")}
          </Button>
        ) : null}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button" size="sm" variant="secondary">
              {value ? t("change") : t("select")}
            </Button>
          </DialogTrigger>
          <DialogContent title={label} closeLabel={tc("close")} className="sm:max-w-xl">
            <MediaChooser
              items={items}
              kind={kind}
              onPick={(id) => {
                onChange(id);
                setOpen(false);
              }}
              onUploaded={(a) => {
                setExtra((e) => [
                  {
                    id: a.id,
                    kind: a.kind,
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
                onChange(a.id);
                setOpen(false);
              }}
            />
          </DialogContent>
        </Dialog>
      </div>
      {hint ? <p className="text-caption text-muted">{hint}</p> : null}
    </div>
  );
}

/** Liste + Upload innerhalb eines Dialogs (auch vom Texteditor für Bilder genutzt). */
export function MediaChooser({
  items,
  kind,
  onPick,
  onUploaded,
}: {
  items: MediaAsset[];
  kind: MediaKind;
  onPick: (id: string, label: string) => void;
  onUploaded: (asset: { id: string; kind: MediaKind; title: string }) => void;
}) {
  const t = useTranslations("cms.media");
  const [query, setQuery] = useState("");
  const shown = items.filter((a) => assetLabel(a).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 50);
  return (
    <div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto">
      <TextField label={t("search")} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      {shown.length === 0 ? (
        <p className="text-small text-muted">{t("emptyKind")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {shown.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onPick(a.id, assetLabel(a))}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-small text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                {kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signierte Vorschau
                  <img src={assetSrc(a.id)} alt="" className="size-10 rounded object-cover" loading="lazy" />
                ) : null}
                <span className="truncate">{assetLabel(a)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <MediaUploader accept={[kind]} onUploaded={onUploaded} />
    </div>
  );
}
