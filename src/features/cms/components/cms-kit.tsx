"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { CmsError, CmsResult } from "../actions";
import { moveItem, type CmsLocale, type CmsStatus } from "../schemas";

/** Führt eine CMS-Aktion aus und meldet Erfolg/Fehler als Toast. */
export function useCmsAction() {
  const tErr = useTranslations("cms.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  function run<T>(
    action: () => Promise<CmsResult<T>>,
    options: { success?: string; onDone?: (data: T | undefined) => void; onError?: (e: CmsError) => void } = {},
  ) {
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        if (options.success) toast({ title: options.success, tone: "success" });
        options.onDone?.(r.data);
      } else {
        toast({ title: tErr(r.error), tone: "error" });
        options.onError?.(r.error);
      }
    });
  }
  return { run, pending };
}

export function StatusBadge({ status }: { status: CmsStatus }) {
  const t = useTranslations("cms.status");
  return <Badge tone={status === "published" ? "success" : status === "draft" ? "info" : "outline"}>{t(status)}</Badge>;
}

/** Umschalter für die bearbeitete Sprache (Inhalte sind je Sprache gepflegt). */
export function LocaleTabs({
  value,
  onChange,
  filled,
}: {
  value: CmsLocale;
  onChange: (l: CmsLocale) => void;
  filled: Record<CmsLocale, boolean>;
}) {
  const t = useTranslations("cms.locale");
  return (
    <div role="tablist" aria-label={t("label")} className="flex gap-1 rounded-md bg-surface-muted p-1">
      {(["de", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          role="tab"
          aria-selected={value === l}
          onClick={() => onChange(l)}
          className={cn(
            "flex h-11 flex-1 items-center justify-center gap-2 rounded-[calc(var(--radius-md)-4px)] px-3 text-small font-medium",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
            value === l ? "bg-surface text-foreground shadow-card" : "text-body hover:text-foreground",
          )}
        >
          {t(l)}
          <span className="text-caption text-muted">{filled[l] ? t("filled") : t("empty")}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Sortierbare Liste: Ziehen per Maus/Touch-Griff und gleichwertig per Tastatur
 * („Nach oben“/„Nach unten“). Speichert die neue Reihenfolge sofort.
 */
export function SortableList<T extends { id: string }>({
  items,
  label,
  itemLabel,
  onReorder,
  renderItem,
  disabled,
}: {
  items: T[];
  label: string;
  itemLabel: (item: T) => string;
  onReorder: (ids: string[]) => void;
  renderItem: (item: T, index: number) => React.ReactNode;
  disabled?: boolean;
}) {
  const t = useTranslations("cms.sort");
  const [order, setOrder] = useState(items);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [lastItems, setLastItems] = useState(items);
  if (items !== lastItems) {
    setLastItems(items);
    setOrder(items);
  }

  const commit = (from: number, to: number) => {
    const next = moveItem(order, from, to);
    if (next === order || from === to) return;
    setOrder(next);
    setAnnouncement(t("moved", { item: itemLabel(order[from]!), position: to + 1 }));
    onReorder(next.map((i) => i.id));
  };

  return (
    <>
      <ol aria-label={label} className="flex flex-col gap-2">
        {order.map((item, index) => (
          <li
            key={item.id}
            draggable={!disabled}
            onDragStart={(e) => {
              setDragIndex(index);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => {
              if (dragIndex === null) return;
              e.preventDefault();
              setOverIndex(index);
            }}
            onDragLeave={() => setOverIndex((o) => (o === index ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null) commit(dragIndex, index);
              setDragIndex(null);
              setOverIndex(null);
            }}
            onDragEnd={() => {
              setDragIndex(null);
              setOverIndex(null);
            }}
            className={cn(
              "flex items-center gap-2 rounded-lg border border-border bg-surface p-2 shadow-card",
              overIndex === index && dragIndex !== index && "border-accent",
              dragIndex === index && "opacity-60",
            )}
          >
            <span aria-hidden className="grid size-11 shrink-0 cursor-grab place-items-center text-muted">
              <GripVertical className="size-5" />
            </span>
            <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
            <div className="flex shrink-0 flex-col sm:flex-row">
              <button
                type="button"
                disabled={disabled || index === 0}
                onClick={() => commit(index, index - 1)}
                aria-label={t("up", { item: itemLabel(item) })}
                className="grid size-11 place-items-center rounded-md text-foreground hover:bg-surface-muted disabled:opacity-40"
              >
                <ArrowUp aria-hidden className="size-5" />
              </button>
              <button
                type="button"
                disabled={disabled || index === order.length - 1}
                onClick={() => commit(index, index + 1)}
                aria-label={t("down", { item: itemLabel(item) })}
                className="grid size-11 place-items-center rounded-md text-foreground hover:bg-surface-muted disabled:opacity-40"
              >
                <ArrowDown aria-hidden className="size-5" />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

/** Mehrzeiliges Feld für Listen (eine Zeile = ein Eintrag). */
export function linesToArray(value: string) {
  return value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}
