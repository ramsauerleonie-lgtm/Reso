"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Bookmark, BookmarkCheck, Download, NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { StepProgress } from "@/components/ui/progress";
import { recordProgressAction, saveModuleNoteAction, toggleBookmarkAction } from "../actions";
import { isAnswered, type Answer, type Exercise } from "../definitions";
import { mediaUrl } from "../media-utils";
import { ExerciseField, SaveIndicator, type SaveState } from "./exercise-field";
import { CompleteRow } from "./video-player";

function useComplete(contentId: string, track: boolean, initiallyCompleted: boolean) {
  const t = useTranslations("authErrors");
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const complete = () =>
    start(async () => {
      if (!track) return;
      const result = await recordProgressAction({ contentId, positionSeconds: 0, completed: true });
      if (result.ok) setCompleted(true);
      else setError(t(result.error as never));
    });
  return { completed, error, pending, complete };
}

/** Workbook (Tafel 05 #4): Seiten mit Antwortfeldern, automatische Speicherung, PDF. */
export function Workbook({
  contentId,
  exercises,
  answers,
  hasPdf,
  track,
  completed,
  noteHref,
}: {
  contentId: string;
  exercises: Exercise[];
  answers: Record<string, Answer>;
  hasPdf: boolean;
  track: boolean;
  completed: boolean;
  noteHref: string;
}) {
  const t = useTranslations("programs.workbook");
  const tp = useTranslations("programs.player");
  const [page, setPage] = useState(0);
  const done = useComplete(contentId, track, completed);
  const heading = useRef<HTMLDivElement>(null);
  const total = exercises.length;
  const current = exercises[page];
  const go = (next: number) => {
    setPage(next);
    heading.current?.focus();
  };

  return (
    <div className="flex flex-col gap-5">
      {total > 0 && current ? (
        <>
          <div ref={heading} tabIndex={-1} className="flex flex-col gap-2 outline-none">
            <p className="text-small font-medium text-foreground">{t("pageOf", { current: page + 1, total })}</p>
            <StepProgress total={total} current={page + 1} label={t("pageOf", { current: page + 1, total })} />
          </div>
          <div className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6">
            <ExerciseField key={current.id} exercise={current} initial={answers[current.id]} handwriting />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="ghost" size="sm" asChild>
              <a href={noteHref}>
                <NotebookPen aria-hidden />
                {t("note")}
              </a>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="secondary" onClick={() => go(page - 1)} disabled={page === 0}>
              {t("back")}
            </Button>
            {page < total - 1 ? (
              <Button type="button" variant="primary" onClick={() => go(page + 1)}>
                {t("next")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                onClick={done.complete}
                disabled={!track || done.completed || done.pending}
              >
                {done.completed ? tp("completed") : t("finish")}
              </Button>
            )}
          </div>
          {!track ? <p className="text-small text-muted">{tp("previewHint")}</p> : null}
          {done.error ? (
            <p role="alert" className="text-small text-danger">
              {done.error}
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-body">{t("empty")}</p>
      )}
      {hasPdf ? (
        <Button variant="link" asChild className="self-start">
          <a href={mediaUrl(contentId, { download: true })}>
            <Download aria-hidden className="size-4" />
            {t("downloadPdf")}
          </a>
        </Button>
      ) : null}
    </div>
  );
}

/** Übungsset: alle Übungen untereinander, Abschluss am Ende. */
export function ExerciseSet({
  contentId,
  exercises,
  answers,
  track,
  completed,
}: {
  contentId: string;
  exercises: Exercise[];
  answers: Record<string, Answer>;
  track: boolean;
  completed: boolean;
}) {
  const t = useTranslations("programs.exercise");
  const done = useComplete(contentId, track, completed);
  const [answered, setAnswered] = useState(() => new Set(Object.keys(answers).filter((id) => isAnswered(answers[id]))));
  return (
    <div className="flex flex-col gap-5">
      {exercises.length === 0 ? <p className="text-body">{t("empty")}</p> : null}
      {exercises.map((e) => (
        <div key={e.id} className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-5">
          <ExerciseField
            exercise={e}
            initial={answers[e.id]}
            onAnswered={(a) =>
              setAnswered((prev) => {
                const next = new Set(prev);
                if (isAnswered(a)) next.add(e.id);
                else next.delete(e.id);
                return next;
              })
            }
          />
        </div>
      ))}
      {exercises.length > 0 ? (
        <p className="text-small text-body">{t("answeredCount", { count: answered.size, total: exercises.length })}</p>
      ) : null}
      <CompleteRow
        track={track}
        completed={done.completed}
        pending={done.pending}
        error={done.error}
        onComplete={done.complete}
        label={t("finish")}
      />
    </div>
  );
}

/** Texte, Gruppenaufgaben, Abschlussaktivität: lesen und als erledigt markieren. */
export function MarkDone({ contentId, track, completed }: { contentId: string; track: boolean; completed: boolean }) {
  const t = useTranslations("programs.player");
  const done = useComplete(contentId, track, completed);
  return (
    <CompleteRow
      track={track}
      completed={done.completed}
      pending={done.pending}
      error={done.error}
      onComplete={done.complete}
      label={t("markDone")}
    />
  );
}

/** Persönliche Notiz zum Modul (privat, automatische Speicherung beim Verlassen des Felds). */
export function ModuleNote({ moduleId, initial }: { moduleId: string; initial: string }) {
  const t = useTranslations("programs.module");
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const last = useRef(initial);
  const save = async (body: string) => {
    if (body === last.current) return;
    setState("saving");
    const result = await saveModuleNoteAction({ moduleId, body });
    if (result.ok) {
      last.current = body;
      setState("saved");
      setError(null);
    } else {
      setState("error");
      setError(result.error);
    }
  };
  return (
    <div className="flex flex-col gap-1">
      <TextAreaField
        id="module-note"
        label={t("noteLabel")}
        hint={t("noteHint")}
        defaultValue={initial}
        maxLength={5000}
        counter
        onBlur={(e) => void save(e.target.value)}
      />
      <SaveIndicator state={state} error={error} />
    </div>
  );
}

/** Merken-Schalter (Programm, Modul oder Inhalt). */
export function BookmarkButton({
  type,
  id,
  saved: initial,
}: {
  type: "program" | "module" | "content";
  id: string;
  saved: boolean;
}) {
  const t = useTranslations("programs");
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-pressed={saved}
      aria-label={saved ? t("unsave") : t("save")}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const next = !saved;
          setSaved(next);
          const result = await toggleBookmarkAction({ type, id, saved: next });
          if (!result.ok) setSaved(!next);
        })
      }
    >
      {saved ? <BookmarkCheck aria-hidden className="fill-current" /> : <Bookmark aria-hidden />}
    </Button>
  );
}
