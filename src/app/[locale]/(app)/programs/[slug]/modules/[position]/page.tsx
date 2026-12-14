import { Suspense } from "react";
import { FeedbackButton } from "@/features/feedback/components/feedback-button";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Lock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StepProgress } from "@/components/ui/progress";
import { BookmarkButton, ModuleNote } from "@/features/programs/components/learning-ui";
import { BulletList, ContentRow, PlainText } from "@/features/programs/components/program-views";
import { getModule, isBookmarked, nextContent } from "@/features/programs/queries";

type Props = PageProps<"/[locale]/programs/[slug]/modules/[position]">;

export default async function ModulePage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ModuleView params={params} />
    </Suspense>
  );
}

/** Modulübersicht (Tafel 05 #1): Inhalte, nächster Schritt, Lernziele, Reflexionsfragen, Notiz. */
async function ModuleView({ params }: Pick<Props, "params">) {
  const { slug, position } = await params;
  const n = Number.parseInt(position, 10);
  if (!Number.isInteger(n) || n < 1 || n > 100) notFound();
  const t = await getTranslations("programs");
  const format = await getFormatter();
  const locale = await getLocale();
  const data = await getModule(slug, n, locale);
  if (!data) notFound();
  const { program, module, contents, note } = data;
  const base = `/programs/${program.slug}/modules/${module.position}`;
  const title = module.title ?? t("module.placeholderTitle");
  const heading = (
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <Link
          href={`/programs/${program.slug}/modules`}
          className="text-small text-body underline-offset-4 hover:underline"
        >
          {program.title}
        </Link>
        <p className="text-small font-medium text-muted">{t("module.number", { n: module.position })}</p>
        <h1 className="text-h1">{title}</h1>
      </div>
      {module.state !== "locked" ? (
        <BookmarkButton type="module" id={module.id} saved={await isBookmarked("module", module.id)} />
      ) : null}
    </div>
  );

  if (module.state === "locked") {
    return (
      <>
        {heading}
        <EmptyState
          className="mt-6"
          icon={<Lock />}
          title={t("module.lockedTitle")}
          description={
            module.availableFrom
              ? t("module.lockedUntil", {
                  date: format.dateTime(new Date(module.availableFrom), { dateStyle: "long" }),
                })
              : t("module.lockedText")
          }
        />
      </>
    );
  }

  const learner = contents.filter((c) => c.audience === "learner");
  const teacher = contents.filter((c) => c.audience === "teacher");
  const required = learner.filter((c) => c.isRequired);
  const doneCount = required.filter((c) => c.status === "completed").length;
  const next = program.mine ? nextContent(contents) : null;

  return (
    <div className="flex flex-col gap-6">
      {heading}
      {required.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-small text-body">{t("module.doneOf", { done: doneCount, total: required.length })}</p>
          <StepProgress
            className="max-w-none"
            total={required.length}
            current={Math.min(doneCount + 1, required.length)}
            label={t("module.doneOf", { done: doneCount, total: required.length })}
          />
        </div>
      ) : null}

      {module.description ? <p className="text-lead text-body">{module.description}</p> : null}
      {module.intro ? <PlainText text={module.intro} /> : null}

      <section className="flex flex-col gap-3" aria-labelledby="contents-title">
        <h2 id="contents-title" className="text-h3">
          {t("module.contents")}
        </h2>
        {learner.length === 0 ? (
          <p className="text-body">{t("module.contentPending")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {learner.map((c) => (
              <li key={c.id}>
                <ContentRow content={c} href={`${base}/${c.id}`} isNext={next?.id === c.id} />
              </li>
            ))}
          </ul>
        )}
        {next ? (
          <Button variant="accent" size="lg" asChild>
            <Link href={`${base}/${next.id}`}>{t("startNext", { kind: t(`kind.${next.kind}`) })}</Link>
          </Button>
        ) : null}
      </section>

      {teacher.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="teacher-title">
          <h2 id="teacher-title" className="text-h3">
            {t("module.teacherMaterials")}
          </h2>
          <ul className="flex flex-col gap-3">
            {teacher.map((c) => (
              <li key={c.id}>
                <ContentRow content={c} href={`${base}/${c.id}`} isNext={false} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <BulletList title={t("module.goals")} items={module.learningGoals} />

      {module.reflectionQuestions.length > 0 ? (
        <Card className="flex flex-col gap-2">
          <h2 className="text-h3">{t("module.reflection")}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-base text-body">
            {module.reflectionQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
          <p className="text-caption text-muted">{t("module.reflectionHint")}</p>
        </Card>
      ) : null}

      <section id="notes" className="scroll-mt-24">
        <ModuleNote moduleId={module.id} initial={note} />
      </section>
      <div>
        <FeedbackButton targetType="module" targetId={module.id} />
      </div>
    </div>
  );
}
