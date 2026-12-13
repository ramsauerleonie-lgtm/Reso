"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus, Presentation, Trash2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { deleteResultAction, saveResultAction, setResultStatusAction, shareResultAction } from "../actions";
import type { ProjectResult, ResultDetail, Team } from "../queries";
import { LIMITS, VISIBILITIES, type ResultKind, type Section, type Visibility } from "../schemas";
import { SelectField, useProjectAction } from "./client-kit";

export function VisibilityBadge({ visibility }: { visibility: Visibility }) {
  const t = useTranslations("projects.results.visibility");
  return <Badge tone={visibility === "members" ? "neutral" : "info"}>{t(visibility)}</Badge>;
}

/** Ergebnis/Präsentation bearbeiten: Titel, Kurzfassung, Abschnitte (nur Text). */
export function ResultEditor({
  projectId,
  teams,
  result,
  isLead,
}: {
  projectId: string;
  teams: Team[];
  result?: ProjectResult | ResultDetail;
  isLead: boolean;
}) {
  const t = useTranslations("projects.results");
  const tc = useTranslations("common");
  const router = useRouter();
  const [kind, setKind] = useState<ResultKind>(result?.kind ?? "result");
  const [title, setTitle] = useState(result?.title ?? "");
  const [summary, setSummary] = useState(result?.summary ?? "");
  const [teamId, setTeamId] = useState(result?.teamId ?? "");
  const [sections, setSections] = useState<Section[]>(result?.sections ?? [{ heading: "", body: "" }]);
  const { run, pending } = useProjectAction();
  const shared = result && result.visibility !== "members";

  const update = (i: number, patch: Partial<Section>) =>
    setSections(sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...sections];
    const [s] = next.splice(i, 1);
    next.splice(i + d, 0, s!);
    setSections(next);
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveResultAction({
              projectId,
              resultId: result?.id ?? null,
              kind,
              title,
              summary,
              sections: sections.filter((s) => s.heading.trim()),
              teamId: teamId || null,
            }),
          { success: t("saved"), onDone: (d) => d && router.push(`/projects/results/${d.id}`) },
        );
      }}
    >
      <Segmented
        label={t("kindLabel")}
        value={kind}
        onChange={(v) => setKind(v as ResultKind)}
        options={[
          { value: "result", label: t("kinds.result") },
          { value: "presentation", label: t("kinds.presentation") },
        ]}
      />
      <TextField
        label={t("title")}
        required
        minLength={3}
        maxLength={LIMITS.title}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextAreaField
        label={t("summary")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.resultSummary}
        counter
        rows={3}
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
      />
      {teams.length ? (
        <SelectField
          label={t("team")}
          value={teamId}
          onChange={setTeamId}
          options={[{ value: "", label: t("wholeProject") }, ...teams.map((g) => ({ value: g.id, label: g.name }))]}
        />
      ) : null}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-h3">{kind === "presentation" ? t("slides") : t("sections")}</legend>
        <p className="text-caption text-muted">{t("sectionsHint")}</p>
        {sections.map((s, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
            <TextField
              label={t("heading", { n: i + 1 })}
              maxLength={LIMITS.sectionHeading}
              value={s.heading}
              onChange={(e) => update(i, { heading: e.target.value })}
            />
            <TextAreaField
              label={t("body", { n: i + 1 })}
              maxLength={LIMITS.sectionBody}
              counter
              rows={4}
              value={s.body}
              onChange={(e) => update(i, { body: e.target.value })}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={i === 0}
                onClick={() => move(i, -1)}
                aria-label={t("moveUp", { n: i + 1 })}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={i === sections.length - 1}
                onClick={() => move(i, 1)}
                aria-label={t("moveDown", { n: i + 1 })}
              >
                <ArrowDown aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSections(sections.filter((_, j) => j !== i))}
              >
                <Trash2 aria-hidden />
                {t("removeSection")}
              </Button>
            </div>
          </div>
        ))}
        {sections.length < LIMITS.sections ? (
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() => setSections([...sections, { heading: "", body: "" }])}
          >
            <Plus aria-hidden />
            {kind === "presentation" ? t("addSlide") : t("addSection")}
          </Button>
        ) : null}
      </fieldset>
      {shared && !isLead ? (
        <p role="note" className="rounded-md bg-surface-selected p-3 text-small text-foreground">
          {t("editResetsShare")}
        </p>
      ) : null}
      <Button type="submit" variant="accent" className="self-start" loading={pending} loadingLabel={tc("loading")}>
        {tc("save")}
      </Button>
    </form>
  );
}

