import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { BookOpen } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ModuleCard } from "@/components/learning/module-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/features/app/components/page-header";
import { currentModule, getProgram } from "@/features/programs/queries";

type Props = PageProps<"/[locale]/programs/[slug]/modules">;

export default async function ModulesPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Modules params={params} />
    </Suspense>
  );
}

/** Modulübersicht (Tafel 04 #4): Nummer, Titel, Medien, Status, Schloss. */
async function Modules({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const t = await getTranslations("programs");
  const format = await getFormatter();
  const locale = await getLocale();
  const data = await getProgram(slug, locale);
  if (!data) notFound();
  const { program, modules } = data;
  const done = modules.filter((m) => m.state === "completed").length;
  const current = currentModule(modules);
  const labels = { video: t("kind.video"), audio: t("kind.audio"), workbook: t("kind.workbook") };

  return (
    <>
      <PageHeader title={program.title} description={t("modulesDone", { done, total: modules.length })} />
      {modules.length > 0 ? (
        <Progress
          className="mb-5"
          value={modules.length ? Math.round((done / modules.length) * 100) : 0}
          label={t("progressLabel", { title: program.title })}
        />
      ) : null}
      {modules.length === 0 ? (
        <EmptyState icon={<BookOpen />} title={t("noModulesTitle")} description={t("noModulesText")} />
      ) : (
        <ol className="flex flex-col gap-3">
          {modules.map((m) => {
            const title = m.title ?? t("module.placeholderTitle");
            const status =
              m.state === "locked"
                ? m.availableFrom
                  ? t("module.lockedUntil", {
                      date: format.dateTime(new Date(m.availableFrom), { dateStyle: "medium" }),
                    })
                  : t("module.locked")
                : t(`moduleState.${m.state}`);
            const card = (
              <ModuleCard
                number={m.position}
                title={title}
                status={m.state}
                media={m.media}
                current={current?.id === m.id}
                labels={{ ...labels, status }}
              />
            );
            return (
              <li key={m.id}>
                {m.state === "locked" ? (
                  <div>
                    {card}
                    <p className="mt-1 pl-1 text-caption text-muted" aria-hidden>
                      {status}
                    </p>
                  </div>
                ) : (
                  <Link
                    href={`/programs/${program.slug}/modules/${m.position}`}
                    className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {card}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
