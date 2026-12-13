import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ProgramCard } from "@/components/learning/program-card";
import { PageHeader } from "@/features/app/components/page-header";
import { ProgramTabs } from "@/features/programs/components/program-tabs";
import { getPrograms, type ProgramAudience } from "@/features/programs/queries";
import { cn } from "@/lib/utils";

const FILTERS = ["all", "school", "youth", "adults"] as const;
type Filter = (typeof FILTERS)[number];

/** Programme entdecken (Tafel 04 #2) mit Filter nach Zielgruppe. */
export default async function DiscoverPage({ searchParams }: PageProps<"/[locale]/programs/discover">) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Discover searchParams={searchParams} />
    </Suspense>
  );
}

async function Discover({ searchParams }: Pick<PageProps<"/[locale]/programs/discover">, "searchParams">) {
  const t = await getTranslations("programs");
  const locale = await getLocale();
  const { audience } = await searchParams;
  const filter: Filter = FILTERS.includes(audience as Filter) ? (audience as Filter) : "all";
  const programs = (await getPrograms(locale)).filter(
    (p) => filter === "all" || p.audience === (filter as ProgramAudience) || p.audience === "all",
  );
  return (
    <>
      <PageHeader title={t("discoverTitle")} description={t("discoverText")} />
      <ProgramTabs active="discover" />
      <nav aria-label={t("filterLabel")} className="mt-4">
        <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1">
          {FILTERS.map((f) => (
            <li key={f}>
              <Link
                href={f === "all" ? "/programs/discover" : `/programs/discover?audience=${f}`}
                aria-current={f === filter ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-small",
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
      {programs.length === 0 ? (
        <p className="mt-6 text-body">{t("noneForFilter")}</p>
      ) : (
        <ul className="mt-4 grid gap-4 lg:grid-cols-2">
          {programs.map((p) => (
            <li key={p.id}>
              <Link
                href={`/programs/${p.slug}`}
                className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <ProgramCard
                  layout="banner"
                  title={p.title}
                  scene={p.scene}
                  audience={p.audienceLabel ?? t(`audience.${p.audience}`)}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
