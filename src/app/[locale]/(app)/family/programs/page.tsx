import { Suspense } from "react";
import { ChevronRight, FileText, HeartHandshake } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { ChildPicker, ProgramProgress } from "@/features/family/components/family-ui";
import { getChildren, getParentMaterials, getProgramDescriptions } from "@/features/family/queries";
import { pickChild } from "@/features/family/schemas";
import { KIND_ICONS, PlainText } from "@/features/programs/components/program-views";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/family/programs">;

export default async function FamilyProgramsPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <FamilyPrograms searchParams={searchParams} />
    </Suspense>
  );
}

/** Programme des Kindes mit Beschreibung und Eltern-Materialien (nur freigeschaltete Module). */
async function FamilyPrograms({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const t = await getTranslations("family");
  const tp = await getTranslations("programs");
  const locale = await getLocale();
  const { child: childParam } = await searchParams;
  const children = await getChildren(locale);
  const child = pickChild(children, childParam);
  if (!child) {
    return (
      <>
        <PageHeader title={t("programs.title")} />
        <EmptyState
          icon={<HeartHandshake />}
          title={t("noChildrenTitle")}
          description={t("noChildrenText")}
          action={
            <Button asChild variant="primary" size="md">
              <Link href="/family/children">{t("linkTitle")}</Link>
            </Button>
          }
        />
      </>
    );
  }
  const [materials, descriptions] = await Promise.all([
    getParentMaterials(child.childId, locale),
    getProgramDescriptions(
      child.programs.map((p) => p.programId),
      locale,
    ),
  ]);
  const active = child.programs.filter((p) => p.modulesTotal === 0 || p.modulesCompleted < p.modulesTotal);
  const completed = child.programs.filter((p) => p.modulesTotal > 0 && p.modulesCompleted >= p.modulesTotal);
  const query = children.length > 1 ? `?child=${child.childId}` : "";

  const programList = (items: typeof child.programs) => (
    <ul className="flex flex-col gap-4">
      {items.map((p) => {
        const own = materials.filter((m) => m.programId === p.programId);
        const description = descriptions[p.programId];
        return (
          <li key={p.programId} className="flex flex-col gap-3">
            <ProgramProgress program={p} />
            {description ? <PlainText text={description} className="text-small" /> : null}
            <div className="flex flex-col gap-2">
              <h3 className="text-small font-semibold text-foreground">{t("programs.materialsTitle")}</h3>
              {own.length === 0 ? (
                <p className="text-small text-body">{t("programs.noMaterials")}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {own.map((m) => {
                    const Icon = KIND_ICONS[m.kind] ?? FileText;
                    return (
                      <li key={m.contentId}>
                        <Link
                          href={`/family/materials/${m.contentId}${query}`}
                          className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-card hover:border-accent"
                        >
                          <Icon aria-hidden className="size-5 shrink-0 text-foreground" />
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="font-medium text-foreground">{m.title ?? t("programs.untitled")}</span>
                            <span className="text-caption text-body">
                              {tp("module.number", { n: m.modulePosition })} ·{" "}
                              {m.moduleIsPlaceholder || !m.moduleTitle ? tp("module.placeholderTitle") : m.moduleTitle}{" "}
                              · {tp(`kind.${m.kind}`)}
                            </span>
                          </span>
                          <ChevronRight aria-hidden className="size-5 text-foreground" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("programs.title")} description={t("programs.subtitle", { name: child.name })} />
      <ChildPicker items={children} active={child.childId} basePath="/family/programs" />
      {child.programs.length === 0 ? (
        <EmptyState icon={<FileText />} title={t("programs.emptyTitle")} description={t("programs.emptyText")} />
      ) : (
        <>
          <section aria-labelledby="active-title" className="flex flex-col gap-3">
            <h2 id="active-title" className="flex items-center gap-2 text-h3">
              {t("programs.activeTitle")} <Badge tone="info">{active.length}</Badge>
            </h2>
            {active.length ? programList(active) : <p className="text-body">{t("programs.noneActive")}</p>}
          </section>
          {completed.length ? (
            <section aria-labelledby="completed-title" className="flex flex-col gap-3">
              <h2 id="completed-title" className="flex items-center gap-2 text-h3">
                {t("programs.completedTitle")} <Badge tone="success">{completed.length}</Badge>
              </h2>
              {programList(completed)}
            </section>
          ) : null}
        </>
      )}
      <Card className="text-small text-body">{t("programs.note")}</Card>
    </div>
  );
}
