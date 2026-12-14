"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextAreaField, TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { duplicateModuleAction, saveContentAction, saveModuleAction, saveProgramAction } from "../actions";
import type { CmsContent, CmsModule, CmsProgram, MediaAsset } from "../queries";
import {
  CONTENT_AUDIENCES,
  CONTENT_KINDS,
  filledTranslations,
  LOCALES,
  MEDIA_FOR_KIND,
  PROGRAM_AUDIENCES,
  SCENES,
  slugify,
  UNLOCK_MODES,
  type CmsContentKind,
  type CmsLocale,
} from "../schemas";
import { linesToArray, LocaleTabs, useCmsAction } from "./cms-kit";
import { MediaPicker } from "./media";
import { RichTextEditor } from "./rich-text-editor";

function byLocale<T extends { locale: CmsLocale }, V>(rows: T[] | undefined, map: (row: T | undefined) => V) {
  return Object.fromEntries(LOCALES.map((l) => [l, map(rows?.find((r) => r.locale === l))])) as Record<CmsLocale, V>;
}
const filledMap = <T extends { title: string }>(tr: Record<CmsLocale, T>) =>
  ({ de: tr.de.title.trim().length > 0, en: tr.en.title.trim().length > 0 }) as Record<CmsLocale, boolean>;

