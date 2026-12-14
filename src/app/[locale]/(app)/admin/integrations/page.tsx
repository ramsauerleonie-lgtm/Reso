import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { CheckCircle2, CircleSlash, Receipt } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { getMyPermissions } from "@/features/admin/queries";
import { ProductRefList, PurchaseLog, TestPurchaseForm } from "@/features/integrations/components/integration-admin";
import { getIntegrationProducts, getPurchaseLog, parseStatus } from "@/features/integrations/queries";
import { PURCHASE_STATUSES } from "@/features/integrations/schemas";
import { appUser } from "@/lib/auth/session";
import { integrationStatus } from "@/lib/integrations/config";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/admin/integrations">;

export default async function AdminIntegrationsPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminIntegrations searchParams={searchParams} />
    </Suspense>
  );
}

const pill = (active: boolean) =>
  cn(
    "inline-flex min-h-11 items-center rounded-full border px-4 text-small font-medium",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
    active
      ? "border-accent bg-accent text-accent-foreground"
      : "border-border-input bg-surface text-foreground hover:border-accent",
  );

/** Integrationen: Status (ohne Geheimnisse), Produktzuordnung, Kaufprotokoll, Testmodus. */
async function AdminIntegrations({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const t = await getTranslations("integrations");
  if (!(await getMyPermissions()).has("licenses.manage")) {
    return (
      <>
        <PageHeader title={t("title")} />
        <NoPermission />
      </>
    );
  }
  const sp = await searchParams;
  const status = parseStatus(typeof sp.status === "string" ? sp.status : undefined);
  const [products, log] = await Promise.all([getIntegrationProducts(), getPurchaseLog(status)]);
  const config = integrationStatus();
  const channels = [
    { key: "ablefy", on: config.ablefy },
    { key: "email", on: config.email },
    { key: "push", on: config.push },
    { key: "cron", on: config.cron },
    { key: "ai", on: config.ai },
    { key: "testMode", on: config.purchaseTestMode },
  ] as const;
  const refs = products.map((p) => p.productRef).filter((r): r is string => Boolean(r));
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("title")} description={t("intro")} />

      <section aria-labelledby="status-title" className="flex flex-col gap-3">
        <h2 id="status-title" className="text-h3">
          {t("status.title")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {channels.map((c) => (
            <li key={c.key}>
              <Card className="flex h-full items-start gap-3">
                {c.on ? (
                  <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
                ) : (
                  <CircleSlash aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
                )}
                <div className="flex flex-col gap-1">
                  <p className="font-medium text-foreground">
                    {t(`status.${c.key}.title`)}
                    <span className="sr-only">: {c.on ? t("status.on") : t("status.off")}</span>
                  </p>
                  <p className="text-small text-body">{t(`status.${c.key}.${c.on ? "on" : "off"}`)}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="products-title" className="flex flex-col gap-3">
        <h2 id="products-title" className="text-h3">
          {t("products.title")}
        </h2>
        <p className="text-small text-body">{t("products.intro")}</p>
        <ProductRefList products={products} />
      </section>

      {config.purchaseTestMode ? <TestPurchaseForm refs={refs} /> : null}

      <section aria-labelledby="log-title" className="flex flex-col gap-3">
        <h2 id="log-title" className="text-h3">
          {t("log.title")}
        </h2>
        <nav aria-label={t("log.filter")} className="flex flex-wrap gap-2">
          <Link
            href="/admin/integrations"
            className={pill(status === null)}
            aria-current={status === null ? "page" : undefined}
          >
            {t("log.all")}
          </Link>
          {PURCHASE_STATUSES.map((s) => (
            <Link
              key={s}
              href={`/admin/integrations?status=${s}`}
              className={pill(status === s)}
              aria-current={status === s ? "page" : undefined}
            >
              {t(`log.status.${s}`)}
            </Link>
          ))}
        </nav>
        {log.length === 0 ? (
          <EmptyState icon={<Receipt />} title={t("log.emptyTitle")} description={t("log.emptyText")} />
        ) : (
          <PurchaseLog rows={log} />
        )}
      </section>
    </div>
  );
}
