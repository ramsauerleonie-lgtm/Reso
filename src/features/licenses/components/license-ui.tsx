"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { KeyRound, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty-state";
import { Switch } from "@/components/ui/switch";
import { initialActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { LocaleField } from "@/features/classes/components/class-forms";
import type { ClassProduct } from "@/features/classes/queries";
import { redeemLicenseCodeAction, setClassProductAction } from "../actions";
import type { LicenseState } from "../queries";

const STATE_TONE: Record<LicenseState, "success" | "next" | "neutral" | "danger" | "info"> = {
  active: "success",
  scheduled: "info",
  pending: "neutral",
  expired: "danger",
  suspended: "danger",
  revoked: "danger",
};

export function LicenseStateBadge({ state }: { state: LicenseState | null }) {
  const t = useTranslations("licenses.state");
  if (!state) return <Badge tone="neutral">{t("none")}</Badge>;
  return <Badge tone={STATE_TONE[state]}>{t(state)}</Badge>;
}

/** Produktfreischaltung je Klasse (Schalter). Ohne gültige Lizenz kein Schalter. */
export function ClassProductToggles({
  classId,
  products,
  archived,
}: {
  classId: string;
  products: ClassProduct[];
  archived?: boolean;
}) {
  const t = useTranslations("licenses");
  if (products.length === 0) {
    return <EmptyState icon={<Package />} title={t("noProductsTitle")} />;
  }
  return (
    <ul className="flex flex-col gap-3">
      {products.map((p) => (
        <li key={p.productId}>
          <ProductRow classId={classId} product={p} archived={archived} />
        </li>
      ))}
    </ul>
  );
}

function ProductRow({ classId, product, archived }: { classId: string; product: ClassProduct; archived?: boolean }) {
  const t = useTranslations("licenses");
  const te = useTranslations("authErrors");
  const locale = useLocale();
  const format = useFormatter();
  const [pending, start] = useTransition();
  const [checked, setChecked] = useState(product.enabled);
  const [error, setError] = useState<string | null>(null);
  const title = product.title[locale] ?? product.title.de ?? product.productKey;
  const usable = product.state === "active" && !archived;
  const date = (iso: string | null) => (iso ? format.dateTime(new Date(iso), { dateStyle: "medium" }) : "–");

  const toggle = (next: boolean) => {
    if (!product.licenseId) return;
    setChecked(next);
    start(async () => {
      const fd = new FormData();
      fd.set("locale", locale);
      fd.set("classId", classId);
      fd.set("licenseId", product.licenseId!);
      fd.set("enabled", String(next));
      const result = await setClassProductAction(fd);
      if (result.status === "error") {
        setChecked(!next);
        setError(result.formError ?? "generic");
      } else setError(null);
    });
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <div className="flex flex-wrap items-center gap-2 text-caption text-muted">
            <LicenseStateBadge state={(product.state as LicenseState | null) ?? null} />
            {product.holder ? <span>{t(`holder.${product.holder}`)}</span> : null}
          </div>
        </div>
        {product.licenseId && (usable || checked) ? (
          <Switch
            label={t(checked ? "enabledLabel" : "disabledLabel")}
            checked={checked}
            disabled={pending || (!usable && !checked)}
            onCheckedChange={toggle}
            aria-label={t("toggleFor", { product: title })}
          />
        ) : null}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-small sm:grid-cols-3">
        <div>
          <dt className="text-muted">{t("enabledSince")}</dt>
          <dd className="text-foreground">{checked ? date(product.enabledAt) : "–"}</dd>
        </div>
        <div>
          <dt className="text-muted">{t("validUntil")}</dt>
          <dd className="text-foreground">{date(product.endsAt)}</dd>
        </div>
        {product.maxSeats ? (
          <div>
            <dt className="text-muted">{t("seats")}</dt>
            <dd className="text-foreground">{t("seatsValue", { used: product.seatsUsed, max: product.maxSeats })}</dd>
          </div>
        ) : null}
      </dl>
      {!product.licenseId ? <p className="text-small text-body">{t("noLicense")}</p> : null}
      {product.licenseId && product.state !== "active" ? (
        <p className="text-small text-body">{t("notActiveHint")}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-small text-danger">
          {te(error as never)}
        </p>
      ) : null}
    </Card>
  );
}

/** „Lizenzcode eingeben“ – Aktivierungscode mit 16 Zeichen. */
export function RedeemLicenseForm() {
  const [state, action, pending] = useActionState(redeemLicenseCodeAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [code, setCode] = useState(state.values?.code ?? "");
  return (
    <Card>
      <div className="mb-4 flex items-start gap-3">
        <KeyRound aria-hidden className="mt-1 size-5 shrink-0 text-foreground" />
        <div>
          <h2 className="text-h3">{t("licenses.redeemTitle")}</h2>
          <p className="mt-1 text-small text-body">{t("licenses.redeemText")}</p>
        </div>
      </div>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("licenses.redeemed")}</FormAlert> : null}
        <TextField
          name="code"
          label={t("licenses.codeLabel")}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          error={fieldError("code")}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={24}
          className="[&_input]:tabular [&_input]:tracking-widest"
        />
        <Button type="submit" variant="primary" size="lg" block loading={pending}>
          {t("licenses.redeem")}
        </Button>
      </form>
    </Card>
  );
}
