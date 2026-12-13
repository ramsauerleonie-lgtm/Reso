"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { School, Trash2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { deleteProjectAction, endPartnershipAction, invitePartnerAction, setProjectStatusAction } from "../actions";
import type { ProjectSchool } from "../queries";
import { PROJECT_STATUSES, type ProjectStatus } from "../schemas";
import { SelectField, useProjectAction } from "./client-kit";

export function ProjectStatusControl({ projectId, status }: { projectId: string; status: ProjectStatus }) {
  const t = useTranslations("projects.settings");
  const tStatus = useTranslations("projects.status");
  const tc = useTranslations("common");
  const [value, setValue] = useState<ProjectStatus>(status);
  const { run, pending } = useProjectAction();
  return (
    <div className="flex flex-col gap-3">
      <SelectField
        label={t("status")}
        hint={t("statusHint")}
        value={value}
        onChange={(v) => setValue(v as ProjectStatus)}
        options={PROJECT_STATUSES.map((s) => ({ value: s, label: tStatus(s) }))}
      />
      <Button
        variant="primary"
        className="self-start"
        disabled={value === status}
        loading={pending}
        loadingLabel={tc("loading")}
        onClick={() => run(() => setProjectStatusAction(projectId, value), { success: t("statusSaved") })}
      >
        {t("saveStatus")}
      </Button>
    </div>
  );
}

/** Löschen nur mit Eingabe des Projekttitels (Ergebnisse, Aufgaben und Austausch werden entfernt). */
export function DeleteProject({ projectId, title }: { projectId: string; title: string }) {
  const t = useTranslations("projects.settings");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const { run, pending } = useProjectAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" className="self-start">
          <Trash2 aria-hidden />
          {t("delete")}
        </Button>
      </DialogTrigger>
      <DialogContent title={t("deleteTitle")} description={t("deleteText")} closeLabel={tc("close")}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => deleteProjectAction(projectId, confirm), {
              success: t("deleted"),
              onDone: () => {
                setOpen(false);
                router.push("/projects");
              },
            });
          }}
        >
          <TextField
            label={t("deleteConfirm", { title })}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
          />
          <Button
            type="submit"
            variant="destructive"
            block
            disabled={confirm.trim() !== title}
            loading={pending}
            loadingLabel={tc("loading")}
          >
            {t("deleteFinal")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Partnerschulen: Einladung durch die Trägerschule; aktiv erst nach Zustimmung beider Schulen. */
export function PartnerPanel({
  projectId,
  schools,
  options,
  canInvite,
}: {
  projectId: string;
  schools: ProjectSchool[];
  options: { id: string; name: string }[];
  canInvite: boolean;
}) {
  const t = useTranslations("projects.partners");
  const tc = useTranslations("common");
  const [schoolId, setSchoolId] = useState(options[0]?.id ?? "");
  const { run, pending } = useProjectAction();
  const partners = schools.filter((s) => !s.owner);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-small text-body">{t("intro")}</p>
      {partners.length ? (
        <ul className="flex flex-col gap-2">
          {partners.map((s) => (
            <li
              key={s.partnershipId ?? s.id}
              className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3"
            >
              <School aria-hidden className="size-5 text-muted" />
              <span className="flex-1 font-medium text-foreground">{s.name}</span>
              <Badge tone={s.status === "active" ? "success" : "next"}>{t(`state.${s.status}`)}</Badge>
              {s.partnershipId ? (
                <ConfirmDialog
                  trigger={
                    <Button variant="destructive" size="sm">
                      {s.status === "active" ? t("end") : t("withdraw")}
                    </Button>
                  }
                  title={t("endTitle", { name: s.name })}
                  description={t("endText")}
                  confirmLabel={t("endConfirm")}
                  cancelLabel={tc("cancel")}
                  onConfirm={() => run(() => endPartnershipAction(s.partnershipId!), { success: t("ended") })}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">{t("none")}</p>
      )}
      {canInvite ? (
        options.length ? (
          <div className="flex flex-col gap-3 rounded-md bg-surface-muted p-4">
            <SelectField
              label={t("inviteLabel")}
              hint={t("inviteHint")}
              value={schoolId}
              onChange={setSchoolId}
              options={options.map((o) => ({ value: o.id, label: o.name }))}
            />
            <Button
              variant="primary"
              className="self-start"
              loading={pending}
              loadingLabel={tc("loading")}
              disabled={!schoolId}
              onClick={() => run(() => invitePartnerAction(projectId, schoolId), { success: t("invited") })}
            >
              {t("invite")}
            </Button>
          </div>
        ) : (
          <p className="text-small text-muted">{t("noOptions")}</p>
        )
      ) : null}
    </div>
  );
}
