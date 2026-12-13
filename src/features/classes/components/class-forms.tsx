"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Archive, ArchiveRestore, Check, KeyRound, Plus, Trash2, UserRoundX } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { formatCode } from "@/components/ui/code-input";
import { initialActionState, type ActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { cn } from "@/lib/utils";
import {
  createClassAction,
  createJoinCodeAction,
  createStudentCodeAction,
  decideJoinRequestAction,
  deleteClassAction,
  revokeCodeAction,
  setClassArchivedAction,
  transferClassAction,
  updateClassAction,
} from "../actions";

export function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

export const selectClass =
  "h-12 w-full rounded-md border border-border-input bg-surface px-3 text-base text-foreground focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none";

function ClassFields({
  values,
  fieldError,
}: {
  values?: Record<string, string>;
  fieldError: (key: string) => string | undefined;
}) {
  const t = useTranslations();
  return (
    <>
      <TextField
        name="name"
        label={t("teach.classes.nameLabel")}
        placeholder={t("teach.classes.namePlaceholder")}
        defaultValue={values?.name}
        error={fieldError("name")}
        maxLength={60}
        required
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          name="gradeLabel"
          label={t("teach.classes.gradeLabel")}
          optionalLabel={t("common.optional")}
          defaultValue={values?.gradeLabel}
          error={fieldError("gradeLabel")}
          maxLength={20}
        />
        <TextField
          name="schoolYear"
          label={t("teach.classes.yearLabel")}
          placeholder={t("teach.classes.yearPlaceholder")}
          optionalLabel={t("common.optional")}
          defaultValue={values?.schoolYear}
          error={fieldError("schoolYear")}
          maxLength={7}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          type="date"
          name="startsOn"
          label={t("teach.classes.startsOn")}
          optionalLabel={t("common.optional")}
          defaultValue={values?.startsOn}
          error={fieldError("startsOn")}
        />
        <TextField
          type="date"
          name="endsOn"
          label={t("teach.classes.endsOn")}
          optionalLabel={t("common.optional")}
          defaultValue={values?.endsOn}
          error={fieldError("endsOn")}
        />
      </div>
    </>
  );
}

export function CreateClassForm({ schools }: { schools: { id: string; name: string }[] }) {
  const [round, setRound] = useState(0);
  return <CreateClassFormInner key={round} schools={schools} onAnother={() => setRound((r) => r + 1)} />;
}

function CreateClassFormInner({
  schools,
  onAnother,
}: {
  schools: { id: string; name: string }[];
  onAnother: () => void;
}) {
  const [state, action, pending] = useActionState(createClassAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  if (state.status === "success" && state.data?.classId) {
    return <ClassCreated data={state.data} onAnother={onAnother} />;
  }
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("teach.classes.createTitle")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {schools.length === 1 ? (
          <input type="hidden" name="schoolId" value={schools[0]!.id} />
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="schoolId" className="text-small font-medium text-foreground">
              {t("teach.classes.schoolLabel")}
            </label>
            <select id="schoolId" name="schoolId" className={selectClass} defaultValue={state.values?.schoolId}>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <ClassFields values={state.values} fieldError={fieldError} />
        <Button type="submit" variant="primary" size="lg" block loading={pending}>
          <Plus aria-hidden />
          {t("teach.classes.create")}
        </Button>
      </form>
    </Card>
  );
}

/** Bestätigungsseite nach dem Anlegen: Klassencode (einmalig), QR-Code, nächste Schritte. */
function ClassCreated({ data, onAnother }: { data: Record<string, string>; onAnother: () => void }) {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <Card className="flex flex-col gap-4" role="status">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-surface text-success">
          <Check aria-hidden className="size-5" />
        </span>
        <div>
          <h2 className="text-h3">{t("teach.classes.createdTitle", { name: data.className! })}</h2>
          <p className="mt-1 text-small text-body">{t("teach.classes.createdText")}</p>
        </div>
      </div>
      {data.code ? (
        <>
          <OneTimeCode
            code={data.code}
            groups={[4, 4]}
            text={t("teach.class.codeValidUntil", {
              date: format.dateTime(new Date(data.expiresAt!), { dateStyle: "medium", timeStyle: "short" }),
            })}
          />
          {data.qr ? (
            <figure className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- lokal erzeugte SVG-Daten-URL */}
              <img src={data.qr} alt={t("teach.classes.qrAlt", { name: data.className! })} className="size-44" />
              <figcaption className="text-caption text-muted">{t("teach.classes.qrCaption")}</figcaption>
            </figure>
          ) : null}
        </>
      ) : null}
      <div className="flex flex-col gap-2">
        <Button asChild variant="accent" size="md" block>
          <Link href={`/teach/classes/${data.classId}?tab=students`}>{t("teach.classes.addStudents")}</Link>
        </Button>
        <Button asChild variant="secondary" size="md" block>
          <Link href={`/teach/classes/${data.classId}`}>{t("teach.classes.toClass")}</Link>
        </Button>
        <Button type="button" variant="ghost" size="md" block onClick={onAnother}>
          {t("teach.classes.createAnother")}
        </Button>
      </div>
    </Card>
  );
}

/** Zeigt einen frisch erzeugten Code genau einmal an (mit Kopierfunktion). */
export function OneTimeCode({ code, groups, text }: { code: string; groups: number[]; text: string }) {
  const t = useTranslations("teach.class");
  const tc = useTranslations("common");
  const formatted = formatCode(code, groups);
  return (
    <div className="flex flex-col gap-2 rounded-md border-[1.5px] border-primary bg-warning-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="tabular text-h2 font-semibold tracking-widest text-foreground">{formatted}</p>
        <CopyButton value={formatted} label={tc("copy")} copiedLabel={tc("copied")} />
      </div>
      <p className="text-small text-body">{text}</p>
      <p className="text-small font-medium text-foreground">{t("codeShownOnce")}</p>
    </div>
  );
}

export function JoinCodePanel({
  classId,
  archived,
  active,
}: {
  classId: string;
  archived?: boolean;
  active: { id: string; expiresAt: string; useCount: number; maxUses: number } | null;
}) {
  const [state, action, pending] = useActionState(createJoinCodeAction, initialActionState);
  const { t, formError } = useFormMessages(state);
  const format = useFormatter();
  const [revoking, startRevoke] = useTransition();
  const locale = useLocale();
  const fresh = state.status === "success" ? state.data : undefined;
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <KeyRound aria-hidden className="mt-1 size-5 shrink-0 text-foreground" />
        <div>
          <h2 className="text-h3">{t("teach.class.codeTitle")}</h2>
          <p className="mt-1 text-small text-body">{t("teach.class.codeText")}</p>
        </div>
      </div>
      {archived ? <p className="text-small text-muted">{t("teach.class.archivedNoCode")}</p> : null}
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      {fresh?.code ? (
        <>
          <OneTimeCode
            code={fresh.code}
            groups={[4, 4]}
            text={t("teach.class.codeValidUntil", { date: date(fresh.expiresAt!) })}
          />
          {fresh.qr ? (
            <figure className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- lokal erzeugte SVG-Daten-URL */}
              <img src={fresh.qr} alt={t("teach.class.qrAlt")} className="size-44" />
              <figcaption className="text-caption text-muted">{t("teach.classes.qrCaption")}</figcaption>
            </figure>
          ) : null}
        </>
      ) : active ? (
        <p className="text-small text-body">
          {t("teach.class.activeCode", { date: date(active.expiresAt), used: active.useCount, max: active.maxUses })}
        </p>
      ) : (
        <p className="text-small text-muted">{t("teach.class.noActiveCode")}</p>
      )}
      {!archived ? (
        <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <LocaleField />
          <input type="hidden" name="classId" value={classId} />
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor={`validity-${classId}`} className="text-small font-medium text-foreground">
              {t("teach.class.validityLabel")}
            </label>
            <select id={`validity-${classId}`} name="validHours" defaultValue="168" className={selectClass}>
              {(["24", "168", "720"] as const).map((h) => (
                <option key={h} value={h}>
                  {t(`teach.class.validity.${h}`)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="primary" size="lg" loading={pending}>
            {t("teach.class.newCode")}
          </Button>
        </form>
      ) : null}
      {active && !fresh?.code ? (
        <Button
          type="button"
          variant="secondary"
          size="md"
          loading={revoking}
          onClick={() =>
            startRevoke(async () => {
              const fd = new FormData();
              fd.set("locale", locale);
              fd.set("codeId", active.id);
              await revokeCodeAction(fd);
            })
          }
        >
          {t("teach.class.revoke")}
        </Button>
      ) : null}
    </Card>
  );
}

export function JoinRequestActions({ membershipId, name }: { membershipId: string; name: string }) {
  const t = useTranslations("teach.class");
  const tc = useTranslations("common");
  const te = useTranslations("authErrors");
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const decide = (decision: "approve" | "reject") =>
    start(async () => {
      const fd = new FormData();
      fd.set("locale", locale);
      fd.set("membershipId", membershipId);
      fd.set("decision", decision);
      const result = await decideJoinRequestAction(fd);
      setError(result.status === "error" ? (result.formError ?? "generic") : null);
    });
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <ConfirmDialog
          trigger={
            <Button type="button" variant="secondary" size="sm" disabled={pending}>
              {t("reject")}
            </Button>
          }
          icon={<UserRoundX />}
          title={t("rejectConfirmTitle")}
          description={t("rejectConfirmText", { name })}
          confirmLabel={t("reject")}
          cancelLabel={tc("cancel")}
          onConfirm={() => decide("reject")}
        />
        <Button type="button" variant="primary" size="sm" loading={pending} onClick={() => decide("approve")}>
          <Check aria-hidden />
          {t("approve")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {te(error as never)}
        </p>
      ) : null}
    </div>
  );
}

export function StudentCodeButtons({ studentId, name }: { studentId: string; name: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createStudentCodeAction, initialActionState);
  const { t, formError } = useFormMessages(state);
  const format = useFormatter();
  const [kind, setKind] = useState<string>("");
  const data = state.status === "success" ? state.data : undefined;
  return (
    <div className="flex flex-col gap-3">
      <form action={action} className="flex flex-wrap gap-2">
        <LocaleField />
        <input type="hidden" name="studentId" value={studentId} />
        {(["student_access", "parent_link"] as const).map((k) => (
          <Button
            key={k}
            type="submit"
            name="kind"
            value={k}
            variant="secondary"
            size="sm"
            loading={pending && kind === k}
            disabled={pending}
            onClick={() => setKind(k)}
            aria-label={`${t(k === "student_access" ? "teach.class.studentCode" : "teach.class.parentCode")} – ${name}`}
          >
            {t(k === "student_access" ? "teach.class.studentCode" : "teach.class.parentCode")}
          </Button>
        ))}
      </form>
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      {data?.code ? (
        <div className={cn(pending && "opacity-60")}>
          <OneTimeCode
            code={data.code}
            groups={[5, 5]}
            text={t(data.kind === "student_access" ? "teach.class.studentCodeText" : "teach.class.parentCodeText", {
              name,
              date: format.dateTime(new Date(data.expiresAt!), { dateStyle: "medium", timeStyle: "short" }),
            })}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Stammdaten der Klasse bearbeiten. */
export function ClassSettingsForm({
  classId,
  values,
  disabled,
}: {
  classId: string;
  values: Record<string, string>;
  disabled?: boolean;
}) {
  const [state, action, pending] = useActionState(updateClassAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("teach.settings.detailsTitle")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        <input type="hidden" name="classId" value={classId} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("teach.settings.saved")}</FormAlert> : null}
        <fieldset disabled={disabled} className="flex flex-col gap-4">
          <ClassFields values={state.values ?? values} fieldError={fieldError} />
        </fieldset>
        <Button type="submit" variant="primary" size="md" loading={pending} disabled={disabled}>
          {t("common.save")}
        </Button>
      </form>
    </Card>
  );
}

/** Archivieren / Wiederherstellen mit Bestätigung. */
export function ArchiveClassButton({ classId, archived, name }: { classId: string; archived: boolean; name: string }) {
  const t = useTranslations("teach.settings");
  const tc = useTranslations("common");
  const te = useTranslations("authErrors");
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const submit = () =>
    start(async () => {
      const fd = new FormData();
      fd.set("locale", locale);
      fd.set("classId", classId);
      fd.set("archived", String(!archived));
      const result = await setClassArchivedAction(fd);
      setError(result.status === "error" ? (result.formError ?? "generic") : null);
    });
  return (
    <div className="flex flex-col gap-2">
      {archived ? (
        <Button type="button" variant="secondary" size="md" loading={pending} onClick={submit}>
          <ArchiveRestore aria-hidden />
          {t("restore")}
        </Button>
      ) : (
        <ConfirmDialog
          tone="accent"
          trigger={
            <Button type="button" variant="secondary" size="md" loading={pending}>
              <Archive aria-hidden />
              {t("archive")}
            </Button>
          }
          icon={<Archive />}
          title={t("archiveConfirmTitle", { name })}
          description={t("archiveConfirmText")}
          confirmLabel={t("archive")}
          cancelLabel={tc("cancel")}
          onConfirm={submit}
        />
      )}
      {error ? (
        <p role="alert" className="text-small text-danger">
          {te(error as never)}
        </p>
      ) : null}
    </div>
  );
}

export function TransferClassForm({ classId, name }: { classId: string; name: string }) {
  const [state, action, pending] = useActionState(transferClassAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <Card>
      <h2 className="text-h3">{t("teach.settings.transferTitle")}</h2>
      <p className="mt-1 mb-4 text-small text-body">{t("teach.settings.transferText")}</p>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        <input type="hidden" name="classId" value={classId} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <div className="grid grid-cols-2 gap-3">
          <TextField
            name="name"
            label={t("teach.settings.transferName")}
            defaultValue={state.values?.name ?? name}
            error={fieldError("name")}
            maxLength={60}
            required
          />
          <TextField
            name="schoolYear"
            label={t("teach.classes.yearLabel")}
            placeholder={t("teach.classes.yearPlaceholder")}
            defaultValue={state.values?.schoolYear}
            error={fieldError("schoolYear")}
            maxLength={7}
            required
          />
        </div>
        <Button type="submit" variant="primary" size="md" loading={pending}>
          {t("teach.settings.transfer")}
        </Button>
      </form>
    </Card>
  );
}

/** Endgültiges Löschen: nur archivierte Klassen, Klassenname eintippen + Dialog. */
export function DeleteClassForm({ classId, name }: { classId: string; name: string }) {
  const [state, action, pending] = useActionState(deleteClassAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const formRef = useRef<HTMLFormElement>(null);
  const [typed, setTyped] = useState("");
  return (
    <Card className="border-danger/40">
      <h2 className="text-h3">{t("teach.settings.deleteTitle")}</h2>
      <p className="mt-1 mb-4 text-small text-body">{t("teach.settings.deleteText")}</p>
      <form ref={formRef} action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        <input type="hidden" name="classId" value={classId} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <TextField
          name="confirmName"
          label={t("teach.settings.deleteConfirmLabel", { name })}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          error={fieldError("confirmName")}
          autoComplete="off"
        />
        <ConfirmDialog
          trigger={
            <Button type="button" variant="destructive" size="md" loading={pending} disabled={typed.trim() !== name}>
              <Trash2 aria-hidden />
              {t("teach.settings.delete")}
            </Button>
          }
          icon={<Trash2 />}
          title={t("teach.settings.deleteDialogTitle", { name })}
          description={t("teach.settings.deleteDialogText")}
          confirmLabel={t("teach.settings.delete")}
          cancelLabel={t("common.cancel")}
          onConfirm={() => formRef.current?.requestSubmit()}
        />
      </form>
    </Card>
  );
}
