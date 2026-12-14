"use client";

import { useState, useTransition } from "react";
import { Search, Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextAreaField, TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { useToast } from "@/components/ui/toast";
import { DB_ROLE_KEYS } from "@/lib/roles";
import {
  grantRoleAction,
  revokeRoleAction,
  saveSettingsAction,
  setAccountAccessAction,
  type AdminResult,
} from "../user-actions";

function useAdminAction() {
  const tErr = useTranslations("adminUsers.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<AdminResult>, success: string, onDone?: () => void) =>
    startTransition(async () => {
      const r = await action();
      if (r.ok) {
        toast({ title: success, tone: "success" });
        onDone?.();
      } else toast({ title: tErr(r.error), tone: "error" });
    });
  return { run, pending };
}

/** Suche nach Name/Benutzername bzw. exakter E-Mail (nur Erwachsene). */
export function UserSearch({ query, role }: { query: string; role: string }) {
  const t = useTranslations("adminUsers");
  const tr = useTranslations("app.profile.roleNames");
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(query);
  const [r, setR] = useState(role);
  return (
    <form
      role="search"
      className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (r) params.set("role", r);
        router.push(`${pathname}${params.size ? `?${params}` : ""}`);
      }}
    >
      <TextField
        label={t("searchLabel")}
        hint={t("searchHint")}
        type="search"
        value={q}
        maxLength={120}
        onChange={(e) => setQ(e.target.value)}
      />
      <SelectField
        label={t("roleFilter")}
        value={r}
        onChange={setR}
        options={[{ value: "", label: t("allRoles") }, ...DB_ROLE_KEYS.map((k) => ({ value: k, label: tr(k) }))]}
      />
      <Button type="submit" variant="accent">
        <Search aria-hidden />
        {t("search")}
      </Button>
    </form>
  );
}

