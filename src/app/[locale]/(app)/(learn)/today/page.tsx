import { Clock, Sparkles, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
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
        <EmptyState icon={<Sparkles />} title={t("today.emptyTitle")} description={t("today.emptyText")} />
      </div>
    </>
  );
}
