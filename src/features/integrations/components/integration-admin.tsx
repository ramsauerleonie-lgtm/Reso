"use client";

import { useState, useTransition } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { FlaskConical, RotateCcw, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { useToast } from "@/components/ui/toast";
import {
  createTestPurchaseAction,
  ignorePurchaseEventAction,
  retryPurchaseEventAction,
  setProductRefAction,
} from "../actions";
import type { IntegrationProduct, PurchaseLogRow } from "../queries";

function useRun() {
  const tErr = useTranslations("integrations.errors");
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast({ title: success, tone: "success" });
      else toast({ title: tErr((r.error ?? "generic") as never), tone: "error" });
    });
  return { run, pending };
}

function productName(title: Record<string, string>, locale: string) {
  return title[locale] ?? title.de ?? Object.values(title)[0] ?? "";
}

/** Zuordnung: Produktkennung beim Verkaufsanbieter ↔ RESO-Produkt (eindeutig). */
export function ProductRefList({ products }: { products: IntegrationProduct[] }) {
  const t = useTranslations("integrations.products");
  const locale = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {products.map((p) => (
        <li key={p.id}>
          <ProductRefRow product={p} label={productName(p.title, locale)} draft={!p.published ? t("draft") : null} />
        </li>
      ))}
    </ul>
  );
}

function ProductRefRow({
  product,
  label,
  draft,
}: {
  product: IntegrationProduct;
  label: string;
  draft: string | null;
}) {
  const t = useTranslations("integrations.products");
  const [value, setValue] = useState(product.productRef ?? "");
  const { run, pending } = useRun();
  const valid = /^[A-Za-z0-9_.:-]{0,120}$/.test(value.trim());
  return (
    <form
      noValidate
      className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) run(() => setProductRefAction(product.id, value.trim()), t("saved"));
      }}
    >
      <div className="flex-1">
        <p className="mb-1 flex flex-wrap items-center gap-2 text-small font-medium text-foreground">
          {label}
          <span className="text-caption text-muted">({product.key})</span>
          {draft ? <Badge>{draft}</Badge> : null}
        </p>
        <TextField
          label={t("ref")}
          hint={t("refHint")}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={valid ? undefined : t("refInvalid")}
          autoComplete="off"
        />
      </div>
      <Button type="submit" variant="accent" size="sm" loading={pending}>
        {t("save")}
      </Button>
    </form>
  );
}

const STATUS_TONE: Record<string, "success" | "danger" | "info" | "neutral" | "next"> = {
  processed: "success",
  failed: "danger",
  awaiting_account: "next",
  received: "info",
  ignored: "neutral",
};

/** Protokoll der Kaufereignisse; fehlerhafte Synchronisationen mit Erneut versuchen / Ignorieren. */
export function PurchaseLog({ rows }: { rows: PurchaseLogRow[] }) {
  const t = useTranslations("integrations.log");
  const format = useFormatter();
  const { run, pending } = useRun();
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => {
        const open = r.status === "failed" || r.status === "awaiting_account" || r.status === "received";
        return (
          <li key={r.id} className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={STATUS_TONE[r.status] ?? "neutral"}>{t(`status.${r.status}` as never)}</Badge>
              <span className="text-small font-medium text-foreground">{t(`type.${r.eventType}` as never)}</span>
              {r.provider === "test" ? (
                <Badge tone="outline">
                  <FlaskConical aria-hidden />
                  {t("test")}
                </Badge>
              ) : null}
              <time className="ml-auto text-caption text-muted" dateTime={r.receivedAt}>
                {format.dateTime(new Date(r.receivedAt), { dateStyle: "medium", timeStyle: "short" })}
              </time>
            </div>
            <p className="text-small break-all text-body">
              {t("details", {
                product: r.productKey ?? r.productRef,
                purchase: r.purchaseRef,
                buyer: r.buyer ?? "–",
                attempts: r.attempts,
              })}
            </p>
            {r.error ? <p className="text-small text-danger">{t(`error.${r.error}` as never)}</p> : null}
            {open ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={pending}
                  onClick={() => run(() => retryPurchaseEventAction(r.id), t("retried"))}
                >
                  <RotateCcw aria-hidden />
                  {t("retry")}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  loading={pending}
                  onClick={() => run(() => ignorePurchaseEventAction(r.id), t("ignored"))}
                >
                  <XCircle aria-hidden />
                  {t("ignore")}
                </Button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

const EVENT_TYPES = ["purchase", "renewal", "refund", "cancellation", "expiry"] as const;

/** Testmodus: fiktive Kaufereignisse erzeugen (nur mit PURCHASE_TEST_MODE, nur fiktive Adressen). */
export function TestPurchaseForm({ refs }: { refs: string[] }) {
  const t = useTranslations("integrations.test");
  const tl = useTranslations("integrations.log");
  const [eventType, setEventType] = useState<(typeof EVENT_TYPES)[number]>("purchase");
  const [productRef, setProductRef] = useState(refs[0] ?? "");
  const [purchaseRef, setPurchaseRef] = useState("TEST-ORDER-1");
  const [email, setEmail] = useState("");
  const { run, pending } = useRun();
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="flex items-center gap-2 text-h3">
        <FlaskConical aria-hidden className="size-5" />
        {t("title")}
      </h2>
      <p className="text-small text-body">{t("intro")}</p>
      {refs.length === 0 ? (
        <p className="text-small text-foreground">{t("noRefs")}</p>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => createTestPurchaseAction({ eventType, productRef, purchaseRef, email: email.trim(), months: null }),
              t("created"),
            );
          }}
        >
          <SelectField
            label={t("type")}
            value={eventType}
            onChange={(v) => setEventType(v as (typeof EVENT_TYPES)[number])}
            options={EVENT_TYPES.map((type) => ({ value: type, label: tl(`type.${type}`) }))}
          />
          <SelectField
            label={t("product")}
            value={productRef}
            onChange={setProductRef}
            options={refs.map((ref) => ({ value: ref, label: ref }))}
          />
          <TextField
            label={t("purchaseRef")}
            hint={t("purchaseRefHint")}
            value={purchaseRef}
            onChange={(e) => setPurchaseRef(e.target.value)}
          />
          <TextField
            label={t("email")}
            hint={t("emailHint")}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
          />
          <div>
            <Button type="submit" variant="accent" loading={pending}>
              {t("submit")}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