export function RoleManager({
  userId,
  roles,
  schools,
  canManage,
  isSelf,
  isStudent,
}: {
  userId: string;
  roles: { id: string; role: string; school: string | null; granted_at: string; expires_at: string | null }[];
  schools: { id: string; name: string }[];
  canManage: boolean;
  isSelf: boolean;
  isStudent: boolean;
}) {
  const t = useTranslations("adminUsers.roles");
  const tr = useTranslations("app.profile.roleNames");
  const tc = useTranslations("common");
  const format = useFormatter();
  const { run, pending } = useAdminAction();
  const [role, setRole] = useState("teacher");
  const [school, setSchool] = useState(schools[0]?.id ?? "");
  const editable = canManage && !isSelf;
  const grantable = DB_ROLE_KEYS.filter(
    (k) => k !== "student" && !roles.some((x) => x.role === k && k !== "school_admin"),
  );
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-h3">{t("title")}</h2>
      {roles.length === 0 ? (
        <p className="text-small text-muted">{t("none")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {roles.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-small font-medium text-foreground">
                  {tr(r.role as (typeof DB_ROLE_KEYS)[number])}
                  {r.school ? ` · ${r.school}` : ""}
                </p>
                <p className="text-caption text-muted">
                  {t("since", { date: format.dateTime(new Date(r.granted_at), { dateStyle: "medium" }) })}
                  {r.expires_at
                    ? ` · ${t("until", { date: format.dateTime(new Date(r.expires_at), { dateStyle: "medium" }) })}`
                    : ""}
                </p>
              </div>
              {editable && r.role !== "student" ? (
                <ConfirmDialog
                  trigger={
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={t("revokeItem", { role: tr(r.role as (typeof DB_ROLE_KEYS)[number]) })}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  }
                  title={t("revokeTitle")}
                  description={t("revokeText")}
                  confirmLabel={t("revoke")}
                  cancelLabel={tc("cancel")}
                  onConfirm={() => run(() => revokeRoleAction(r.id), t("revoked"))}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {isSelf ? <p className="text-small text-muted">{t("selfNote")}</p> : null}
      {isStudent ? <p className="text-small text-muted">{t("studentNote")}</p> : null}
      {editable && !isStudent ? (
        <form
          noValidate
          className="flex flex-col gap-3 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => grantRoleAction({ userId, role: role as never, schoolId: role === "school_admin" ? school : null }),
              t("granted"),
            );
          }}
        >
          <SelectField
            label={t("grantLabel")}
            value={role}
            onChange={setRole}
            options={grantable.map((k) => ({ value: k, label: tr(k) }))}
            hint={t("grantHint")}
          />
          {role === "school_admin" ? (
            <SelectField
              label={t("school")}
              value={school}
              onChange={setSchool}
              options={schools.map((s) => ({ value: s.id, label: s.name }))}
            />
          ) : null}
          <Button type="submit" variant="primary" loading={pending} className="self-start">
            {t("grant")}
          </Button>
        </form>
      ) : null}
    </Card>
  );
}

/** Konto sperren/entsperren – nur mit Begründung, protokolliert, nie das eigene. */
export function AccountAccess({ userId, disabled }: { userId: string; disabled: boolean }) {
  const t = useTranslations("adminUsers.access");
  const { run, pending } = useAdminAction();
  const [reason, setReason] = useState("");
  const [error, setError] = useState(false);
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-h3">{t("title")}</h2>
      <p className="text-small text-body">{disabled ? t("disabledText") : t("enabledText")}</p>
      <TextAreaField
        label={t("reason")}
        hint={t("reasonHint")}
        value={reason}
        maxLength={500}
        error={error ? t("reasonRequired") : undefined}
        onChange={(e) => {
          setReason(e.target.value);
          setError(false);
        }}
      />
      <Button
        type="button"
        variant={disabled ? "primary" : "destructive"}
        loading={pending}
        className="self-start"
        onClick={() => {
          if (reason.trim().length < 3) return setError(true);
          run(
            () => setAccountAccessAction({ userId, enabled: disabled, reason }),
            disabled ? t("enabledDone") : t("disabledDone"),
            () => setReason(""),
          );
        }}
      >
        {disabled ? t("enable") : t("disable")}
      </Button>
    </Card>
  );
}

const POINT_KEYS = ["content", "module", "goal", "project_task", "project"] as const;
const POINT_DEFAULTS: Record<(typeof POINT_KEYS)[number], number> = {
  content: 10,
  module: 25,
  goal: 20,
  project_task: 10,
  project: 20,
};

export function SettingsForm({ weeklyGoal, points }: { weeklyGoal: number; points: Record<string, number> }) {
  const t = useTranslations("adminSettings");
  const { run, pending } = useAdminAction();
  const [goal, setGoal] = useState(String(weeklyGoal));
  const [values, setValues] = useState(
    Object.fromEntries(POINT_KEYS.map((k) => [k, String(points[k] ?? POINT_DEFAULTS[k])])) as Record<
      (typeof POINT_KEYS)[number],
      string
    >,
  );
  const [error, setError] = useState(false);
  return (
    <form
      noValidate
      className="flex max-w-2xl flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const g = Number(goal);
        const p = Object.fromEntries(POINT_KEYS.map((k) => [k, Number(values[k])])) as Record<
          (typeof POINT_KEYS)[number],
          number
        >;
        const ok =
          Number.isInteger(g) &&
          g >= 1 &&
          g <= 50 &&
          Object.values(p).every((v) => Number.isInteger(v) && v >= 0 && v <= 100);
        setError(!ok);
        if (ok) run(() => saveSettingsAction({ weeklyGoal: g, points: p }), t("saved"));
      }}
    >
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{t("learningTitle")}</h2>
        <TextField
          label={t("weeklyGoal")}
          hint={t("weeklyGoalHint")}
          type="number"
          inputMode="numeric"
          min={1}
          max={50}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
        />
      </Card>
      <Card className="flex flex-col gap-4">
        <h2 className="text-h3">{t("pointsTitle")}</h2>
        <p className="text-small text-body">{t("pointsText")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {POINT_KEYS.map((k) => (
            <TextField
              key={k}
              label={t(`points.${k}`)}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={values[k]}
              onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
            />
          ))}
        </div>
      </Card>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {t("invalid")}
        </p>
      ) : null}
      <Button type="submit" variant="primary" loading={pending} className="self-start">
        {t("save")}
      </Button>
    </form>
  );
}
