"use client";

import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";
import { AUDIENCE_FOR_SCOPE, type AudienceRole, type Scope } from "../schemas";

export type ScopeValue = { scope: Scope; schoolId: string | null; classId: string | null; audience: AudienceRole[] };
export type ScopeOptions = {
  global: boolean;
  schools: { id: string; name: string }[];
  classes: { id: string; name: string; school: string }[];
};

/** Erste erlaubte Auswahl für neue Einträge (Klasse vor Schule vor global). */
export function initialScope(options: ScopeOptions, fallbackAudience: AudienceRole[]): ScopeValue {
  const scope: Scope = options.classes.length ? "class" : options.schools.length ? "school" : "global";
  return {
    scope,
    schoolId: options.schools[0]?.id ?? null,
    classId: options.classes[0]?.id ?? null,
    audience: fallbackAudience.filter((a) => AUDIENCE_FOR_SCOPE[scope].includes(a)),
  };
}

/**
 * Bereich (alle/Schule/Klasse) und Zielgruppe. Erlaubte Rollen je Bereich wie in der Datenbank;
 * `studentLocked` sperrt Schüler:innen (namentliche Umfragen nur für Erwachsene).
 */
export function ScopePicker({
  value,
  onChange,
  options,
  locked,
  studentLocked,
}: {
  value: ScopeValue;
  onChange: (v: ScopeValue) => void;
  options: ScopeOptions;
  /** Bereich nach dem Anlegen nicht mehr änderbar. */
  locked?: boolean;
  studentLocked?: boolean;
}) {
  const t = useTranslations("events.scope");
  const scopes: Scope[] = [
    ...(options.classes.length ? (["class"] as const) : []),
    ...(options.schools.length ? (["school"] as const) : []),
    ...(options.global ? (["global"] as const) : []),
  ];
  const allowed = AUDIENCE_FOR_SCOPE[value.scope];
  function setScope(scope: Scope) {
    onChange({ ...value, scope, audience: value.audience.filter((a) => AUDIENCE_FOR_SCOPE[scope].includes(a)) });
  }
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-2 text-h3">{t("title")}</legend>
      {locked ? (
        <p className="text-small text-body">{t("locked")}</p>
      ) : (
        <>
          <SelectField
            label={t("scope")}
            value={value.scope}
            onChange={(v) => setScope(v as Scope)}
            options={scopes.map((s) => ({ value: s, label: t(`scopes.${s}`) }))}
          />
          {value.scope === "school" ? (
            <SelectField
              label={t("school")}
              value={value.schoolId ?? ""}
              onChange={(v) => onChange({ ...value, schoolId: v })}
              options={options.schools.map((s) => ({ value: s.id, label: s.name }))}
            />
          ) : null}
          {value.scope === "class" ? (
            <SelectField
              label={t("class")}
              value={value.classId ?? ""}
              onChange={(v) => onChange({ ...value, classId: v })}
              options={options.classes.map((c) => ({ value: c.id, label: `${c.name} · ${c.school}` }))}
            />
          ) : null}
        </>
      )}
      <div className="flex flex-col gap-3" role="group" aria-label={t("audience")}>
        <p className="text-small font-medium text-foreground">{t("audience")}</p>
        {allowed.map((role) => {
          const disabled = role === "student" && studentLocked;
          return (
            <Checkbox
              key={role}
              label={t(`roles.${role}`)}
              description={disabled ? t("studentsAnonymousOnly") : undefined}
              disabled={disabled}
              checked={value.audience.includes(role) && !disabled}
              onCheckedChange={(c) =>
                onChange({
                  ...value,
                  audience: c ? [...value.audience, role] : value.audience.filter((a) => a !== role),
                })
              }
            />
          );
        })}
      </div>
    </fieldset>
  );
}
