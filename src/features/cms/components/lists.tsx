"use client";

import { useState } from "react";
import { History, Pencil, Plus, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import {
  deleteImpulseAction,
  deleteMediaAction,
  reorderAction,
  restoreVersionAction,
  saveImpulseAction,
  updateMediaAction,
} from "../actions";
import type { CmsContentRow, CmsModuleRow, CmsProgramRow, Impulse, MediaAsset, VersionRow } from "../queries";
import { LOCALES, MEDIA_KINDS, type CmsLocale, type MediaKind } from "../schemas";
import { SortableList, StatusBadge, useCmsAction } from "./cms-kit";
import { assetLabel, assetSrc, MEDIA_ICONS, MediaUploader } from "./media";

const rowLink =
  "block truncate text-small font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring";

export function ProgramList({ programs }: { programs: CmsProgramRow[] }) {
  const t = useTranslations("cms.lists");
  const { run, pending } = useCmsAction();
  if (programs.length === 0) return <p className="text-small text-muted">{t("noPrograms")}</p>;
  return (
    <SortableList
      items={programs}
      label={t("programsLabel")}
      itemLabel={(p) => p.title ?? p.slug}
      disabled={pending}
      onReorder={(ids) => run(() => reorderAction({ kind: "programs", parentId: null, ids }))}
      renderItem={(p) => (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <Link href={`/admin/content/programs/${p.id}`} className={rowLink}>
              {p.title ?? p.slug}
            </Link>
            <p className="text-caption text-muted">
              {p.slug} · {t("moduleCount", { count: p.modules })}
            </p>
          </div>
          <StatusBadge status={p.status} />
        </div>
      )}
    />
  );
}

export function ModuleList({ programId, modules }: { programId: string; modules: CmsModuleRow[] }) {
  const t = useTranslations("cms.lists");
  const { run, pending } = useCmsAction();
  if (modules.length === 0) return <p className="text-small text-muted">{t("noModules")}</p>;
  return (
    <SortableList
      items={modules}
      label={t("modulesLabel")}
      itemLabel={(m) => m.title ?? t("untitled")}
      disabled={pending}
      onReorder={(ids) => run(() => reorderAction({ kind: "modules", parentId: programId, ids }))}
      renderItem={(m, i) => (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <Link href={`/admin/content/modules/${m.id}`} className={rowLink}>
              {t("modulePrefix", { n: i + 1 })} {m.title ?? t("untitled")}
            </Link>
            <p className="text-caption text-muted">{t("contentCount", { count: m.contents })}</p>
          </div>
          {m.isPlaceholder ? <Badge tone="outline">{t("placeholder")}</Badge> : null}
          <StatusBadge status={m.status} />
        </div>
      )}
    />
  );
}

export function ContentList({ moduleId, contents }: { moduleId: string; contents: CmsContentRow[] }) {
  const t = useTranslations("cms.lists");
  const tp = useTranslations("programs");
  const tc = useTranslations("cms.content");
  const { run, pending } = useCmsAction();
  if (contents.length === 0) return <p className="text-small text-muted">{t("noContents")}</p>;
  return (
    <SortableList
      items={contents}
      label={t("contentsLabel")}
      itemLabel={(c) => c.title ?? t("untitled")}
      disabled={pending}
      onReorder={(ids) => run(() => reorderAction({ kind: "contents", parentId: moduleId, ids }))}
      renderItem={(c) => (
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <Link href={`/admin/content/contents/${c.id}`} className={rowLink}>
              {c.title ?? t("untitled")}
            </Link>
            <p className="text-caption text-muted">
              {tp(`kind.${c.kind}`)} · {tc(`audiences.${c.audience as "learner" | "teacher" | "parent"}`)}
            </p>
          </div>
          <StatusBadge status={c.status} />
        </div>
      )}
    />
  );
}

/** Frühere Fassungen (je Änderung der Stand davor); Wiederherstellen legt selbst eine Fassung an. */
export function VersionList({ versions }: { versions: VersionRow[] }) {
  const t = useTranslations("cms.versions");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run, pending } = useCmsAction();
  return (
    <section aria-labelledby="versions-title" className="flex flex-col gap-3">
      <h2 id="versions-title" className="flex items-center gap-2 text-h3">
        <History aria-hidden className="size-5" />
        {t("title")}
      </h2>
      <p className="text-small text-body">{t("text")}</p>
      {versions.length === 0 ? (
        <p className="text-small text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {versions.slice(0, 20).map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-small text-foreground">
                  {t(`actions.${v.action as "update" | "status" | "restore"}`)}
                </p>
                <p className="text-caption text-muted">
                  {format.dateTime(new Date(v.createdAt), { dateStyle: "medium", timeStyle: "short" })}
                  {v.author ? ` · ${v.author}` : ""}
                </p>
              </div>
              <ConfirmDialog
                trigger={
                  <Button type="button" size="sm" variant="secondary" disabled={pending}>
                    {t("restore")}
                  </Button>
                }
                title={t("restoreTitle")}
                description={t("restoreText")}
                confirmLabel={t("restore")}
                cancelLabel={tc("cancel")}
                tone="accent"
                onConfirm={() => run(() => restoreVersionAction(v.id), { success: t("restored") })}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Medienbibliothek
// -----------------------------------------------------------------------------
function MediaRow({ asset }: { asset: MediaAsset }) {
  const t = useTranslations("cms.media");
  const tf = useTranslations("cms.form");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run, pending } = useCmsAction();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(asset.title ?? "");
  const [locale, setLocale] = useState<string>(asset.locale ?? "");
  const Icon = MEDIA_ICONS[asset.kind];
  return (
    <li className="flex flex-col gap-3 px-3 py-3">
      <div className="flex flex-wrap items-center gap-3">
        {asset.kind === "image" && asset.status === "ready" ? (
          // eslint-disable-next-line @next/next/no-img-element -- signierte Vorschau
          <img src={assetSrc(asset.id)} alt="" className="size-12 rounded object-cover" loading="lazy" />
        ) : (
          <span className="grid size-12 place-items-center rounded bg-surface-muted text-muted">
            <Icon aria-hidden className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-small font-medium text-foreground">{assetLabel(asset)}</p>
          <p className="text-caption text-muted">
            {t(`kinds.${asset.kind}`)}
            {asset.sizeBytes ? ` · ${format.number(asset.sizeBytes / 1024 ** 2, { maximumFractionDigits: 1 })} MB` : ""}
            {asset.locale ? ` · ${asset.locale.toUpperCase()}` : ""}
            {` · ${format.dateTime(new Date(asset.createdAt), { dateStyle: "medium" })}`}
          </p>
        </div>
        {asset.status === "pending" ? <Badge tone="next">{t("pending")}</Badge> : null}
        {asset.status === "ready" ? (
          <Button asChild size="sm" variant="ghost">
            <a href={assetSrc(asset.id)} target="_blank" rel="noopener noreferrer">
              {t("open")}
            </a>
          </Button>
        ) : null}
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={t("editItem", { item: assetLabel(asset) })}
          aria-expanded={editing}
          onClick={() => setEditing((e) => !e)}
        >
          <Pencil aria-hidden />
        </Button>
        <ConfirmDialog
          trigger={
            <Button type="button" size="icon" variant="ghost" aria-label={t("deleteItem", { item: assetLabel(asset) })}>
              <Trash2 aria-hidden />
            </Button>
          }
          title={t("deleteTitle")}
          description={t("deleteText")}
          confirmLabel={t("delete")}
          cancelLabel={tc("cancel")}
          onConfirm={() => run(() => deleteMediaAction(asset.id), { success: t("deleted") })}
        />
      </div>
      {editing ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
          <TextField label={t("titleLabel")} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          <SelectField
            label={t("locale")}
            value={locale}
            onChange={setLocale}
            options={[
              { value: "", label: t("anyLocale") },
              ...LOCALES.map((l) => ({ value: l, label: tf(`locales.${l}`) })),
            ]}
          />
          <Button
            type="button"
            variant="primary"
            loading={pending}
            onClick={() =>
              run(() => updateMediaAction(asset.id, title, (locale || null) as CmsLocale | null), {
                success: tf("saved"),
                onDone: () => setEditing(false),
              })
            }
          >
            {tf("save")}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

export function MediaLibrary({ assets }: { assets: MediaAsset[] }) {
  const t = useTranslations("cms.media");
  const [kind, setKind] = useState<MediaKind | "">("");
  const [query, setQuery] = useState("");
  const shown = assets.filter(
    (a) => (!kind || a.kind === kind) && assetLabel(a).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-labelledby="media-list" className="flex flex-col gap-3">
        <h2 id="media-list" className="sr-only">
          {t("listTitle")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={t("search")} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          <SelectField
            label={t("filter")}
            value={kind}
            onChange={(v) => setKind(v as MediaKind | "")}
            options={[
              { value: "", label: t("allKinds") },
              ...MEDIA_KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) })),
            ]}
          />
        </div>
        {shown.length === 0 ? (
          <p className="text-small text-muted">{assets.length === 0 ? t("empty") : t("noMatch")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {shown.map((a) => (
              <MediaRow key={a.id} asset={a} />
            ))}
          </ul>
        )}
      </section>
      <Card className="flex flex-col gap-3">
        <h2 className="text-h3">{t("uploadTitle")}</h2>
        <p className="text-small text-body">{t("uploadText")}</p>
        <MediaUploader accept={MEDIA_KINDS} compact />
      </Card>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Familien-Impulse (Eltern)
// -----------------------------------------------------------------------------
function ImpulseForm({ impulse, onDone }: { impulse?: Impulse; onDone: () => void }) {
  const t = useTranslations("cms.impulses");
  const tf = useTranslations("cms.form");
  const { run, pending } = useCmsAction();
  const [locale, setLocale] = useState<CmsLocale>(impulse?.locale ?? "de");
  const [title, setTitle] = useState(impulse?.title ?? "");
  const [body, setBody] = useState(impulse?.body ?? "");
  const [status, setStatus] = useState<"draft" | "published">(impulse?.status ?? "draft");
  const [from, setFrom] = useState(impulse?.activeFrom ?? "");
  const [until, setUntil] = useState(impulse?.activeUntil ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim() || !body.trim()) return setError(t("required"));
        if (from && until && until < from) return setError(t("dateOrder"));
        setError(null);
        run(
          () =>
            saveImpulseAction({
              id: impulse?.id ?? null,
              locale,
              title,
              body,
              status,
              activeFrom: from || null,
              activeUntil: until || null,
            }),
          { success: tf("saved"), onDone },
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label={t("locale")}
          value={locale}
          onChange={(v) => setLocale(v as CmsLocale)}
          options={LOCALES.map((l) => ({ value: l, label: tf(`locales.${l}`) }))}
        />
        <SelectField
          label={t("status")}
          value={status}
          onChange={(v) => setStatus(v as "draft" | "published")}
          options={[
            { value: "draft", label: t("draft") },
            { value: "published", label: t("published") },
          ]}
        />
      </div>
      <TextField label={tf("title")} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      <TextAreaField
        label={t("body")}
        value={body}
        maxLength={2000}
        counter
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={t("from")}
          optionalLabel={tf("optional")}
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={t("until")}
          optionalLabel={tf("optional")}
          type="date"
          value={until}
          onChange={(e) => setUntil(e.target.value)}
        />
      </div>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" loading={pending}>
          {tf("save")}
        </Button>
        <Button type="button" variant="secondary" onClick={onDone}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

export function ImpulseManager({ impulses }: { impulses: Impulse[] }) {
  const t = useTranslations("cms.impulses");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run } = useCmsAction();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const range = (i: Impulse) =>
    [i.activeFrom, i.activeUntil].some(Boolean)
      ? t("range", {
          from: i.activeFrom ? format.dateTime(new Date(i.activeFrom), { dateStyle: "medium" }) : "…",
          until: i.activeUntil ? format.dateTime(new Date(i.activeUntil), { dateStyle: "medium" }) : "…",
        })
      : t("noRange");
  return (
    <div className="flex flex-col gap-4">
      {editing === null ? (
        <Button type="button" variant="primary" className="self-start" onClick={() => setEditing("new")}>
          <Plus aria-hidden />
          {t("add")}
        </Button>
      ) : null}
      {editing === "new" ? (
        <Card>
          <ImpulseForm onDone={() => setEditing(null)} />
        </Card>
      ) : null}
      {impulses.length === 0 ? (
        <p className="text-small text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {impulses.map((i) => (
            <li key={i.id}>
              <Card className="flex flex-col gap-3">
                {editing === i.id ? (
                  <ImpulseForm impulse={i} onDone={() => setEditing(null)} />
                ) : (
                  <>
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-semibold text-foreground">{i.title}</h3>
                        <p className="text-caption text-muted">
                          {i.locale.toUpperCase()} · {range(i)}
                        </p>
                      </div>
                      <Badge tone={i.status === "published" ? "success" : "info"}>
                        {i.status === "published" ? t("published") : t("draft")}
                      </Badge>
                    </div>
                    <p className="whitespace-pre-line text-small text-body">{i.body}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(i.id)}>
                        <Pencil aria-hidden />
                        {t("edit")}
                      </Button>
                      <ConfirmDialog
                        trigger={
                          <Button type="button" size="sm" variant="destructive">
                            <Trash2 aria-hidden />
                            {t("delete")}
                          </Button>
                        }
                        title={t("deleteTitle")}
                        description={t("deleteText")}
                        confirmLabel={t("delete")}
                        cancelLabel={tc("cancel")}
                        onConfirm={() => run(() => deleteImpulseAction(i.id), { success: t("deleted") })}
                      />
                    </div>
                  </>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
