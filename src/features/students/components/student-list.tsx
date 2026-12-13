"use client";

import { useMemo, useState, useTransition } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ArrowRightLeft, KeyRound, Lock, LockOpen, Search, Settings2, UserMinus, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { inputBase } from "@/components/ui/field";
import { ChipGroup } from "@/components/ui/segmented";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { AccessState, StudentRow } from "@/features/classes/queries";
import { selectClass, StudentCodeButtons } from "@/features/classes/components/class-forms";
import { cn } from "@/lib/utils";
import { batchAccessCodesAction, moveStudentAction, removeStudentAction, setStudentAccessAction } from "../actions";
import { CodesResult, type IssuedCode } from "./codes-result";

const STATE_TONE: Record<AccessState, "success" | "next" | "neutral" | "danger"> = {
  active: "success",
  code_open: "next",
  no_access: "neutral",
  disabled: "danger",
};

export function AccessBadge({ state }: { state: AccessState }) {
  const t = useTranslations("teach.students.state");
  return <Badge tone={STATE_TONE[state]}>{t(state)}</Badge>;
}

type Props = {
  students: StudentRow[];
  /** Klassenansicht: Auswahl + Sammelcodes. Ohne: Übersicht über alle Klassen. */
  classId?: string;
  moveTargets?: { id: string; name: string }[];
  readOnly?: boolean;
};

