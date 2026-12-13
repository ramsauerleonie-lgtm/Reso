import { BookOpen, Clock, Sparkles, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress-ring";
import { currentModule, getLearningStats, getProgram, getPrograms } from "@/features/programs/queries";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function TodayPage() {
  const t = await getTranslations("app");
  const user = await appUser();
  const supabase = await createSupabaseServerClient();
  const { data: memberships } = await supabase
    .from("class_memberships")
    .select("id, status, classes(name)")
    .eq("student_id", user.id)
    .in("status", ["pending", "active"]);

  const locale = await getLocale();
  const [programs, stats] = await Promise.all([getPrograms(locale), getLearningStats()]);
  const mine = programs.filter((p) => p.mine);
  // Aktuelles Modul des ersten zugewiesenen Programms („Heute zugewiesen“, Tafel 03 #1).
  const first = mine[0] ? await getProgram(mine[0].slug, locale) : null;
  const current = first ? currentModule(first.modules) : null;

  const name = user.displayName ?? user.username;
  return (
    <>
      <PageHeader title={name ? t("greeting", { name }) : t("greetingAnonymous")} />
      {user.isDemo ? <Card className="mb-4 text-small text-body">{t("demoBanner")}</Card> : null}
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
