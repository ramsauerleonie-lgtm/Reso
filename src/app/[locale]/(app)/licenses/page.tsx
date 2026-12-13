import { redirect } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { KeyRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { LicenseStateBadge, RedeemLicenseForm } from "@/features/licenses/components/license-ui";
import { getMyLicenses, productTitle } from "@/features/licenses/queries";
import { appUser } from "@/lib/auth/session";

/** Eigene Lizenzen und „Lizenzcode eingeben“ (Erwachsene; nicht für Schülerkonten). */
export default async function LicensesPage() {
  const user = await appUser();
  const locale = await getLocale();
  if (user.accountKind === "student") redirect(`/${locale}/today`);
  const t = await getTranslations("licenses");
  const format = await getFormatter();
  const licenses = await getMyLicenses(user.id);
  return (
    <>
      <PageHeader title={t("myTitle")} description={t("mySubtitle")} />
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
        <RedeemLicenseForm />
      </div>
    </>
  );
}
