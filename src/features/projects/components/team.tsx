"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Plus, Trash2, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import {
  addMembersAction,
  deleteMaterialAction,
  deleteTeamAction,
  removeMemberAction,
  saveMaterialAction,
  saveTeamAction,
  setMemberTeamAction,
} from "../actions";
import type { Candidate, ProjectDetail } from "../queries";
import { LIMITS, httpsUrl } from "../schemas";
import { SelectField, useProjectAction } from "./client-kit";

function AddMembersDialog({ projectId, candidates }: { projectId: string; candidates: Candidate[] }) {
  const t = useTranslations("projects.team");
  const tc = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<"member" | "lead">("member");
  const [selected, setSelected] = useState<string[]>([]);
  const { run, pending } = useProjectAction();
  const visible = candidates.filter((c) => role === "member" || c.kind === "teacher");
  const groups = [
    { key: "students", items: visible.filter((c) => c.kind === "student") },
    { key: "teachers", items: visible.filter((c) => c.kind === "teacher") },
  ] as const;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <UserPlus aria-hidden />
          {t("add")}
        </Button>
      </DialogTrigger>
      <DialogContent title={t("addTitle")} description={t("addText")} closeLabel={tc("close")} className="sm:max-w-lg">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => addMembersAction(projectId, selected, role), {
              success: t("added", { count: selected.length }),
              onDone: () => {
                setSelected([]);
                setOpen(false);
              },
            });
          }}
        >
          <SelectField
            label={t("role")}
            value={role}
            onChange={(v) => {
              setRole(v as "member" | "lead");
              setSelected([]);
            }}
            options={[
              { value: "member", label: t("roleMember") },
              { value: "lead", label: t("roleLead") },
            ]}
          />
          {visible.length === 0 ? <p className="text-small text-muted">{t("noCandidates")}</p> : null}
          <div className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto">
            {groups.map((g) =>
              g.items.length ? (
                <fieldset key={g.key} className="flex flex-col gap-2">
                  <legend className="mb-1 text-small font-semibold text-foreground">{t(g.key)}</legend>
                  {g.items.map((c) => (
                    <Checkbox
                      key={c.userId}
                      label={
                        <>
                          {c.name ?? t("unknown")}
                          {c.className ? <span className="text-muted"> · {c.className}</span> : null}
                        </>
                      }
                      checked={selected.includes(c.userId)}
                      onCheckedChange={(v) =>
                        setSelected(v ? [...selected, c.userId] : selected.filter((id) => id !== c.userId))
                      }
                    />
                  ))}
                </fieldset>
              ) : null,
            )}
          </div>
          <Button
            type="submit"
            variant="primary"
            disabled={selected.length === 0}
            loading={pending}
            loadingLabel={tc("loading")}
          >
            {t("addSelected", { count: selected.length })}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TeamManager({ project }: { project: ProjectDetail }) {
  const t = useTranslations("projects.team");
  const tc = useTranslations("common");
  const [name, setName] = useState("");
  const { run, pending } = useProjectAction();
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-2">
        {project.teams.map((g) => (
          <li
            key={g.id}
            className="flex items-center gap-1 rounded-full border border-border bg-surface py-1 pl-3 pr-1"
          >
            <span className="text-small text-foreground">{g.name}</span>
            <ConfirmDialog
              trigger={
                <Button variant="ghost" size="icon" aria-label={t("deleteTeamLabel", { name: g.name })}>
                  <Trash2 aria-hidden />
                </Button>
              }
              title={t("deleteTeamTitle", { name: g.name })}
              description={t("deleteTeamText")}
              confirmLabel={t("deleteTeam")}
              cancelLabel={tc("cancel")}
              onConfirm={() => run(() => deleteTeamAction(g.id))}
            />
          </li>
        ))}
      </ul>
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveTeamAction({ projectId: project.id, teamId: null, name }), {
            success: t("teamSaved"),
            onDone: () => setName(""),
          });
        }}
      >
        <TextField
          label={t("teamName")}
          required
          maxLength={LIMITS.teamName}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1"
        />
        <Button type="submit" variant="secondary" loading={pending} loadingLabel={tc("loading")}>
          <Plus aria-hidden />
          {t("addTeam")}
        </Button>
      </form>
    </div>
  );
}

