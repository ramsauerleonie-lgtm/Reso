import { dayPart } from "@/lib/day-part";
import { Suspense } from "react";
import { BarChart3, BookOpen, HeartHandshake, Lightbulb, MessagesSquare, UsersRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { ChildPicker, ProgramProgress } from "@/features/family/components/family-ui";
import { WeeklyChart } from "@/features/family/components/weekly-chart";
import { getChildProgress, getChildren, getFamilyImpulse } from "@/features/family/queries";
import { pickChild } from "@/features/family/schemas";
import { PlainText } from "@/features/programs/components/program-views";
import { appUser } from "@/lib/auth/session";

export default async function FamilyHomePage({ searchParams }: PageProps<"/[locale]/family">) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <FamilyHome searchParams={searchParams} />
    </Suspense>
  );
}

/** Eltern-Start (Master-Prompt §30): Begrüßung, Kind, Lernstand, Programme, Woche, Impuls. */
async function FamilyHome({ searchParams }: Pick<PageProps<"/[locale]/family">, "searchParams">) {
  const user = await appUser();
  const t = await getTranslations();
  const locale = await getLocale();
  const { child: childParam } = await searchParams;
  const [children, impulse] = await Promise.all([getChildren(locale), getFamilyImpulse(locale)]);
  const child = pickChild(children, childParam);
  const progress = child ? await getChildProgress(child.childId, {}, locale) : null;
  const weeks = progress?.weeks.slice(-4) ?? [];
  const thisWeek = weeks.at(-1)?.completed ?? 0;
  const name = user.displayName;
  const query = child && children.length > 1 ? `?child=${child.childId}` : "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={name ? t("app.greeting", { name, part: dayPart() }) : t("app.greetingAnonymous", { part: dayPart() })}
      />
      {user.isDemo && !user.isShowcase ? <Card className="text-small text-body">{t("app.demoBanner")}</Card> : null}
      {!child ? (
        <EmptyState
          icon={<HeartHandshake />}
          title={t("family.noChildrenTitle")}
          description={t("family.noChildrenText")}
          action={
            <Button asChild variant="primary" size="md">
              <Link href="/family/children">{t("family.linkTitle")}</Link>
            </Button>
          }
        />
      ) : (
        <>
          <ChildPicker items={children} active={child.childId} basePath="/family" />
          <Card className="flex items-center gap-4">
            <Avatar name={child.name} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-semibold text-foreground">{child.name}</p>
              <p className="text-small text-body">
                {child.classes.length
                  ? child.classes.map((c) => `${c.name} · ${c.school}`).join(", ")
                  : t("family.noClass")}
              </p>
            </div>
          </Card>

          <section aria-labelledby="week-title" className="flex flex-col gap-3">
            <h2 id="week-title" className="text-h3">
              {t("family.home.weekTitle")}
            </h2>
            <Card className="flex flex-col gap-3">
              <p className="text-body">{t("family.home.weekText", { name: child.name, count: thisWeek })}</p>
              {weeks.length ? <WeeklyChart weeks={weeks} childName={child.name} /> : null}
            </Card>
          </section>

          <section aria-labelledby="programs-title" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id="programs-title" className="text-h3">
                {t("family.home.programsTitle")}
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/family/progress${query}`}>
                  <BarChart3 aria-hidden />
                  {t("family.home.toProgress")}
                </Link>
              </Button>
            </div>
            {child.programs.length === 0 ? (
              <p className="text-body">{t("family.noPrograms")}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {child.programs.map((p) => (
                  <li key={p.programId}>
                    <ProgramProgress program={p} />
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="secondary" className="self-start">
              <Link href={`/family/programs${query}`}>
                <BookOpen aria-hidden />
                {t("family.home.toMaterials")}
              </Link>
            </Button>
          </section>
          <p className="text-small text-muted">{t("family.privacyNote")}</p>
        </>
      )}

      <Card className="flex flex-col gap-3">
        <div className="flex items-start gap-4">
          <IconTile tone="gold">
            <Lightbulb />
          </IconTile>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-base font-semibold text-foreground">{t("family.impulse.title")}</h2>
            {impulse ? (
              <>
                <p className="font-medium text-foreground">{impulse.title}</p>
                <PlainText text={impulse.body} className="text-small text-body" />
              </>
            ) : (
              <>
                <Badge tone="outline" className="self-start">
                  {t("family.impulse.placeholderBadge")}
                </Badge>
                <p className="text-small text-body">{t("family.impulse.placeholderText")}</p>
              </>
            )}
          </div>
        </div>
      </Card>

      <nav aria-label={t("family.communityLabel")} className="grid gap-3 sm:grid-cols-2">
        <Button asChild variant="secondary" size="lg">
          <Link href="/messages">
            <MessagesSquare aria-hidden />
            {t("family.messagesLink")}
          </Link>
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link href="/community">
            <UsersRound aria-hidden />
            {t("family.communityLink")}
          </Link>
        </Button>
      </nav>
    </div>
  );
}
