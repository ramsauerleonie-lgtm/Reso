"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { TextAreaField, TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { useToast } from "@/components/ui/toast";
import { sendAdminNoticeAction } from "../actions";
import { NOTICE_ROLES, type NoticeRole } from "../schemas";

/** Mitteilung an Rollen (global oder eine Schule). Kein Druck, keine Fristen-Drohungen. */
export function AdminNoticeForm({ global, schools }: { global: boolean; schools: { id: string; name: string }[] }) {
  const t = useTranslations("integrations.notices");
  const tErr = useTranslations("integrations.errors");
  const { toast } = useToast();
  const [school, setSchool] = useState(global ? "" : (schools[0]?.id ?? ""));
  const [roles, setRoles] = useState<NoticeRole[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const available = NOTICE_ROLES.filter((r) => !(school && r === "private_participant"));
  const scopeOptions = [
    ...(global ? [{ value: "", label: t("allSchools") }] : []),
    ...schools.map((s) => ({ value: s.id, label: s.name })),
  ];
  return (
    <Card className="flex max-w-2xl flex-col gap-4">
      <p className="text-small text-body">{t("intro")}</p>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const chosen = roles.filter((r) => available.includes(r));
          if (chosen.length === 0 || !title.trim()) {
            setError(t("invalid"));
            return;
          }
          setError(null);
          startTransition(async () => {
            const r = await sendAdminNoticeAction({ roles: chosen, schoolId: school || null, title, body });
            if (!r.ok) {
              toast({ title: tErr(r.error), tone: "error" });
              return;
            }
            toast({ title: t("sent", { count: r.data?.count ?? 0 }), tone: "success" });
            setTitle("");
            setBody("");
          });
        }}
      >
        <SelectField label={t("scope")} value={school} onChange={setSchool} options={scopeOptions} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-small font-medium text-foreground">{t("roles")}</legend>
          {available.map((role) => (
            <Checkbox
              key={role}
              label={t(`role.${role}`)}
              checked={roles.includes(role)}
              onCheckedChange={(v) =>
                setRoles((prev) => (v === true ? [...prev, role] : prev.filter((r) => r !== role)))
              }
            />
          ))}
        </fieldset>
        <TextField label={t("titleLabel")} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        <TextAreaField
          label={t("body")}
          hint={t("bodyHint")}
          value={body}
          maxLength={2000}
          rows={5}
          onChange={(e) => setBody(e.target.value)}
        />
        {error ? (
          <p role="alert" className="text-small text-danger">
            {error}
          </p>
        ) : null}
        <div>
          <Button type="submit" variant="accent" loading={pending}>
            {t("send")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