/** Mitglieder (Anzeigename + Schule) und Projektgruppen; verwalten nur Projektlehrkräfte der eigenen Schule. */
export function TeamPanel({ project, candidates }: { project: ProjectDetail; candidates: Candidate[] | null }) {
  const t = useTranslations("projects.team");
  const tc = useTranslations("common");
  const { run } = useProjectAction();
  const isLead = project.role === "lead";
  const showSchool = project.schools.filter((s) => s.status === "active").length > 1;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="team-members" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="team-members" className="text-h2">
            {t("members", { count: project.members.length })}
          </h2>
          {isLead && candidates ? <AddMembersDialog projectId={project.id} candidates={candidates} /> : null}
        </div>
        {project.partnered ? <p className="text-small text-body">{t("partnerNote")}</p> : null}
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {project.members.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center gap-3 p-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium text-foreground">
                  {m.name ?? t("unknown")}
                  {m.isMe ? <span className="text-muted"> ({t("you")})</span> : null}
                </span>
                {showSchool ? <span className="text-caption text-muted">{m.schoolName}</span> : null}
              </span>
              {m.role === "lead" ? <Badge tone="outline">{t("leadBadge")}</Badge> : null}
              {isLead && m.manageable && project.teams.length ? (
                <SelectField
                  label={t("teamFor", { name: m.name ?? t("unknown") })}
                  value={m.teamId ?? ""}
                  onChange={(v) => run(() => setMemberTeamAction(project.id, m.userId, v || null))}
                  options={[
                    { value: "", label: t("noTeam") },
                    ...project.teams.map((g) => ({ value: g.id, label: g.name })),
                  ]}
                  className="w-44 [&_label]:sr-only"
                />
              ) : m.teamId ? (
                <Badge tone="info">{project.teams.find((g) => g.id === m.teamId)?.name}</Badge>
              ) : null}
              {isLead && m.manageable && !m.isMe ? (
                <ConfirmDialog
                  trigger={
                    <Button variant="ghost" size="icon" aria-label={t("removeLabel", { name: m.name ?? t("unknown") })}>
                      <Trash2 aria-hidden />
                    </Button>
                  }
                  title={t("removeTitle", { name: m.name ?? t("unknown") })}
                  description={t("removeText")}
                  confirmLabel={t("remove")}
                  cancelLabel={tc("cancel")}
                  onConfirm={() => run(() => removeMemberAction(project.id, m.userId), { success: t("removed") })}
                />
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="team-groups" className="flex flex-col gap-3">
        <h2 id="team-groups" className="text-h2">
          {t("teams")}
        </h2>
        <p className="text-small text-body">{t("teamsText")}</p>
        {isLead ? (
          <TeamManager project={project} />
        ) : project.teams.length ? (
          <ul className="flex flex-wrap gap-2">
            {project.teams.map((g) => (
              <li key={g.id}>
                <Badge tone={g.id === project.myTeamId ? "next" : "outline"}>{g.name}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-small text-muted">{t("noTeams")}</p>
        )}
      </section>
    </div>
  );
}

function MaterialForm({ projectId }: { projectId: string }) {
  const t = useTranslations("projects.materials");
  const tc = useTranslations("common");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const urlOk = httpsUrl.safeParse(url).success;
  const { run, pending } = useProjectAction();
  return (
    <form
      className="flex flex-col gap-4 rounded-lg bg-surface-muted p-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveMaterialAction({ projectId, materialId: null, title, url, note }), {
          success: t("saved"),
          onDone: () => {
            setTitle("");
            setUrl("");
            setNote("");
          },
        });
      }}
    >
      <TextField
        label={t("title")}
        required
        maxLength={LIMITS.materialTitle}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextField
        type="url"
        inputMode="url"
        label={t("url")}
        hint={t("urlHint")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.url}
        value={url}
        error={url && !urlOk ? t("urlInvalid") : undefined}
        onChange={(e) => setUrl(e.target.value)}
      />
      <TextAreaField
        label={t("note")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.materialNote}
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Button
        type="submit"
        variant="primary"
        className="self-start"
        disabled={!urlOk || (!url.trim() && !note.trim())}
        loading={pending}
        loadingLabel={tc("loading")}
      >
        {t("add")}
      </Button>
    </form>
  );
}

/** Materialien als Text und https-Links (Dateien folgen mit der Medienprüfung in Phase 9). */
export function MaterialsPanel({ project }: { project: ProjectDetail }) {
  const t = useTranslations("projects.materials");
  const tc = useTranslations("common");
  const { run } = useProjectAction();
  const isLead = project.role === "lead" && project.status !== "archived";
  return (
    <div className="flex flex-col gap-4">
      <p className="text-small text-body">{t("intro")}</p>
      {project.materials.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-strong p-6 text-center text-small text-muted">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {project.materials.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
              <div className="flex items-start gap-2">
                <p className="flex-1 font-medium text-foreground">{m.title}</p>
                {isLead ? (
                  <ConfirmDialog
                    trigger={
                      <Button variant="ghost" size="icon" aria-label={t("deleteLabel", { title: m.title })}>
                        <Trash2 aria-hidden />
                      </Button>
                    }
                    title={t("deleteTitle")}
                    description={t("deleteText")}
                    confirmLabel={t("delete")}
                    cancelLabel={tc("cancel")}
                    onConfirm={() => run(() => deleteMaterialAction(m.id))}
                  />
                ) : null}
              </div>
              {m.note ? <p className="whitespace-pre-line break-words text-small text-body">{m.note}</p> : null}
              {m.url ? (
                <a
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex min-h-11 items-center gap-1.5 self-start break-all text-small font-medium text-foreground underline underline-offset-4"
                >
                  {new URL(m.url).hostname}
                  <ExternalLink aria-hidden className="size-4 shrink-0" />
                  <span className="sr-only">{t("opensNewTab")}</span>
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {isLead ? <MaterialForm projectId={project.id} /> : null}
    </div>
  );
}
