import { Suspense } from "react";
import { FeedbackButton } from "@/features/feedback/components/feedback-button";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { BookOpen, CheckCircle2, Lock, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ProgramScene } from "@/components/illustrations/scenes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BookmarkButton } from "@/features/programs/components/learning-ui";
import { PlainText } from "@/features/programs/components/program-views";
import { currentModule, getProgram, isBookmarked } from "@/features/programs/queries";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/programs/[slug]">;

export default async function ProgramPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ProgramDetail params={params} />
    </Suspense>
  );
}

/** Programmdetails (Tafel 04 #3). */
async function ProgramDetail({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const t = await getTranslations("programs");
  const locale = await getLocale();
  const user = await appUser();
  const data = await getProgram(slug, locale);
  if (!data) notFound();
  const { program, modules } = data;
  const saved = await isBookmarked("program", program.id);
  const next = currentModule(modules);
  const preview = !program.mine && modules.some((m) => m.state !== "locked");
  const total = program.mine?.total ?? modules.length;
  const done = program.mine?.completed ?? 0;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <article className="flex flex-col gap-5">
      <div className="relative h-44 overflow-hidden rounded-lg border border-border shadow-card sm:h-56">
        <ProgramScene scene={program.scene} className="absolute inset-0" withSun={program.scene === "mountains"} />
      </div>
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-h1">{program.title}</h1>
        <BookmarkButton type="program" id={program.id} saved={saved} />
      </div>
      <ul className="flex flex-wrap gap-2" aria-label={t("facts")}>
        <li>
          <Badge tone="outline">
            <BookOpen aria-hidden />
            {t("moduleCount", { count: modules.length })}
          </Badge>
        </li>
        {program.mine?.className ? (
          <li>
            <Badge tone="outline">
              <Users aria-hidden />
              {program.mine.className}
            </Badge>
          </li>
        ) : null}
        <li>
          {program.mine ? (
            <Badge tone="success">
              <CheckCircle2 aria-hidden />
              {program.mine.className ? t("assignedBadge") : t("licensedBadge")}
            </Badge>
          ) : preview ? (
            <Badge tone="info">{t("previewBadge")}</Badge>
          ) : (
            <Badge>
              <Lock aria-hidden />
              {t("noAccessBadge")}
            </Badge>
          )}
        </li>
      </ul>

      {program.description ? (
        <PlainText text={program.description} />
      ) : (
        <p className="text-body">{t("descriptionPending")}</p>
      )}

      {program.mine ? (
        <Card className="flex flex-col gap-2">
          <p className="text-base font-medium text-foreground">{t("progressSummary", { percent, done, total })}</p>
          <Progress value={percent} label={t("progressLabel", { title: program.title })} />
        </Card>
      ) : null}

      {!program.mine && !preview ? (
        <Card muted className="flex flex-col gap-2">
          <p className="text-base text-foreground">
            {user.accountKind === "student" ? t("noAccessStudent") : t("noAccessAdult")}
          </p>
          {user.accountKind !== "student" ? (
            <Button variant="secondary" asChild className="self-start">
              <Link href="/licenses">{t("redeemLink")}</Link>
            </Button>
          ) : null}
        </Card>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        {next ? (
          <Button variant="accent" size="lg" asChild>
            <Link href={`/programs/${program.slug}/modules/${next.position}`}>
              {program.mine && done > 0 ? t("continue") : t("start")}
            </Link>
          </Button>
        ) : null}
        <Button variant="secondary" size="lg" asChild>
          <Link href={`/programs/${program.slug}/modules`}>{t("viewModules")}</Link>
        </Button>
      </div>
      <div>
        <FeedbackButton targetType="program" targetId={program.id} />
      </div>
    </article>
  );
}
