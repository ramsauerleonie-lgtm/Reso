import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/features/app/components/page-header";
import { CreateInvitationForm } from "@/features/admin/components/admin-forms";
import { NoPermission } from "@/features/admin/components/no-permission";
import { UserSearch } from "@/features/admin/components/user-admin";
import { getMyPermissions, searchUsers } from "@/features/admin/queries";
import { appUser } from "@/lib/auth/session";
import { DB_ROLE_KEYS, type DbRoleKey } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Props = PageProps<"/[locale]/admin/users">;

export default async function AdminUsersPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminUsers searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminUsers({ searchParams }: Pick<Props, "searchParams">) {
  await appUser();
  const tn = await getTranslations("nav");
  const t = await getTranslations("adminUsers");
  const tr = await getTranslations("app.profile.roleNames");
  const perms = await getMyPermissions();
  if (!perms.has("users.read")) {
    return (
      <>
        <PageHeader title={tn("users")} />
        <NoPermission />
      </>
    );
  }
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 120) : "";
  const roleParam = typeof sp.role === "string" ? sp.role : "";
  const role = (DB_ROLE_KEYS as readonly string[]).includes(roleParam) ? roleParam : "";
  const searched = Boolean(q || role);
  const supabase = await createSupabaseServerClient();
  const [users, { data: schools }] = await Promise.all([
    searched ? searchUsers(q || null, role || null) : Promise.resolve([]),
    supabase.from("schools").select("id, name").is("archived_at", null).order("name"),
  ]);
  return (
    <>
      <PageHeader title={tn("users")} description={t("intro")} />
      <div className="grid gap-8 xl:grid-cols-[1fr_24rem] xl:items-start">
        <section aria-labelledby="user-search" className="flex flex-col gap-4">
          <h2 id="user-search" className="sr-only">
            {t("searchTitle")}
          </h2>
          <UserSearch query={q} role={role} />
          {!searched ? (
            <p className="text-small text-muted">{t("searchPrompt")}</p>
          ) : users.length === 0 ? (
            <p className="text-small text-muted">{t("noResults")}</p>
          ) : (
            <ul
              aria-label={t("results", { count: users.length })}
              className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface"
            >
              {users.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="block truncate text-small font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {u.displayName ?? u.username ?? "–"}
                    </Link>
                    <p className="truncate text-caption text-muted">
                      {[
                        u.username ? `@${u.username}` : null,
                        u.roles.map((r) => tr(r as DbRoleKey)).join(", ") || t("noRole"),
                        u.schools.join(", ") || null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {u.isDemo ? <Badge>DEMO</Badge> : null}
                  {u.accessDisabled ? <Badge tone="danger">{t("disabled")}</Badge> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
        {perms.has("users.invite") || perms.has("users.manage_roles") ? (
          <CreateInvitationForm schools={schools ?? []} />
        ) : null}
      </div>
    </>
  );
}
