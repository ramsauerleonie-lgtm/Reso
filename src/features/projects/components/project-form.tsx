"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextAreaField, TextField } from "@/components/ui/field";
import { createProjectAction, updateProjectAction, type ProjectError } from "../actions";
import type { ProjectContexts, ProjectDetail } from "../queries";
import { LIMITS, THEMES, type Theme } from "../schemas";
import { SelectField, dateOrNull, useProjectAction } from "./client-kit";

type Values = { title: string; description: string; goals: string; theme: Theme; startsOn: string; endsOn: string };

function ProjectFields({ values, onChange }: { values: Values; onChange: (v: Values) => void }) {
  const t = useTranslations("projects.form");
  const tTheme = useTranslations("projects.themes");
  const tc = useTranslations("common");
  const set = (patch: Partial<Values>) => onChange({ ...values, ...patch });
  return (
    <>
      <TextField
        label={t("title")}
        minLength={3}
        maxLength={LIMITS.title}
        required
        value={values.title}
        onChange={(e) => set({ title: e.target.value })}
      />
      <SelectField
        label={t("theme")}
        value={values.theme}
        onChange={(v) => set({ theme: v as Theme })}
        options={THEMES.map((th) => ({ value: th, label: tTheme(th) }))}
      />
      <TextAreaField
        label={t("description")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.description}
        counter
        rows={4}
        value={values.description}
        onChange={(e) => set({ description: e.target.value })}
      />
      <TextAreaField
        label={t("goals")}
        hint={t("goalsHint")}
        optionalLabel={tc("optional")}
        maxLength={LIMITS.goals}
        counter
        rows={3}
        value={values.goals}
        onChange={(e) => set({ goals: e.target.value })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          type="date"
          label={t("startsOn")}
          optionalLabel={tc("optional")}
          value={values.startsOn}
          onChange={(e) => set({ startsOn: e.target.value })}
        />
        <TextField
          type="date"
          label={t("endsOn")}
          optionalLabel={tc("optional")}
          min={values.startsOn || undefined}
          value={values.endsOn}
          onChange={(e) => set({ endsOn: e.target.value })}
        />
      </div>
    </>
  );
}

function ErrorLine({ error }: { error: ProjectError | null }) {
  const tErr = useTranslations("projects.errors");
  return error ? (
    <p role="alert" className="text-small text-danger">
      {tErr(error)}
    </p>
  ) : null;
}

/** Neues Projekt (nur Lehrkräfte; Schule/Klasse aus den eigenen Zuordnungen). */
export function ProjectCreateForm({
  contexts,
  initialClassId,
}: {
  contexts: ProjectContexts;
  initialClassId?: string;
}) {
  const t = useTranslations("projects.form");
  const tc = useTranslations("common");
  const router = useRouter();
  const initialClass = contexts.classes.find((c) => c.id === initialClassId);
  const [schoolId, setSchoolId] = useState(initialClass?.schoolId ?? contexts.schools[0]?.id ?? "");
  const [classId, setClassId] = useState(initialClass?.id ?? "");
  const [addClass, setAddClass] = useState(true);
  const [values, setValues] = useState<Values>({
    title: "",
    description: "",
    goals: "",
    theme: "community",
    startsOn: "",
    endsOn: "",
  });
  const [error, setError] = useState<ProjectError | null>(null);
  const { run, pending } = useProjectAction();
  const classes = contexts.classes.filter((c) => c.schoolId === schoolId);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        run(
          () =>
            createProjectAction({
              schoolId,
              classId: classId || null,
              addClass,
              ...values,
              startsOn: dateOrNull(values.startsOn),
              endsOn: dateOrNull(values.endsOn),
            }),
          { onDone: (d) => d && router.push(`/projects/${d.id}`), onError: setError },
        );
      }}
    >
      {contexts.schools.length > 1 ? (
        <SelectField
          label={t("school")}
          value={schoolId}
          onChange={(v) => {
            setSchoolId(v);
            setClassId("");
          }}
          options={contexts.schools.map((s) => ({ value: s.id, label: s.name }))}
        />
      ) : null}
      <SelectField
        label={t("scope")}
        hint={t("scopeHint")}
        value={classId}
        onChange={setClassId}
        options={[
          { value: "", label: t("scopeSchool") },
          ...classes.map((c) => ({ value: c.id, label: t("scopeClass", { name: c.name }) })),
        ]}
      />
      {classId ? (
        <Checkbox label={t("addClass")} checked={addClass} onCheckedChange={(v) => setAddClass(v === true)} />
      ) : null}
      <ProjectFields values={values} onChange={setValues} />
      <ErrorLine error={error} />
      <Button
        type="submit"
        variant="primary"
        className="self-start"
        loading={pending}
        loadingLabel={tc("loading")}
        disabled={!schoolId}
      >
        {t("create")}
      </Button>
    </form>
  );
}

export function ProjectEditForm({ project }: { project: ProjectDetail }) {
  const t = useTranslations("projects.form");
  const tc = useTranslations("common");
  const [values, setValues] = useState<Values>({
    title: project.title,
    description: project.description ?? "",
    goals: project.goals ?? "",
    theme: project.theme,
    startsOn: project.startsOn ?? "",
    endsOn: project.endsOn ?? "",
  });
  const [error, setError] = useState<ProjectError | null>(null);
  const { run, pending } = useProjectAction();
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        run(
          () =>
            updateProjectAction(project.id, {
              ...values,
              startsOn: dateOrNull(values.startsOn),
              endsOn: dateOrNull(values.endsOn),
            }),
          { success: t("saved"), onError: setError },
        );
      }}
    >
      <ProjectFields values={values} onChange={setValues} />
      <ErrorLine error={error} />
      <Button type="submit" variant="primary" className="self-start" loading={pending} loadingLabel={tc("loading")}>
        {tc("save")}
      </Button>
    </form>
  );
}
