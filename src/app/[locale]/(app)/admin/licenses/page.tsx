import { Suspense } from "react";
import { ChevronRight, KeyRound } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { CreateLicenseCodesForm, CreateLicenseForm } from "@/features/licenses/components/admin-license-forms";
import { LicenseStateBadge } from "@/features/licenses/components/license-ui";
import {
  expiringSoonPredicate,
  getLicenses,
  getProducts,
  licenseStats,
  productTitle,
} from "@/features/licenses/queries";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/admin/licenses">;
const FILTERS = ["all", "active", "expiring", "pending", "expired", "inactive"] as const;
type Filter = (typeof FILTERS)[number];

export default async function AdminLicensesPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Licenses searchParams={searchParams} />
    </Suspense>
  );
}

async function Licenses({ searchParams }: Pick<Props, "searchParams">) {
  const user = await appUser();
  const t = await getTranslations("licenses.admin");
  const locale = await getLocale();
  const format = await getFormatter();
  const { state: rawFilter } = await searchParams;
  const filter: Filter = FILTERS.includes(rawFilter as Filter) ? (rawFilter as Filter) : "all";
  const supabase = await createSupabaseServerClient();
  const [licenses, products, { data: schools }] = await Promise.all([
    getLicenses(),
    getProducts({ includeDrafts: true }),
    supabase.from("schools").select("id, name, is_demo").is("archived_at", null).order("name"),
  ]);
  const [stats, isExpiringSoon] = await Promise.all([licenseStats(licenses), expiringSoonPredicate()]);
  const shown = licenses.filter((l) => {
    switch (filter) {
      case "active":
        return l.state === "active";
      case "expiring":
        return isExpiringSoon(l);
      case "pending":
        return l.state === "pending";
      case "expired":
        return l.state === "expired";
      case "inactive":
        return l.state === "suspended" || l.state === "revoked";
      default:
        return true;
    }
  });
  const statTiles = [
    { label: t("statActive"), value: stats.active },
    { label: t("statExpiring"), value: stats.expiringSoon },
    { label: t("statPending"), value: stats.pending },
    { label: t("statExpired"), value: stats.expired },
    { label: t("statSeats"), value: stats.seatsUsed },
  ];
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {statTiles.map((s) => (
          <Card key={s.label} className="flex flex-col gap-1">
            <dt className="text-small text-body">{s.label}</dt>
            <dd className="tabular text-h2 text-foreground">{s.value}</dd>
          </Card>
        ))}
      </dl>
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <section aria-labelledby="license-list" className="flex flex-col gap-4">
          <h2 id="license-list" className="sr-only">
            {t("listTitle")}
          </h2>
          <nav aria-label={t("filterLabel")} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <ul className="flex min-w-max gap-2">
              {FILTERS.map((f) => (
                <li key={f}>
                  <Link
                    href={f === "all" ? "/admin/licenses" : `/admin/licenses?state=${f}`}
                    aria-current={f === filter ? "page" : undefined}
                    className={cn(
                      "inline-flex h-11 items-center rounded-full border px-4 text-small font-medium",
                      f === filter
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border bg-surface text-foreground hover:border-border-strong",
                    )}
                  >
                    {t(`filter.${f}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {shown.length === 0 ? (
            <EmptyState icon={<KeyRound />} title={t("empty")} />
          ) : (
            <ul className="flex flex-col gap-2">
              {shown.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/admin/licenses/${l.id}`}
                    className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="font-semibold text-foreground">{productTitle(l.productTitle, locale)}</span>
                      <span className="truncate text-small text-body">
                        {[
                          l.holderType === "none" ? t("unclaimed") : l.holderName || t(`holderType.${l.holderType}`),
                          t("until", { date: format.dateTime(new Date(l.endsAt), { dateStyle: "medium" }) }),
                          l.maxSeats ? t("seatsShort", { used: l.seatsUsed, max: l.maxSeats }) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {l.isDemo ? <Badge>DEMO</Badge> : null}
                    <LicenseStateBadge state={l.state} />
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="flex flex-col gap-6">
          <CreateLicenseForm
            products={products}
            schools={(schools ?? []).filter((s) => s.is_demo === user.isDemo).map((s) => ({ id: s.id, name: s.name }))}
          />
          <CreateLicenseCodesForm products={products} />
        </div>
      </div>
    </>
  );
}
