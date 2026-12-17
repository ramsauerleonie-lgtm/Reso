import { dayPart } from "@/lib/day-part";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { UpcomingHints } from "@/features/events/components/reminders";
import {
  BookOpen,
  Clock,
  FolderKanban,
  KeyRound,
  MessageCircle,
  MessagesSquare,
  Sparkles,
  Users,
  UsersRound,
} from "lucide-react";
import { connection } from "next/server";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress-ring";
import { currentModule, getLearningStats, getProgram, getPrograms } from "@/features/programs/queries";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { getCheckins } from "@/features/growth/queries";
import { addDays, berlinDate } from "@/features/growth/schemas";
import { getMyLicenses } from "@/features/licenses/queries";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function TodayPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <TodayContent />
    </Suspense>
  );
}

async function TodayContent() {
  const t = await getTranslations("app");
  const user = await appUser();
  const supabase = await createSupabaseServerClient();
  const { data: memberships } = await supabase
    .from("class_memberships")
    .select("id, status, classes(name)")
    .eq("student_id", user.id)
    .in("status", ["pending", "active"]);

  const locale = await getLocale();
  await connection();
  const today = berlinDate(new Date());
  const isPrivate = user.roles.includes("private") && user.accountKind === "adult";
  const [programs, stats, recent, licenses] = await Promise.all([
    getPrograms(locale),
    getLearningStats(),
    getCheckins(`${addDays(today, -1)}T00:00:00Z`),
    isPrivate ? getMyLicenses(user.id) : Promise.resolve([]),
  ]);
  const format = await getFormatter();
  const activeLicenses = licenses.filter((l) => l.state === "active");
  const nextEnd = activeLicenses.map((l) => l.endsAt).sort()[0];
  const todaysCheckin = recent.find((c) => berlinDate(new Date(c.createdAt)) === today);
  const mine = programs.filter((p) => p.mine);
  // Aktuelles Modul des ersten zugewiesenen Programms („Heute zugewiesen“, Tafel 03 #1).
  const first = mine[0] ? await getProgram(mine[0].slug, locale) : null;
  const current = first ? currentModule(first.modules) : null;

  const name = user.displayName ?? user.username;
  return (
    <>
      <PageHeader
        title={name ? t("greeting", { name, part: dayPart() }) : t("greetingAnonymous", { part: dayPart() })}
      />
      {user.isDemo && !user.isShowcase ? <Card className="mb-4 text-small text-body">{t("demoBanner")}</Card> : null}
      <UpcomingHints />
      <div className="flex flex-col gap-3">
        {(memberships ?? []).map((m) =>
          m.status === "pending" ? (
            <Card key={m.id} className="flex items-start gap-4">
              <IconTile tone="gold">
                <Clock />
              </IconTile>
              <div className="flex flex-col gap-0.5">
                <h2 className="text-base font-semibold text-foreground">{t("today.pendingTitle")}</h2>
                <p className="text-small text-body">{t("today.pendingText", { className: m.classes?.name ?? "" })}</p>
              </div>
            </Card>
          ) : (
            <Card key={m.id} className="flex items-center gap-4">
              <IconTile tone="sky">
                <Users />
              </IconTile>
              <p className="text-base text-foreground">
                {t("today.classActive", { className: m.classes?.name ?? "" })}
              </p>
            </Card>
          ),
        )}
        {isPrivate ? (
          <Card className="flex flex-col gap-3">
            <div className="flex items-start gap-4">
              <IconTile tone="gold">
                <KeyRound />
              </IconTile>
              <div className="flex min-w-0 flex-col gap-0.5">
                <h2 className="text-base font-semibold text-foreground">{t("today.licensesTitle")}</h2>
                <p className="text-small text-body">
                  {activeLicenses.length
                    ? t("today.licensesActive", {
                        count: activeLicenses.length,
                        date: format.dateTime(new Date(nextEnd!), { dateStyle: "medium" }),
                      })
                    : t("today.licensesNone")}
                </p>
              </div>
            </div>
            <Button variant={activeLicenses.length ? "secondary" : "primary"} asChild>
              <Link href="/licenses">{t("today.licensesOpen")}</Link>
            </Button>
          </Card>
        ) : null}
        {stats && mine.length > 0 ? (
          <Card className="flex flex-col items-center gap-2 text-center">
            <ProgressRing
              value={stats.weekPercent}
              label={t("today.ringLabel")}
              caption={t("today.ringCaption")}
              size={168}
            />
            <p className="text-small text-body">
              {t("today.ringText", { done: stats.weekCompleted, goal: stats.goal })}
            </p>
          </Card>
        ) : null}
        <Card className="flex flex-col gap-3">
          <div className="flex items-start gap-4">
            <IconTile tone="gold">
              <MessageCircle />
            </IconTile>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="text-base font-semibold text-foreground">{t("today.checkinTitle")}</h2>
              <p className="text-small text-body">{todaysCheckin ? t("today.checkinDone") : t("today.checkinText")}</p>
            </div>
          </div>
          {todaysCheckin ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" asChild>
                <Link href={`/progress/entries/${todaysCheckin.id}`}>{t("today.checkinView")}</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/checkin">{t("today.checkinAgain")}</Link>
              </Button>
            </div>
          ) : (
            <Button variant="primary" asChild>
              <Link href="/checkin">{t("today.checkinStart")}</Link>
            </Button>
          )}
        </Card>
        {(memberships ?? []).some((m) => m.status === "active") ? (
          <Card className="flex flex-col gap-3">
            <div className="flex items-start gap-4">
              <IconTile tone="green">
                <UsersRound />
              </IconTile>
              <div className="flex flex-col gap-0.5">
                <h2 className="text-base font-semibold text-foreground">{t("today.communityTitle")}</h2>
                <p className="text-small text-body">{t("today.communityText")}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" asChild>
                <Link href="/community">
                  <UsersRound aria-hidden />
                  {t("today.communityOpen")}
                </Link>
              </Button>
              <Button variant="secondary" asChild>
                <Link href="/messages">
                  <MessagesSquare aria-hidden />
                  {t("today.messagesOpen")}
                </Link>
              </Button>
              <Button variant="secondary" asChild className="col-span-2">
                <Link href="/projects">
                  <FolderKanban aria-hidden />
                  {t("today.projectsOpen")}
                </Link>
              </Button>
            </div>
          </Card>
        ) : null}
        {first && current ? (
          <Card className="flex flex-col gap-3">
            <div className="flex items-start gap-4">
              <IconTile tone="navy">
                <BookOpen />
              </IconTile>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-small text-muted">{t("today.assigned")}</p>
                <h2 className="text-base font-semibold text-foreground">
                  {t("today.moduleLine", {
                    n: current.position,
                    title: current.title ?? t("today.titlePending"),
                  })}
                </h2>
                <p className="text-small text-body">{first.program.title}</p>
              </div>
            </div>
            <Button variant="accent" asChild>
              <Link href={`/programs/${first.program.slug}/modules/${current.position}`}>{t("today.continue")}</Link>
            </Button>
          </Card>
        ) : (
          <EmptyState icon={<Sparkles />} title={t("today.emptyTitle")} description={t("today.emptyText")} />
        )}
      </div>
    </>
  );
}
