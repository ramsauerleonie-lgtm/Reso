import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { NoPermission } from "@/features/admin/components/no-permission";
import { AccountAccess, RoleManager } from "@/features/admin/components/user-admin";
import { getMyPermissions, getUserDetail } from "@/features/admin/queries";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Props = PageProps<"/[locale]/admin/users/[userId]">;

export default async function AdminUserPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminUser params={params} />
    </Suspense>
  );
}

/** Stammdaten, Rollen, Zugehörigkeiten – keine privaten Inhalte, kein „Als Benutzer anmelden“. */
async function AdminUser({ params }: Pick<Props, "params">) {
  await appUser();
  const { userId } = await params;
  if (!z.guid().safeParse(userId).success) notFound();
  const perms = await getMyPermissions();
  if (!perms.has("users.read")) return <NoPermission />;
  const user = await getUserDetail(userId);
  if (!user) notFound();
  const t = await getTranslations("adminUsers");
  const format = await getFormatter();
  const canManage = perms.has("users.manage_roles");
  const supabase = await createSupabaseServerClient();
  const { data: schools } = canManage
    ? await supabase.from("schools").select("id, name").is("archived_at", null).order("name")
    : { data: [] };
  const facts: [string, string][] = [
    [t("detail.kind"), t(`kinds.${user.account_kind}`)],
    ...(user.username ? ([[t("detail.username"), `@${user.username}`]] as [string, string][]) : []),
    ...(user.email ? ([[t("detail.email"), user.email]] as [string, string][]) : []),
    [t("detail.locale"), user.locale?.toUpperCase() ?? "–"],
    [t("detail.created"), format.dateTime(new Date(user.created_at), { dateStyle: "medium" })],
    [t("detail.parentLinks"), String(user.parent_links)],
    [t("detail.licenses"), String(user.licenses)],
  ];
  return (
    <>
      <BackLink href="/admin/users" label={t("back")} />
      <PageHeader
        title={user.display_name ?? user.username ?? "–"}
        action={
          <div className="flex gap-2">
            {user.is_demo ? <Badge>DEMO</Badge> : null}
            {user.access_disabled_at ? <Badge tone="danger">{t("disabled")}</Badge> : null}
          </div>
        }
      />
      <p className="mb-6 max-w-2xl text-small text-muted">{t("privacyNote")}</p>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3">
            <h2 className="text-h3">{t("detail.title")}</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-small">
              {facts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted">{k}</dt>
                  <dd className="break-all text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="text-h3">{t("detail.memberships")}</h2>
            {user.schools.length === 0 && user.classes.length === 0 ? (
              <p className="text-small text-muted">{t("detail.noMemberships")}</p>
            ) : (
              <ul className="flex flex-col gap-1 text-small text-body">
                {user.schools.map((s) => (
                  <li key={`s-${s.name}-${s.role}`}>
                    {s.name} · {t(`memberRoles.${s.role as "teacher" | "student"}`)} ·{" "}
                    {t(`statuses.${s.status as "active" | "pending" | "rejected" | "removed"}`)}
                  </li>
                ))}
                {user.classes.map((c) => (
                  <li key={`c-${c.school}-${c.name}`}>
                    {t("detail.class", { name: c.name, school: c.school })} ·{" "}
                    {t(`statuses.${c.status as "active" | "pending" | "rejected" | "removed"}`)}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <RoleManager
            userId={user.id}
            roles={user.roles}
            schools={schools ?? []}
            canManage={canManage}
            isSelf={user.is_self}
            isStudent={user.account_kind === "student"}
          />
          {canManage && !user.is_self ? (
            <AccountAccess userId={user.id} disabled={Boolean(user.access_disabled_at)} />
          ) : null}
        </div>
      </div>
    </>
  );
}