function FormActions({
  pending,
  disabled,
  children,
}: {
  pending: boolean;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations("cms.form");
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" variant="primary" loading={pending} disabled={disabled}>
        {t("save")}
      </Button>
      {children}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Programm
// -----------------------------------------------------------------------------
export function ProgramForm({ program, images }: { program?: CmsProgram; images: MediaAsset[] }) {
  const t = useTranslations("cms.program");
  const tf = useTranslations("cms.form");
  const tp = useTranslations("programs");
  const router = useRouter();
  const { run, pending } = useCmsAction();
  const [locale, setLocale] = useState<CmsLocale>(program?.contentLocale ?? "de");
  const [slug, setSlug] = useState(program?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(program));
  const [scene, setScene] = useState(program?.scene ?? "mountains");
  const [audience, setAudience] = useState(program?.audience ?? "all");
  const [contentLocale, setContentLocale] = useState<CmsLocale>(program?.contentLocale ?? "de");
  const [unlockMode, setUnlockMode] = useState(program?.unlockMode ?? "monthly");
  const [coverId, setCoverId] = useState<string | null>(program?.coverId ?? null);
  const [tr, setTr] = useState(
    byLocale(program?.translations, (r) => ({
      title: r?.title ?? "",
      description: r?.description ?? "",
      audience_label: r?.audience_label ?? "",
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const cur = tr[locale];
  const update = (patch: Partial<typeof cur>) => {
    setTr((s) => ({ ...s, [locale]: { ...s[locale], ...patch } }));
    if (patch.title !== undefined && !slugTouched && locale === contentLocale) setSlug(slugify(patch.title));
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const translations = filledTranslations(LOCALES.map((l) => ({ locale: l, ...tr[l] })));
        if (translations.length === 0) return setError(tf("titleRequired"));
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return setError(t("slugInvalid"));
        setError(null);
        run(
          () =>
            saveProgramAction({
              id: program?.id ?? null,
              slug,
              scene: scene as (typeof SCENES)[number],
              audience: audience as (typeof PROGRAM_AUDIENCES)[number],
              contentLocale,
              unlockMode: unlockMode as (typeof UNLOCK_MODES)[number],
              coverId,
              translations,
            }),
          {
            success: tf("saved"),
            onDone: (id) => {
              if (!program && id) router.push(`/admin/content/programs/${id}`);
            },
            onError: (e) => e === "slugTaken" && setError(t("slugTaken")),
          },
        );
      }}
    >
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{tf("texts")}</h2>
        <LocaleTabs value={locale} onChange={setLocale} filled={filledMap(tr)} />
        <TextField
          key={`title-${locale}`}
          label={tf("title")}
          value={cur.title}
          maxLength={120}
          onChange={(e) => update({ title: e.target.value })}
        />
        <TextAreaField
          key={`desc-${locale}`}
          label={tf("description")}
          optionalLabel={tf("optional")}
          value={cur.description}
          maxLength={4000}
          counter
          onChange={(e) => update({ description: e.target.value })}
        />
        <TextField
          key={`aud-${locale}`}
          label={t("audienceLabel")}
          hint={t("audienceLabelHint")}
          optionalLabel={tf("optional")}
          value={cur.audience_label}
          maxLength={80}
          onChange={(e) => update({ audience_label: e.target.value })}
        />
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{tf("settings")}</h2>
        <TextField
          label={t("slug")}
          hint={t("slugHint")}
          value={slug}
          maxLength={60}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value.toLowerCase());
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t("contentLocale")}
            value={contentLocale}
            onChange={(v) => setContentLocale(v as CmsLocale)}
            options={LOCALES.map((l) => ({ value: l, label: tf(`locales.${l}`) }))}
          />
          <SelectField
            label={t("audience")}
            value={audience}
            onChange={setAudience}
            options={PROGRAM_AUDIENCES.map((a) => ({ value: a, label: tp(`audience.${a}`) }))}
          />
          <SelectField
            label={t("unlockMode")}
            value={unlockMode}
            onChange={setUnlockMode}
            options={UNLOCK_MODES.map((m) => ({ value: m, label: t(`unlockModes.${m}`) }))}
            hint={t(`unlockHints.${unlockMode as (typeof UNLOCK_MODES)[number]}`)}
          />
          <SelectField
            label={t("scene")}
            value={scene}
            onChange={setScene}
            options={SCENES.map((s) => ({ value: s, label: t(`scenes.${s}`) }))}
          />
        </div>
        <MediaPicker
          label={t("cover")}
          kind="image"
          library={images}
          value={coverId}
          onChange={setCoverId}
          hint={t("coverHint")}
        />
      </Card>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
      <FormActions pending={pending} />
    </form>
  );
}

// -----------------------------------------------------------------------------
// Modul
// -----------------------------------------------------------------------------
export function ModuleForm({ programId, module }: { programId: string; module?: CmsModule }) {
  const t = useTranslations("cms.module");
  const tf = useTranslations("cms.form");
  const router = useRouter();
  const { run, pending } = useCmsAction();
  const dup = useCmsAction();
  const [locale, setLocale] = useState<CmsLocale>("de");
  const [unlockAfter, setUnlockAfter] = useState(module?.unlockAfterDays?.toString() ?? "");
  const [isPlaceholder, setIsPlaceholder] = useState(module?.isPlaceholder ?? false);
  const [tr, setTr] = useState(
    byLocale(module?.translations, (r) => ({
      title: r?.title ?? "",
      description: r?.description ?? "",
      intro: r?.intro ?? "",
      goals: (r?.learning_goals ?? []).join("\n"),
      questions: (r?.reflection_questions ?? []).join("\n"),
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const cur = tr[locale];
  const update = (patch: Partial<typeof cur>) => setTr((s) => ({ ...s, [locale]: { ...s[locale], ...patch } }));

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const translations = filledTranslations(
          LOCALES.map((l) => ({
            locale: l,
            title: tr[l].title,
            description: tr[l].description,
            intro: tr[l].intro,
            learning_goals: linesToArray(tr[l].goals),
            reflection_questions: linesToArray(tr[l].questions),
          })),
        );
        if (translations.length === 0) return setError(tf("titleRequired"));
        const days = unlockAfter.trim() === "" ? null : Number(unlockAfter);
        if (days !== null && (!Number.isInteger(days) || days < 0 || days > 3650)) return setError(t("daysInvalid"));
        setError(null);
        run(
          () =>
            saveModuleAction({
              id: module?.id ?? null,
              programId,
              unlockAfterDays: days,
              isPlaceholder,
              translations,
            }),
          {
            success: tf("saved"),
            onDone: (id) => {
              if (!module && id) router.push(`/admin/content/modules/${id}`);
            },
          },
        );
      }}
    >
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{tf("texts")}</h2>
        <LocaleTabs value={locale} onChange={setLocale} filled={filledMap(tr)} />
        <TextField
          key={`title-${locale}`}
          label={tf("title")}
          hint={t("titleHint")}
          value={cur.title}
          maxLength={120}
          onChange={(e) => update({ title: e.target.value })}
        />
        <TextAreaField
          key={`desc-${locale}`}
          label={tf("description")}
          optionalLabel={tf("optional")}
          value={cur.description}
          maxLength={2000}
          counter
          onChange={(e) => update({ description: e.target.value })}
        />
        <TextAreaField
          key={`intro-${locale}`}
          label={t("intro")}
          optionalLabel={tf("optional")}
          value={cur.intro}
          maxLength={8000}
          counter
          onChange={(e) => update({ intro: e.target.value })}
        />
        <TextAreaField
          key={`goals-${locale}`}
          label={t("goals")}
          hint={tf("onePerLine")}
          optionalLabel={tf("optional")}
          value={cur.goals}
          onChange={(e) => update({ goals: e.target.value })}
        />
        <TextAreaField
          key={`questions-${locale}`}
          label={t("questions")}
          hint={tf("onePerLine")}
          optionalLabel={tf("optional")}
          value={cur.questions}
          onChange={(e) => update({ questions: e.target.value })}
        />
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{tf("settings")}</h2>
        <TextField
          label={t("unlockAfter")}
          hint={t("unlockAfterHint")}
          optionalLabel={tf("optional")}
          type="number"
          inputMode="numeric"
          min={0}
          max={3650}
          value={unlockAfter}
          onChange={(e) => setUnlockAfter(e.target.value)}
        />
        <Switch
          label={t("placeholder")}
          description={t("placeholderHint")}
          checked={isPlaceholder}
          onCheckedChange={setIsPlaceholder}
        />
      </Card>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
      <FormActions pending={pending}>
        {module ? (
          <Button
            type="button"
            variant="secondary"
            loading={dup.pending}
            onClick={() =>
              dup.run(() => duplicateModuleAction(module.id), {
                success: t("duplicated"),
                onDone: (id) => id && router.push(`/admin/content/modules/${id}`),
              })
            }
          >
            <Copy aria-hidden />
            {t("duplicate")}
          </Button>
        ) : null}
      </FormActions>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Inhalt
// -----------------------------------------------------------------------------
export function ContentForm({
  moduleId,
  content,
  library,
}: {
  moduleId: string;
  content?: CmsContent;
  library: MediaAsset[];
}) {
  const t = useTranslations("cms.content");
  const tf = useTranslations("cms.form");
  const tp = useTranslations("programs");
  const router = useRouter();
  const { run, pending } = useCmsAction();
  const [locale, setLocale] = useState<CmsLocale>("de");
  const [kind, setKind] = useState<CmsContentKind>(content?.kind ?? "text");
  const [audience, setAudience] = useState(content?.audience ?? "learner");
  const [mediaId, setMediaId] = useState<string | null>(content?.mediaId ?? null);
  const [captionsId, setCaptionsId] = useState<string | null>(content?.captionsId ?? null);
  const [duration, setDuration] = useState(
    content?.durationSeconds ? String(Math.round(content.durationSeconds / 60)) : "",
  );
  const [isRequired, setIsRequired] = useState(content?.isRequired ?? true);
  const [tr, setTr] = useState(
    byLocale(content?.translations, (r) => ({
      title: r?.title ?? "",
      body: r?.body ?? "",
      goals: (r?.learning_goals ?? []).join("\n"),
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const cur = tr[locale];
  const update = (patch: Partial<typeof cur>) => setTr((s) => ({ ...s, [locale]: { ...s[locale], ...patch } }));
  const mediaKind = MEDIA_FOR_KIND[kind];
  const images = library.filter((a) => a.kind === "image");
  const hasExercises = (content?.exercises.length ?? 0) > 0;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const translations = filledTranslations(
          LOCALES.map((l) => ({
            locale: l,
            title: tr[l].title,
            body: tr[l].body,
            learning_goals: linesToArray(tr[l].goals),
          })),
        );
        if (translations.length === 0) return setError(tf("titleRequired"));
        const minutes = duration.trim() === "" ? null : Number(duration);
        if (minutes !== null && (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440))
          return setError(t("durationInvalid"));
        setError(null);
        run(
          () =>
            saveContentAction({
              id: content?.id ?? null,
              moduleId,
              kind,
              audience: audience as (typeof CONTENT_AUDIENCES)[number],
              mediaId: mediaKind ? mediaId : null,
              captionsId: kind === "video" ? captionsId : null,
              durationSeconds: minutes === null ? null : Math.round(minutes * 60),
              isRequired,
              translations,
            }),
          {
            success: tf("saved"),
            onDone: (id) => {
              if (!content && id) router.push(`/admin/content/contents/${id}`);
            },
            onError: (e) => e === "inUse" && setError(t("kindInUse")),
          },
        );
      }}
    >
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{tf("settings")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t("kind")}
            value={kind}
            onChange={(v) => setKind(v as CmsContentKind)}
            options={CONTENT_KINDS.map((k) => ({ value: k, label: tp(`kind.${k}`) }))}
            hint={hasExercises ? t("kindLocked") : undefined}
          />
          <SelectField
            label={t("audience")}
            value={audience}
            onChange={(v) => setAudience(v as (typeof CONTENT_AUDIENCES)[number])}
            options={CONTENT_AUDIENCES.map((a) => ({ value: a, label: t(`audiences.${a}`) }))}
            hint={t(`audienceHints.${audience as (typeof CONTENT_AUDIENCES)[number]}`)}
          />
          <TextField
            label={t("duration")}
            optionalLabel={tf("optional")}
            type="number"
            inputMode="numeric"
            min={0}
            max={1440}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            hint={mediaKind === "video" || mediaKind === "audio" ? t("durationAuto") : undefined}
          />
        </div>
        <Switch
          label={t("required")}
          description={t("requiredHint")}
          checked={isRequired}
          onCheckedChange={setIsRequired}
        />
        {mediaKind ? (
          <MediaPicker
            label={t(`media.${mediaKind}`)}
            kind={mediaKind}
            library={library}
            value={mediaId}
            onChange={setMediaId}
          />
        ) : null}
        {kind === "video" ? (
          <MediaPicker
            label={t("captions")}
            kind="captions"
            library={library}
            value={captionsId}
            onChange={setCaptionsId}
            hint={t("captionsHint")}
          />
        ) : null}
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{tf("texts")}</h2>
        <LocaleTabs value={locale} onChange={setLocale} filled={filledMap(tr)} />
        <TextField
          key={`title-${locale}`}
          label={tf("title")}
          value={cur.title}
          maxLength={160}
          onChange={(e) => update({ title: e.target.value })}
        />
        <RichTextEditor
          key={`body-${locale}`}
          label={t("body")}
          value={cur.body}
          maxLength={20000}
          images={images}
          onChange={(body) => update({ body })}
        />
        <TextAreaField
          key={`goals-${locale}`}
          label={t("goals")}
          hint={tf("onePerLine")}
          optionalLabel={tf("optional")}
          value={cur.goals}
          onChange={(e) => update({ goals: e.target.value })}
        />
      </Card>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
      <FormActions pending={pending} />
    </form>
  );
}
