import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { RenewLicenseButton, UpdateLicenseForm } from "@/features/licenses/components/admin-license-forms";
import { LicenseStateBadge } from "@/features/licenses/components/license-ui";
import { getLicense, productTitle } from "@/features/licenses/queries";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/admin/licenses/[licenseId]">;

export default async function AdminLicensePage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <LicenseDetail params={params} />
    </Suspense>
  );
}

async function LicenseDetail({ params }: Pick<Props, "params">) {
  await appUser();
  const { licenseId } = await params;
  if (!z.uuid().safeParse(licenseId).success) notFound();
  const license = await getLicense(licenseId);
  if (!license) notFound();
  const t = await getTranslations("licenses.admin");
  const locale = await getLocale();
  const format = await getFormatter();
  const date = (iso: string | null) => (iso ? format.dateTime(new Date(iso), { dateStyle: "medium" }) : "–");
  const facts: [string, React.ReactNode][] = [
    [
      t("holder"),
      license.holderType === "none"
        ? t("unclaimed")
        : `${license.holderName || "–"} (${t(`holderType.${license.holderType}`)})`,
    ],
    [t("period"), `${date(license.startsAt)} – ${date(license.endsAt)}`],
    [t("months"), license.durationMonths],
    [
      t("maxSeats"),
      license.maxSeats ? t("seatsShort", { used: license.seatsUsed, max: license.maxSeats }) : t("unlimited"),
    ],
    [t("source"), t(`sourceType.${license.source}` as never)],
    [t("purchaseReference"), license.purchaseReference ?? "–"],
    [t("renewals"), license.renewalCount],
    [
      t("licenseId"),
      <span key="id" className="tabular text-caption">
        {license.id}
      </span>,
    ],
  ];
  return (
    <>
      <PageHeader
        title={productTitle(license.productTitle, locale)}
        description={t("detailSubtitle")}
        action={
          <span className="flex gap-2">
            {license.isDemo ? <Badge>DEMO</Badge> : null}
            <LicenseStateBadge state={license.state} />
          </span>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <Card>
            <dl className="grid gap-x-4 gap-y-3 text-small sm:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <section aria-labelledby="assignments">
            <h2 id="assignments" className="mb-3 text-h3">
              {t("assignmentsTitle")}
            </h2>
            {license.assignments.length === 0 ? (
              <p className="text-small text-muted">{t("noAssignments")}</p>
            ) : (
              <ul className="flex flex-col gap-1 text-small">
                {license.assignments.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 border-b border-border py-2 last:border-0"
                  >
                    <span className="text-foreground">
                      {a.className ? [a.className, a.schoolName].filter(Boolean).join(" · ") : t("hiddenClass")}
                    </span>
                    <Badge tone={a.enabled ? "success" : "neutral"}>
                      {t(a.enabled ? "assignmentOn" : "assignmentOff")}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="flex flex-col gap-6">
          <UpdateLicenseForm
            pending={license.state === "pending"}
            values={{
              licenseId: license.id,
              status: ["active", "suspended", "revoked"].includes(license.state) ? license.state : "active",
              endsOn: license.endsAt.slice(0, 10),
              maxSeats: license.maxSeats ? String(license.maxSeats) : "",
              notes: license.notes ?? "",
            }}
          />
          {license.state !== "pending" && license.state !== "revoked" ? (
            <Card className="flex flex-col gap-3">
              <h2 className="text-h3">{t("renewTitle")}</h2>
              <p className="text-small text-body">{t("renewText")}</p>
              <RenewLicenseButton licenseId={license.id} months={license.durationMonths} />
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
