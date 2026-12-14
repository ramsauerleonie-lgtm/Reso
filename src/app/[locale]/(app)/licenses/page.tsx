import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { redirect } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { KeyRound, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { LicenseStateBadge, RedeemLicenseForm } from "@/features/licenses/components/license-ui";
import { getMyLicenses, productTitle } from "@/features/licenses/queries";
import { ClaimPurchasesButton } from "@/features/integrations/components/claim-purchases";
import { appUser } from "@/lib/auth/session";
import { integrationStatus } from "@/lib/integrations/config";

/** Eigene Lizenzen und „Lizenzcode eingeben“ (Erwachsene; nicht für Schülerkonten). */
export default async function LicensesPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <LicensesContent />
    </Suspense>
  );
}

async function LicensesContent() {
  const user = await appUser();
  const locale = await getLocale();
  if (user.accountKind === "student") redirect(`/${locale}/today`);
  const t = await getTranslations("licenses");
  const format = await getFormatter();
  const tc = await getTranslations("integrations.connection");
  const licenses = await getMyLicenses(user.id);
  const active = licenses.filter((l) => l.state === "active");
  const validUntil = active.reduce<string | null>((max, l) => (!max || l.endsAt > max ? l.endsAt : max), null);
  const sources = new Set(active.map((l) => l.source));
  const status = integrationStatus();
  const purchaseClaimAvailable = status.ablefy || status.purchaseTestMode;
  return (
    <>
      <PageHeader title={t("myTitle")} description={t("mySubtitle")} />
      {/* Verbindung: Status, Code (aus Sicherheitsgründen nicht erneut anzeigbar), Gültigkeit, Produkte */}
      <Card role="region" className="mb-6 flex flex-col gap-3" aria-labelledby="connection-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="connection-title" className="flex items-center gap-2 text-h3">
            <Link2 aria-hidden className="size-5" />
            {tc("title")}
          </h2>
          <Badge tone={active.length > 0 ? "success" : "neutral"}>
            {active.length > 0 ? tc("connected") : tc("notConnected")}
          </Badge>
        </div>
        <dl className="grid gap-2 text-small sm:grid-cols-[12rem_1fr]">
          <dt className="font-medium text-foreground">{tc("via")}</dt>
          <dd className="text-body">
            {sources.size === 0
              ? tc("viaNone")
              : [...sources].map((s) => tc(`source.${s === "ablefy" ? "purchase" : s}` as never)).join(", ")}
          </dd>
          <dt className="font-medium text-foreground">{tc("code")}</dt>
          <dd className="text-body">{tc("codeHidden")}</dd>
          <dt className="font-medium text-foreground">{tc("validUntil")}</dt>
          <dd className="text-body">
            {validUntil ? format.dateTime(new Date(validUntil), { dateStyle: "medium" }) : "–"}
          </dd>
          <dt className="font-medium text-foreground">{tc("products")}</dt>
          <dd className="text-body">
            {active.length === 0 ? "–" : active.map((l) => productTitle(l.productTitle, locale)).join(", ")}
          </dd>
        </dl>
        <p className="text-caption text-muted">{status.ablefy ? tc("purchasesActive") : tc("purchasesManual")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="accent" size="sm" asChild>
            <a href="#redeem-code">{tc("newCode")}</a>
          </Button>
          {purchaseClaimAvailable ? <ClaimPurchasesButton /> : null}
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <section aria-label={t("myTitle")}>
          {licenses.length === 0 ? (
            <EmptyState icon={<KeyRound />} title={t("noLicensesTitle")} description={t("noLicensesText")} />
          ) : (
            <ul className="flex flex-col gap-3">
              {licenses.map((l) => (
                <li key={l.id}>
                  <Card className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-semibold text-foreground">
                        {productTitle(l.productTitle, locale)}
                      </h2>
                      <LicenseStateBadge state={l.state} />
                    </div>
                    <p className="text-small text-body">
                      {t("period", {
                        start: format.dateTime(new Date(l.startsAt), { dateStyle: "medium" }),
                        end: format.dateTime(new Date(l.endsAt), { dateStyle: "medium" }),
                      })}
                    </p>
                    {l.state === "expired" ? <p className="text-small text-body">{t("expiredHint")}</p> : null}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div id="redeem-code" className="scroll-mt-24">
          <RedeemLicenseForm />
        </div>
      </div>
    </>
  );
}
