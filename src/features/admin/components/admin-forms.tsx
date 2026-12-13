"use client";

import { useActionState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCode } from "@/components/ui/code-input";
import { TextField } from "@/components/ui/field";
import { initialActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { LocaleField, selectClass } from "@/features/classes/components/class-forms";
import { DB_ROLE_KEYS } from "@/lib/roles";
import { SCHOOL_TYPES } from "@/lib/validation/school";
import { createInvitationAction, createSchoolAction, updateSchoolAction } from "../actions";

function SchoolFields({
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
        label={t("admin.schoolNameLabel")}
        defaultValue={values?.name}
        error={fieldError("name")}
        maxLength={120}
        required
      />
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <TextField
          name="city"
          label={t("admin.cityLabel")}
          optionalLabel={t("common.optional")}
          defaultValue={values?.city}
          error={fieldError("city")}
          maxLength={80}
        />
        <TextField
          name="country"
          label={t("admin.countryShort")}
          defaultValue={values?.country}
          error={fieldError("country")}
          maxLength={2}
          autoCapitalize="characters"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="school-type" className="text-small font-medium text-foreground">
          {t("admin.schoolTypeLabel")}
        </label>
        <select id="school-type" name="schoolType" className={selectClass} defaultValue={values?.schoolType ?? ""}>
          <option value="">{t("admin.schoolTypeNone")}</option>
          {SCHOOL_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`admin.schoolTypes.${type}`)}
            </option>
          ))}
        </select>
      </div>
      <TextField
        name="contactName"
        label={t("admin.contactNameLabel")}
        optionalLabel={t("common.optional")}
        defaultValue={values?.contactName}
        error={fieldError("contactName")}
        maxLength={120}
      />
      <TextField
        name="contactEmail"
        type="email"
        label={t("admin.contactEmailLabel")}
        optionalLabel={t("common.optional")}
        defaultValue={values?.contactEmail}
        error={fieldError("contactEmail")}
      />
    </>
  );
}

export function CreateSchoolForm() {
  const [state, action, pending] = useActionState(createSchoolAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("admin.createSchool")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("admin.schoolCreated")}</FormAlert> : null}
        <SchoolFields values={state.status === "error" ? state.values : undefined} fieldError={fieldError} />
        <Checkbox name="isDemo" label={t("admin.demoSchool")} />
        <Button type="submit" variant="primary" size="lg" block loading={pending}>
          {t("admin.createSchool")}
        </Button>
      </form>
    </Card>
  );
}

export function EditSchoolForm({
  schoolId,
  values,
  archived,
}: {
  schoolId: string;
  values: Record<string, string>;
  archived: boolean;
}) {
  const [state, action, pending] = useActionState(updateSchoolAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("admin.schoolDetails")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        <input type="hidden" name="schoolId" value={schoolId} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("teach.settings.saved")}</FormAlert> : null}
        <SchoolFields values={state.values ?? values} fieldError={fieldError} />
        <Checkbox
          name="archived"
          defaultChecked={archived}
          label={t("admin.schoolInactive")}
          description={t("admin.schoolInactiveHint")}
        />
        <Button type="submit" variant="primary" size="md" loading={pending}>
          {t("common.save")}
        </Button>
      </form>
    </Card>
  );
}

export function CreateInvitationForm({ schools }: { schools: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createInvitationAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const format = useFormatter();
  const created = state.status === "success" ? state.data : undefined;
  return (
    <Card>
      <h2 className="text-h3">{t("admin.invitationTitle")}</h2>
      <p className="mt-1 mb-4 text-small text-body">{t("admin.invitationText")}</p>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {created?.code ? (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-md border-[1.5px] border-primary bg-warning-surface p-4"
          >
            <p className="text-small font-medium text-foreground">{t("admin.invitationCreated")}</p>
            <p className="tabular text-h2 font-semibold tracking-widest text-foreground">
              {formatCode(created.code, [4, 4, 4])}
            </p>
            <p className="text-small text-body">
              {t("admin.invitationValidUntil", {
                date: format.dateTime(new Date(created.expiresAt!), { dateStyle: "medium", timeStyle: "short" }),
              })}
            </p>
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="inv-role" className="text-small font-medium text-foreground">
            {t("admin.roleLabel")}
          </label>
          <select id="inv-role" name="role" className={selectClass} defaultValue={state.values?.role ?? "teacher"}>
            {DB_ROLE_KEYS.filter((key) => key !== "student").map((key) => (
              <option key={key} value={key}>
                {t(`app.profile.roleNames.${key}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="inv-school" className="text-small font-medium text-foreground">
            {t("admin.schoolLabel")}
          </label>
          <select id="inv-school" name="schoolId" className={selectClass} defaultValue={state.values?.schoolId ?? ""}>
            <option value="">{t("admin.noSchool")}</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <TextField
          name="email"
          type="email"
          label={t("admin.emailLabel")}
          defaultValue={state.values?.email}
          error={fieldError("email")}
        />
        <TextField
          name="validDays"
          type="number"
          min={1}
          max={30}
          label={t("admin.validDaysLabel")}
          defaultValue={state.values?.validDays ?? "14"}
          error={fieldError("validDays") ? t("authErrors.generic") : undefined}
        />
        <Button type="submit" variant="primary" size="lg" block loading={pending}>
          {t("admin.createInvitation")}
        </Button>
      </form>
    </Card>
  );
}
