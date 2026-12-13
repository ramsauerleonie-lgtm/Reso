"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Check, KeyRound, Plus, UserRoundX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  revokeCodeAction,
} from "../actions";

function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

const selectClass =
  "h-12 w-full rounded-md border border-border-input bg-surface px-3 text-base text-foreground focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none";

export function CreateClassForm({ schools }: { schools: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createClassAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("teach.classes.createTitle")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("teach.classes.created")}</FormAlert> : null}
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
        <TextField
          name="name"
          label={t("teach.classes.nameLabel")}
          placeholder={t("teach.classes.namePlaceholder")}
          error={fieldError("name")}
          maxLength={60}
          required
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            name="gradeLabel"
            label={t("teach.classes.gradeLabel")}
            optionalLabel={t("common.optional")}
            error={fieldError("gradeLabel")}
            maxLength={20}
          />
          <TextField
            name="schoolYear"
            label={t("teach.classes.yearLabel")}
            placeholder={t("teach.classes.yearPlaceholder")}
            optionalLabel={t("common.optional")}
            error={fieldError("schoolYear")}
            maxLength={7}
          />
        </div>
        <Button type="submit" variant="accent" size="lg" block loading={pending}>
          <Plus aria-hidden />
          {t("teach.classes.create")}
        </Button>
      </form>
    </Card>
  );
}

/** Zeigt einen frisch erzeugten Code genau einmal an. */
function OneTimeCode({ code, groups, text }: { code: string; groups: number[]; text: string }) {
  const t = useTranslations("teach.class");
  return (
    <div role="status" className="flex flex-col gap-2 rounded-md border-[1.5px] border-primary bg-warning-surface p-4">
      <p className="tabular text-h2 font-semibold tracking-widest text-foreground">{formatCode(code, groups)}</p>
      <p className="text-small text-body">{text}</p>
      <p className="text-small font-medium text-foreground">{t("codeShownOnce")}</p>
    </div>
  );
}

export function JoinCodePanel({
  classId,
  active,
}: {
  classId: string;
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
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      {fresh?.code ? (
        <OneTimeCode
          code={fresh.code}
          groups={[4, 4]}
          text={t("teach.class.codeValidUntil", { date: date(fresh.expiresAt!) })}
        />
      ) : active ? (
        <p className="text-small text-body">
          {t("teach.class.activeCode", { date: date(active.expiresAt), used: active.useCount, max: active.maxUses })}
        </p>
      ) : (
        <p className="text-small text-muted">{t("teach.class.noActiveCode")}</p>
      )}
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
        <Button type="submit" variant="accent" size="lg" loading={pending}>
          {t("teach.class.newCode")}
        </Button>
      </form>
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
  const locale = useLocale();
  const [pending, start] = useTransition();
  const decide = (decision: "approve" | "reject") =>
    start(async () => {
      const fd = new FormData();
      fd.set("locale", locale);
      fd.set("membershipId", membershipId);
      fd.set("decision", decision);
      await decideJoinRequestAction(fd);
    });
  return (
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
      <Button type="button" size="sm" loading={pending} onClick={() => decide("approve")}>
        <Check aria-hidden />
        {t("approve")}
      </Button>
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