export function StudentList({ students, classId, moveTargets = [], readOnly }: Props) {
  const t = useTranslations("teach.students");
  const format = useFormatter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | AccessState>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [issued, setIssued] = useState<IssuedCode[] | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return students.filter(
      (s) =>
        (filter === "all" || s.accessState === filter) &&
        (!q ||
          s.name.toLocaleLowerCase().includes(q) ||
          s.username.includes(q) ||
          s.className.toLocaleLowerCase().includes(q)),
    );
  }, [students, query, filter]);

  if (students.length === 0) {
    return (
      <EmptyState icon={<Users />} title={t("emptyTitle")} description={t(classId ? "emptyClassText" : "emptyText")} />
    );
  }

  const selectable = classId && !readOnly;
  const allSelected = visible.length > 0 && visible.every((s) => selected.has(s.studentId));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-4">
      {issued ? <CodesResult codes={issued} onClose={() => setIssued(null)} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
          />
          <label htmlFor="student-search" className="sr-only">
            {t("search")}
          </label>
          <input
            id="student-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            className={cn(inputBase, "h-11 pl-11")}
          />
        </div>
        <ChipGroup
          label={t("filterLabel")}
          value={filter}
          onChange={(v) => setFilter(v as typeof filter)}
          options={(["all", "active", "code_open", "no_access", "disabled"] as const).map((v) => ({
            value: v,
            label: v === "all" ? t("filterAll") : t(`state.${v}`),
          }))}
        />
      </div>

      {selectable ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-muted px-4 py-2">
          <Checkbox
            label={t("selectAll", { count: visible.length })}
            checked={allSelected}
            onCheckedChange={(checked) =>
              setSelected(checked === true ? new Set(visible.map((s) => s.studentId)) : new Set())
            }
          />
          <BatchCodesButton
            classId={classId}
            studentIds={[...selected]}
            onIssued={(codes) => {
              setIssued(codes);
              setSelected(new Set());
            }}
            students={students}
          />
        </div>
      ) : null}

      <p className="text-small text-muted" aria-live="polite">
        {t("count", { shown: visible.length, total: students.length })}
      </p>

      <ul className="flex flex-col gap-2">
        {visible.map((s) => (
          <li key={s.membershipId}>
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-card sm:flex-nowrap sm:p-4">
              {selectable ? (
                <Checkbox
                  label={t("selectStudent", { name: s.name })}
                  hideLabel
                  checked={selected.has(s.studentId)}
                  onCheckedChange={() => toggle(s.studentId)}
                />
              ) : null}
              <Avatar name={s.name} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold text-foreground">{s.name}</span>
                <span className="truncate text-small text-body">
                  @{s.username}
                  {!classId ? (
                    <>
                      {" · "}
                      <Link href={`/teach/classes/${s.classId}?tab=students`} className="underline underline-offset-2">
                        {s.className}
                      </Link>
                    </>
                  ) : null}
                </span>
              </div>
              <div className="flex items-center gap-3">
                {s.learning && s.learning.modulesTotal > 0 ? (
                  <span className="hidden flex-col items-end text-caption text-muted sm:flex">
                    <span className="text-foreground">
                      {t("learningProgress", { done: s.learning.modulesCompleted, total: s.learning.modulesTotal })}
                    </span>
                    <span>
                      {s.learning.lastActivityOn
                        ? t("lastActivity", {
                            date: format.dateTime(new Date(`${s.learning.lastActivityOn}T12:00:00Z`), {
                              dateStyle: "medium",
                              timeZone: "UTC",
                            }),
                          })
                        : t("noActivity")}
                    </span>
                  </span>
                ) : (
                  <span className="hidden text-caption text-muted md:inline">
                    {t("since", { date: format.dateTime(new Date(s.joinedAt), { dateStyle: "medium" }) })}
                  </span>
                )}
                <AccessBadge state={s.accessState} />
                {!readOnly ? <ManageStudentDialog student={s} moveTargets={classId ? moveTargets : []} /> : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {visible.length === 0 ? <p className="text-small text-muted">{t("noMatches")}</p> : null}
    </div>
  );
}

function BatchCodesButton({
  classId,
  studentIds,
  students,
  onIssued,
}: {
  classId: string;
  studentIds: string[];
  students: StudentRow[];
  onIssued: (codes: IssuedCode[]) => void;
}) {
  const t = useTranslations("teach.students");
  const tc = useTranslations("common");
  const te = useTranslations("authErrors");
  const locale = useLocale() as AppLocale;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <ConfirmDialog
        tone="accent"
        trigger={
          <Button type="button" variant="primary" size="sm" disabled={studentIds.length === 0} loading={pending}>
            <KeyRound aria-hidden />
            {t("batchCodes", { count: studentIds.length })}
          </Button>
        }
        icon={<KeyRound />}
        title={t("batchConfirmTitle", { count: studentIds.length })}
        description={t("batchConfirmText")}
        confirmLabel={t("batchConfirm")}
        cancelLabel={tc("cancel")}
        onConfirm={() =>
          start(async () => {
            const result = await batchAccessCodesAction(locale, classId, studentIds);
            if (result.status === "error") {
              setError(result.formError);
              return;
            }
            setError(null);
            onIssued(
              result.codes.map((c) => {
                const s = students.find((x) => x.studentId === c.studentId);
                return {
                  displayName: s?.name ?? "",
                  username: s?.username ?? "",
                  code: c.code,
                  expiresAt: c.expiresAt,
                };
              }),
            );
          })
        }
      />
      {error ? (
        <p role="alert" className="text-small text-danger">
          {te(error as never)}
        </p>
      ) : null}
    </div>
  );
}

/** Verwaltung einer Person: Einmalcode, Eltern-Code, Sperren, Verschieben, Entfernen. */
function ManageStudentDialog({
  student,
  moveTargets,
}: {
  student: StudentRow;
  moveTargets: { id: string; name: string }[];
}) {
  const t = useTranslations("teach.students");
  const tc = useTranslations("common");
  const te = useTranslations("authErrors");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState(moveTargets[0]?.id ?? "");
  const disabled = student.accessState === "disabled";

  const run = (
    action: (fd: FormData) => Promise<{ status: string; formError?: string }>,
    fields: Record<string, string>,
    close = false,
  ) =>
    start(async () => {
      const fd = new FormData();
      fd.set("locale", locale);
      for (const [k, v] of Object.entries(fields)) fd.set(k, v);
      const result = await action(fd);
      if (result.status === "error") setError(result.formError ?? "generic");
      else {
        setError(null);
        if (close) setOpen(false);
      }
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="secondary" size="sm" aria-label={t("manageFor", { name: student.name })}>
          <Settings2 aria-hidden />
          <span className="hidden sm:inline">{t("manage")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        title={student.name}
        description={`@${student.username} · ${student.className}`}
        closeLabel={tc("close")}
        className="max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-2">
            <span className="text-small text-body">{t("accessLabel")}</span>
            <AccessBadge state={student.accessState} />
          </div>
          {error ? (
            <p role="alert" className="rounded-md bg-danger-surface p-3 text-small text-danger">
              {te(error as never)}
            </p>
          ) : null}

          {!disabled ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-small font-semibold text-foreground">{t("codesTitle")}</h3>
              <p className="text-caption text-muted">{t("codesText")}</p>
              <StudentCodeButtons studentId={student.studentId} name={student.name} />
            </section>
          ) : null}

          <section className="flex flex-col gap-2">
            <h3 className="text-small font-semibold text-foreground">{t(disabled ? "enableTitle" : "disableTitle")}</h3>
            <p className="text-caption text-muted">{t(disabled ? "enableText" : "disableText")}</p>
            {disabled ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={pending}
                onClick={() => run(setStudentAccessAction, { studentId: student.studentId, enabled: "true" })}
              >
                <LockOpen aria-hidden />
                {t("enable")}
              </Button>
            ) : (
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="destructive" size="sm" loading={pending}>
                    <Lock aria-hidden />
                    {t("disable")}
                  </Button>
                }
                icon={<Lock />}
                title={t("disableConfirmTitle", { name: student.name })}
                description={t("disableConfirmText")}
                confirmLabel={t("disable")}
                cancelLabel={tc("cancel")}
                onConfirm={() => run(setStudentAccessAction, { studentId: student.studentId, enabled: "false" })}
              />
            )}
          </section>

          {moveTargets.length > 0 ? (
            <section className="flex flex-col gap-2">
              <h3 className="text-small font-semibold text-foreground">{t("moveTitle")}</h3>
              <label htmlFor={`move-${student.membershipId}`} className="sr-only">
                {t("moveTarget")}
              </label>
              <select
                id={`move-${student.membershipId}`}
                className={selectClass}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                {moveTargets.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={pending}
                disabled={!target}
                onClick={() =>
                  run(moveStudentAction, { membershipId: student.membershipId, targetClassId: target }, true)
                }
              >
                <ArrowRightLeft aria-hidden />
                {t("move")}
              </Button>
            </section>
          ) : null}

          <section className="flex flex-col gap-2">
            <h3 className="text-small font-semibold text-foreground">{t("removeTitle")}</h3>
            <p className="text-caption text-muted">{t("removeText")}</p>
            <ConfirmDialog
              trigger={
                <Button type="button" variant="destructive" size="sm" loading={pending}>
                  <UserMinus aria-hidden />
                  {t("remove")}
                </Button>
              }
              icon={<UserMinus />}
              title={t("removeConfirmTitle", { name: student.name })}
              description={t("removeConfirmText")}
              confirmLabel={t("remove")}
              cancelLabel={tc("cancel")}
              onConfirm={() => run(removeStudentAction, { membershipId: student.membershipId }, true)}
            />
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
