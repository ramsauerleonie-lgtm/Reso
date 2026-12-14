"use client";

import { useState, useTransition } from "react";
import { CalendarCheck, CalendarX, Send, Trash2, Undo2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/select-field";
import { useToast } from "@/components/ui/toast";
import {
  cancelRegistrationAction,
  deleteEventAction,
  registerEventAction,
  setEventStatusAction,
  setReminderAction,
  type EventResult,
} from "../actions";
import { REMINDERS, type EventStatus, type Reminder } from "../schemas";

function useEventAction() {
  const tErr = useTranslations("events.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  function run(action: () => Promise<EventResult<unknown>>, success?: string, onDone?: () => void) {
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        if (success) toast({ title: success, tone: "success" });
        onDone?.();
      } else toast({ title: tErr(r.error), tone: "error" });
    });
  }
  return { run, pending };
}

function ReminderSelect({ value, onChange }: { value: Reminder | null; onChange: (v: Reminder | null) => void }) {
  const t = useTranslations("events.registration");
  return (
    <SelectField
      label={t("reminder")}
      hint={t("reminderHint")}
      value={value ? String(value) : "none"}
      onChange={(v) => onChange(v === "none" ? null : (Number(v) as Reminder))}
      options={[
        { value: "none", label: t("reminderNone") },
        ...REMINDERS.map((r) => ({ value: String(r), label: t(`reminder${r}`) })),
      ]}
    />
  );
}

/** Anmelden/Abmelden und Erinnerung für die eigene Person. Keine Teilnehmendenliste. */
export function RegistrationPanel({
  eventId,
  isRegistered,
  canRegister,
  remindMinutes,
}: {
  eventId: string;
  isRegistered: boolean;
  canRegister: boolean;
  remindMinutes: Reminder | null;
}) {
  const t = useTranslations("events.registration");
  const { run, pending } = useEventAction();
  const [remind, setRemind] = useState<Reminder | null>(remindMinutes ?? 1440);
  if (isRegistered) {
    return (
      <div className="flex flex-col gap-4">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <CalendarCheck aria-hidden className="size-5 text-success" />
          {t("registered")}
        </p>
        <ReminderSelect
          value={remindMinutes}
          onChange={(v) => run(() => setReminderAction(eventId, v), t("reminderSaved"))}
        />
        <ConfirmDialog
          trigger={
            <Button variant="destructive" className="self-start" loading={pending}>
              <CalendarX aria-hidden />
              {t("cancel")}
            </Button>
          }
          title={t("cancelTitle")}
          description={t("cancelText")}
          confirmLabel={t("cancel")}
          cancelLabel={t("keep")}
          onConfirm={() => run(() => cancelRegistrationAction(eventId), t("cancelled"))}
        />
      </div>
    );
  }
  if (!canRegister) return <p className="text-small text-body">{t("notOpen")}</p>;
  return (
    <div className="flex flex-col gap-4">
      <ReminderSelect value={remind} onChange={setRemind} />
      <Button
        variant="primary"
        className="self-start"
        loading={pending}
        onClick={() => run(() => registerEventAction(eventId, remind), t("done"))}
      >
        <CalendarCheck aria-hidden />
        {t("register")}
      </Button>
    </div>
  );
}

/** Veröffentlichen, absagen, zurück in Entwurf, löschen (nur für Verwaltende). */
export function ManageEventPanel({
  eventId,
  status,
  registeredCount,
}: {
  eventId: string;
  status: EventStatus;
  registeredCount: number;
}) {
  const t = useTranslations("events.manage");
  const router = useRouter();
  const { run, pending } = useEventAction();
  const canDelete = registeredCount === 0 || status === "cancelled";
  return (
    <div className="flex flex-wrap gap-3">
      {status === "draft" ? (
        <Button
          variant="primary"
          loading={pending}
          onClick={() => run(() => setEventStatusAction(eventId, "published"), t("published"))}
        >
          <Send aria-hidden />
          {t("publish")}
        </Button>
      ) : null}
      {status === "published" ? (
        <ConfirmDialog
          trigger={
            <Button variant="destructive" loading={pending}>
              <XCircle aria-hidden />
              {t("cancel")}
            </Button>
          }
          title={t("cancelTitle")}
          description={t("cancelText")}
          confirmLabel={t("cancel")}
          cancelLabel={t("back")}
          onConfirm={() => run(() => setEventStatusAction(eventId, "cancelled"), t("cancelled"))}
        />
      ) : null}
      {status !== "draft" && registeredCount === 0 ? (
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => run(() => setEventStatusAction(eventId, "draft"), t("unpublished"))}
        >
          <Undo2 aria-hidden />
          {t("toDraft")}
        </Button>
      ) : null}
      {canDelete ? (
        <ConfirmDialog
          trigger={
            <Button variant="destructive" loading={pending}>
              <Trash2 aria-hidden />
              {t("delete")}
            </Button>
          }
          title={t("deleteTitle")}
          description={t("deleteText")}
          confirmLabel={t("delete")}
          cancelLabel={t("back")}
          onConfirm={() =>
            run(
              () => deleteEventAction(eventId),
              t("deleted"),
              () => router.push("/events"),
            )
          }
        />
      ) : null}
    </div>
  );
}