/** Status (Entwurf/fertig), Freigabe (nur Lehrkraft, nur fertige Ergebnisse) und Löschen. */
export function ResultActions({ result, canDelete }: { result: ResultDetail; canDelete: boolean }) {
  const t = useTranslations("projects.results");
  const tVis = useTranslations("projects.results.visibility");
  const tc = useTranslations("common");
  const router = useRouter();
  const [visibility, setVisibility] = useState<Visibility>(result.visibility);
  const { run, pending } = useProjectAction();
  const options = VISIBILITIES.filter((v) => v !== "class" || result.hasClass);
  return (
    <div className="flex flex-col gap-4">
      {result.canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={result.status === "final" ? "success" : "neutral"}>{t(`state.${result.status}`)}</Badge>
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() =>
              run(() => setResultStatusAction(result.id, result.status === "final" ? "draft" : "final"), {
                success: result.status === "final" ? t("backToDraft") : t("markedFinal"),
              })
            }
          >
            {result.status === "final" ? t("toDraft") : t("toFinal")}
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <Link href={`/projects/results/${result.id}/edit`}>{t("edit")}</Link>
          </Button>
        </div>
      ) : null}
      {result.isLead ? (
        <div className="flex flex-col gap-3 rounded-lg bg-surface-muted p-4">
          <SelectField
            label={t("shareLabel")}
            hint={result.status === "final" ? t("shareHint") : t("shareNeedsFinal")}
            value={visibility}
            onChange={(v) => setVisibility(v as Visibility)}
            options={options.map((v) => ({ value: v, label: tVis(v) }))}
          />
          <Button
            variant="primary"
            className="self-start"
            disabled={visibility === result.visibility || (visibility !== "members" && result.status !== "final")}
            loading={pending}
            loadingLabel={tc("loading")}
            onClick={() => run(() => shareResultAction(result.id, visibility), { success: t("shareSaved") })}
          >
            {t("shareSave")}
          </Button>
        </div>
      ) : null}
      {canDelete ? (
        <ConfirmDialog
          trigger={
            <Button variant="destructive" className="self-start">
              <Trash2 aria-hidden />
              {t("delete")}
            </Button>
          }
          title={t("deleteTitle")}
          description={t("deleteText")}
          confirmLabel={t("delete")}
          cancelLabel={tc("cancel")}
          onConfirm={() =>
            run(() => deleteResultAction(result.id), {
              success: t("deleted"),
              onDone: () => router.push(`/projects/${result.projectId}?tab=results`),
            })
          }
        />
      ) : null}
    </div>
  );
}

/** Präsentationsmodus: ein Abschnitt pro Folie, Tastatur ← →. */
export function PresentationView({ title, sections }: { title: string; sections: Section[] }) {
  const t = useTranslations("projects.results");
  const [index, setIndex] = useState(0);
  const total = sections.length;
  if (total === 0) return <p className="text-small text-muted">{t("noSections")}</p>;
  const s = sections[Math.min(index, total - 1)]!;
  return (
    <section
      aria-roledescription={t("presentation")}
      aria-label={title}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, total - 1));
        if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
      }}
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 shadow-card focus-visible:outline-2 focus-visible:outline-ring md:p-10"
    >
      <p className="flex items-center gap-2 text-caption text-muted">
        <Presentation aria-hidden className="size-4" />
        {t("slideOf", { n: index + 1, total })}
      </p>
      <div aria-live="polite" className="flex min-h-48 flex-col gap-3">
        <h2 className="text-h1">{s.heading}</h2>
        {s.body ? <p className="whitespace-pre-line break-words text-lead text-body">{s.body}</p> : null}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <ChevronLeft aria-hidden />
          {t("prev")}
        </Button>
        <Button variant="accent" disabled={index >= total - 1} onClick={() => setIndex(index + 1)}>
          {t("next")}
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </section>
  );
}

/** Ergebnisliste im Projekt (für Mitglieder). */
export function ResultList({
  projectId,
  results,
  writable,
}: {
  projectId: string;
  results: ProjectResult[];
  writable: boolean;
}) {
  const t = useTranslations("projects.results");
  const format = useFormatter();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-body">{t("intro")}</p>
        {writable ? (
          <Button variant="accent" asChild>
            <Link href={`/projects/${projectId}/results/new`}>
              <Plus aria-hidden />
              {t("new")}
            </Link>
          </Button>
        ) : null}
      </div>
      {results.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong p-6 text-center text-small text-muted">
          {t("empty")}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {results.map((r) => (
            <li key={r.id}>
              <Link
                href={`/projects/results/${r.id}`}
                className="flex h-full flex-col gap-2 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-border-strong focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone="outline">{t(`kinds.${r.kind}`)}</Badge>
                  <Badge tone={r.status === "final" ? "success" : "neutral"}>{t(`state.${r.status}`)}</Badge>
                  <VisibilityBadge visibility={r.visibility} />
                </span>
                <span className="font-semibold text-foreground">{r.title}</span>
                {r.summary ? <span className="line-clamp-3 text-small text-body">{r.summary}</span> : null}
                <span className="text-caption text-muted">
                  {r.teamName ? `${r.teamName} · ` : ""}
                  {format.dateTime(new Date(r.updatedAt), { dateStyle: "medium" })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
