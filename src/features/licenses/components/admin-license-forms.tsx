"use client";

import { useActionState, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarPlus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { initialActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { LocaleField, selectClass } from "@/features/classes/components/class-forms";
import { CodesResult } from "@/features/students/components/codes-result";
import {
  createLicenseAction,
  createLicenseCodesAction,
  renewLicenseAction,
  updateLicenseAction,
  type LicenseCodesState,
} from "../actions";

type Product = { id: string; key: string; title: Record<string, string>; published: boolean };

function ProductSelect({ id, products, defaultValue }: { id: string; products: Product[]; defaultValue?: string }) {
  const t = useTranslations("licenses.admin");
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium text-foreground">
        {t("product")}
      </label>
      <select id={id} name="productId" className={selectClass} defaultValue={defaultValue}>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {(p.title[locale] ?? p.title.de) + (p.published ? "" : ` (${t("draft")})`)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CreateLicenseForm({
  products,
  schools,
}: {
  products: Product[];
  schools: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(createLicenseAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [holder, setHolder] = useState(state.values?.holderType ?? "school");
  const v = state.status === "error" ? state.values : undefined;
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("licenses.admin.createTitle")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        <input type="hidden" name="holderType" value={holder} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("licenses.admin.created")}</FormAlert> : null}
        <ProductSelect id="license-product" products={products} defaultValue={v?.productId} />
        <Segmented
          label={t("licenses.admin.holder")}
          value={holder}
          onChange={setHolder}
          options={[
            { value: "school", label: t("licenses.holder.school") },
            { value: "user", label: t("licenses.holder.user") },
          ]}
        />
        {holder === "school" ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="license-school" className="text-small font-medium text-foreground">
              {t("admin.schoolLabel")}
            </label>
            <select id="license-school" name="schoolId" className={selectClass} defaultValue={v?.schoolId}>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {fieldError("schoolId") ? <p className="text-small text-danger">{fieldError("schoolId")}</p> : null}
          </div>
        ) : (
          <TextField
            name="userEmail"
            type="email"
            label={t("licenses.admin.userEmail")}
            hint={t("licenses.admin.userEmailHint")}
            defaultValue={v?.userEmail}
            error={fieldError("userEmail")}
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <TextField
            type="date"
            name="startsOn"
            label={t("licenses.admin.startsOn")}
            optionalLabel={t("common.optional")}
            defaultValue={v?.startsOn}
            error={fieldError("startsOn")}
          />
          <TextField
            type="number"
            name="durationMonths"
            min={1}
            max={60}
            label={t("licenses.admin.months")}
            defaultValue={v?.durationMonths ?? "12"}
            error={fieldError("durationMonths")}
          />
        </div>
        <TextField
          type="number"
          name="maxSeats"
          min={1}
          label={t("licenses.admin.maxSeats")}
          hint={t("licenses.admin.maxSeatsHint")}
          optionalLabel={t("common.optional")}
          defaultValue={v?.maxSeats}
          error={fieldError("maxSeats")}
        />
        <TextField
          name="purchaseReference"
          label={t("licenses.admin.purchaseReference")}
          optionalLabel={t("common.optional")}
          defaultValue={v?.purchaseReference}
          error={fieldError("purchaseReference")}
          maxLength={120}
        />
        <TextField
          name="notes"
          label={t("licenses.admin.notes")}
          optionalLabel={t("common.optional")}
          defaultValue={v?.notes}
          error={fieldError("notes")}
          maxLength={1000}
        />
        <Button type="submit" variant="primary" size="lg" block loading={pending}>
          <Plus aria-hidden />
          {t("licenses.admin.create")}
        </Button>
      </form>
    </Card>
  );
}

export function CreateLicenseCodesForm({ products }: { products: Product[] }) {
  const [state, action, pending] = useActionState<LicenseCodesState, FormData>(createLicenseCodesAction, {
    status: "idle",
  });
  const t = useTranslations();
  const fieldError = (key: string) => {
    const code = state.status === "error" ? state.fieldErrors?.[key] : undefined;
    return code ? t(`validation.${code}` as never) : undefined;
  };
  const v = state.status === "error" ? state.values : undefined;
  return (
    <div className="flex flex-col gap-4">
      {state.status === "success" ? (
        <CodesResult
          codes={state.codes.map((c, i) => ({
            displayName: t("licenses.admin.codeN", { n: i + 1 }),
            username: c.licenseId.slice(0, 8),
            code: c.code,
            expiresAt: c.expiresAt,
          }))}
          variant="licenses"
        />
      ) : null}
      <Card>
        <h2 className="text-h3">{t("licenses.admin.codesTitle")}</h2>
        <p className="mt-1 mb-4 text-small text-body">{t("licenses.admin.codesText")}</p>
        <form action={action} noValidate className="flex flex-col gap-4">
          <LocaleField />
          {state.status === "error" && state.formError ? (
            <FormAlert>{t(`authErrors.${state.formError}` as never)}</FormAlert>
          ) : null}
          <ProductSelect id="codes-product" products={products} defaultValue={v?.productId} />
          <div className="grid grid-cols-3 gap-3">
            <TextField
              type="number"
              name="count"
              min={1}
              max={100}
              label={t("licenses.admin.count")}
              defaultValue={v?.count ?? "1"}
              error={fieldError("count")}
            />
            <TextField
              type="number"
              name="durationMonths"
              min={1}
              max={60}
              label={t("licenses.admin.months")}
              defaultValue={v?.durationMonths ?? "12"}
              error={fieldError("durationMonths")}
            />
            <TextField
              type="number"
              name="validDays"
              min={1}
              max={365}
              label={t("licenses.admin.validDays")}
              defaultValue={v?.validDays ?? "90"}
              error={fieldError("validDays")}
            />
          </div>
          <TextField
            type="number"
            name="maxSeats"
            min={1}
            label={t("licenses.admin.maxSeats")}
            optionalLabel={t("common.optional")}
            defaultValue={v?.maxSeats}
            error={fieldError("maxSeats")}
          />
          <TextField
            name="purchaseReference"
            label={t("licenses.admin.purchaseReference")}
            optionalLabel={t("common.optional")}
            defaultValue={v?.purchaseReference}
            error={fieldError("purchaseReference")}
            maxLength={120}
          />
          <Button type="submit" variant="primary" size="lg" block loading={pending}>
            {t("licenses.admin.createCodes")}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function UpdateLicenseForm({
  values,
  pending: isPending,
}: {
  values: Record<string, string>;
  pending: boolean;
}) {
  const [state, action, pending] = useActionState(updateLicenseAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const v = state.values ?? values;
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("licenses.admin.editTitle")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        <input type="hidden" name="licenseId" value={values.licenseId} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("teach.settings.saved")}</FormAlert> : null}
        {isPending ? (
          <>
            <input type="hidden" name="status" value="active" />
            <p className="text-small text-body">{t("licenses.admin.pendingHint")}</p>
          </>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="license-status" className="text-small font-medium text-foreground">
              {t("licenses.admin.status")}
            </label>
            <select id="license-status" name="status" className={selectClass} defaultValue={v.status}>
              {(["active", "suspended", "revoked"] as const).map((s) => (
                <option key={s} value={s}>
                  {t(`licenses.admin.statusOption.${s}`)}
                </option>
              ))}
            </select>
          </div>
        )}
        {!isPending ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <TextField
                type="date"
                name="endsOn"
                label={t("licenses.admin.endsOn")}
                defaultValue={v.endsOn}
                error={fieldError("endsOn")}
              />
              <TextField
                type="number"
                name="maxSeats"
                min={1}
                label={t("licenses.admin.maxSeats")}
                optionalLabel={t("common.optional")}
                defaultValue={v.maxSeats}
                error={fieldError("maxSeats")}
              />
            </div>
            <TextField
              name="notes"
              label={t("licenses.admin.notes")}
              optionalLabel={t("common.optional")}
              defaultValue={v.notes}
              error={fieldError("notes")}
              maxLength={1000}
            />
            <Button type="submit" variant="primary" size="md" loading={pending}>
              {t("common.save")}
            </Button>
          </>
        ) : null}
      </form>
    </Card>
  );
}

export function RenewLicenseButton({ licenseId, months }: { licenseId: string; months: number }) {
  const t = useTranslations("licenses.admin");
  const te = useTranslations("authErrors");
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="secondary"
        size="md"
        loading={pending}
        onClick={() =>
          start(async () => {
            const fd = new FormData();
            fd.set("locale", locale);
            fd.set("licenseId", licenseId);
            fd.set("months", String(months));
            const result = await renewLicenseAction(fd);
            setMessage(
              result.status === "error"
                ? { ok: false, text: te((result.formError ?? "generic") as never) }
                : { ok: true, text: t("renewed") },
            );
          })
        }
      >
        <CalendarPlus aria-hidden />
        {t("renew", { months })}
      </Button>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={message.ok ? "text-small text-success" : "text-small text-danger"}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
