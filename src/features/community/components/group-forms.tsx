"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import {
  createGroupAction,
  setGroupMembersAction,
  setSchoolCommunicationAction,
  updateGroupAction,
  type CommunityError,
} from "../actions";
import { LIMITS } from "../schemas";

type Candidate = { userId: string; name: string | null; kind: "student" | "adult"; context: string | null };

function MemberPicker({
  candidates,
  selected,
  onChange,
}: {
  candidates: Candidate[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const t = useTranslations("community.groupForm");
  const groups = [
    { key: "students", items: candidates.filter((c) => c.kind === "student") },
    { key: "teachers", items: candidates.filter((c) => c.kind === "adult") },
  ] as const;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-small font-semibold text-foreground">{t("members")}</legend>
      <p className="text-caption text-muted">{t("membersHint")}</p>
      {groups.map((g) =>
        g.items.length ? (
          <div key={g.key} className="flex flex-col gap-2">
            <p className="text-small font-medium text-foreground">{t(g.key)}</p>
            <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-md border border-border p-3">
              {g.items.map((c) => (
                <li key={c.userId}>
                  <Checkbox
                    label={
                      <>
                        {c.name ?? t("unknown")}
                        {c.context ? <span className="text-muted"> · {c.context}</span> : null}
                      </>
                    }
                    checked={selected.includes(c.userId)}
                    onCheckedChange={(v) =>
                      onChange(v ? [...selected, c.userId] : selected.filter((id) => id !== c.userId))
                    }
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </fieldset>
  );
}

/** Eigene Gruppe anlegen (nur Lehrkräfte; Mitglieder: eigene Schüler:innen und Lehrkräfte der Schule). */
export function GroupCreateForm({
  schools,
  candidatesBySchool,
}: {
  schools: { id: string; name: string }[];
  candidatesBySchool: Record<string, Candidate[]>;
}) {
  const t = useTranslations("community.groupForm");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const router = useRouter();
  const [schoolId, setSchoolId] = useState(schools[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [allowAnonymous, setAllowAnonymous] = useState(true);
  const [members, setMembers] = useState<string[]>([]);
  const [error, setError] = useState<CommunityError | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const r = await createGroupAction({ schoolId, title, description, allowAnonymous, members });
          if (r.ok && r.data) router.push(`/community/${r.data.id}`);
          else if (!r.ok) setError(r.error);
        });
      }}
    >
      {schools.length > 1 ? (
        <label className="flex flex-col gap-1.5 text-small font-medium text-foreground">
          {t("school")}
          <select
            value={schoolId}
            onChange={(e) => {
              setSchoolId(e.target.value);
              setMembers([]);
            }}
            className="h-11 rounded-md border border-border-input bg-surface px-3 text-base"
          >
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <TextField
        label={t("title")}
        minLength={2}
        maxLength={LIMITS.groupTitle}
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextAreaField
        label={t("description")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.groupDescription}
        counter
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Switch
        label={t("allowAnonymous")}
        description={t("allowAnonymousHint")}
        checked={allowAnonymous}
        onCheckedChange={setAllowAnonymous}
      />
      <MemberPicker candidates={candidatesBySchool[schoolId] ?? []} selected={members} onChange={setMembers} />
      {error ? (
        <p role="alert" className="text-small text-danger">
          {tErr(error)}
        </p>
      ) : null}
      <Button type="submit" variant="primary" className="self-start" loading={pending} loadingLabel={tc("loading")}>
        {t("create")}
      </Button>
    </form>
  );
}

export function GroupSettingsForm({
  group,
  candidates,
  members,
}: {
  group: {
    id: string;
    kind: string;
    title: string | null;
    description: string | null;
    allowAnonymous: boolean;
    postingEnabled: boolean;
    moderationMode: "post" | "pre";
  };
  candidates: Candidate[] | null;
  members: string[];
}) {
  const t = useTranslations("community.groupForm");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const router = useRouter();
  const editableTitle = group.kind === "custom" || group.kind === "program";
  const [title, setTitle] = useState(group.title ?? "");
  const [description, setDescription] = useState(group.description ?? "");
  const [allowAnonymous, setAllowAnonymous] = useState(group.allowAnonymous);
  const [postingEnabled, setPostingEnabled] = useState(group.postingEnabled);
  const [preModerated, setPreModerated] = useState(group.moderationMode === "pre");
  const [selected, setSelected] = useState(members);
  const [pending, startTransition] = useTransition();
  const save = (archived = false) =>
    startTransition(async () => {
      const r = await updateGroupAction({
        groupId: group.id,
        title: editableTitle ? title : null,
        description,
        allowAnonymous,
        postingEnabled,
        moderationMode: group.kind === "students_global" || preModerated ? "pre" : "post",
        archived,
      });
      if (r.ok && candidates) {
        const m = await setGroupMembersAction(group.id, selected);
        if (!m.ok) return toast({ tone: "error", title: tErr(m.error) });
      }
      if (!r.ok) return toast({ tone: "error", title: tErr(r.error) });
      toast({ tone: "success", title: archived ? t("archived") : t("saved") });
      router.push(archived ? "/community" : `/community/${group.id}`);
    });
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {editableTitle ? (
        <TextField
          label={t("title")}
          minLength={2}
          maxLength={LIMITS.groupTitle}
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      ) : null}
      <TextAreaField
        label={t("description")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.groupDescription}
        counter
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Switch
        label={t("allowAnonymous")}
        description={t("allowAnonymousHint")}
        checked={allowAnonymous}
        onCheckedChange={setAllowAnonymous}
      />
      <Switch
        label={t("postingEnabled")}
        description={t("postingEnabledHint")}
        checked={postingEnabled}
        onCheckedChange={setPostingEnabled}
      />
      {group.kind !== "students_global" ? (
        <Switch
          label={t("preModerated")}
          description={t("preModeratedHint")}
          checked={preModerated}
          onCheckedChange={setPreModerated}
        />
      ) : (
        <p className="text-small text-body">{t("globalAlwaysPre")}</p>
      )}
      {candidates ? <MemberPicker candidates={candidates} selected={selected} onChange={setSelected} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" loading={pending} loadingLabel={tc("loading")}>
          {tc("save")}
        </Button>
        {editableTitle ? (
          <Button type="button" variant="destructive" disabled={pending} onClick={() => save(true)}>
            {t("archive")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

/** Schulschalter: Community, Nachrichten, 1:1 unter Schüler:innen. */
export function SchoolCommunicationForm({
  schoolId,
  community,
  messaging,
  studentDirect,
}: {
  schoolId: string;
  community: boolean;
  messaging: boolean;
  studentDirect: boolean;
}) {
  const t = useTranslations("community.schoolSettings");
  const tErr = useTranslations("community.errors");
  const tc = useTranslations("common");
  const { toast } = useToast();
  const [values, setValues] = useState({ community, messaging, studentDirect });
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const r = await setSchoolCommunicationAction({ schoolId, ...values });
          toast(r.ok ? { tone: "success", title: t("saved") } : { tone: "error", title: tErr(r.error) });
        });
      }}
    >
      <Switch
        label={t("community")}
        description={t("communityHint")}
        checked={values.community}
        onCheckedChange={(v) => setValues((s) => ({ ...s, community: v }))}
      />
      <Switch
        label={t("messaging")}
        description={t("messagingHint")}
        checked={values.messaging}
        onCheckedChange={(v) => setValues((s) => ({ ...s, messaging: v }))}
      />
      <Switch
        label={t("studentDirect")}
        description={t("studentDirectHint")}
        checked={values.studentDirect}
        disabled={!values.messaging}
        onCheckedChange={(v) => setValues((s) => ({ ...s, studentDirect: v }))}
      />
      <Button type="submit" variant="primary" className="self-start" loading={pending} loadingLabel={tc("loading")}>
        {tc("save")}
      </Button>
    </form>
  );
}
