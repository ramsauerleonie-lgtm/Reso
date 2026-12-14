import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ChevronRight, School } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { CreateSchoolForm } from "@/features/admin/components/admin-forms";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminSchoolsPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <AdminSchoolsContent />
    </Suspense>
  );
}

async function AdminSchoolsContent() {
  const t = await getTranslations("admin");
  await appUser();
  const supabase = await createSupabaseServerClient();
  const { data: schools } = await supabase
    .from("schools")
    .select("id, name, country, city, school_type, is_demo, archived_at")
    .order("name")
    .limit(500);
  return (
    <>
      <PageHeader title={t("schoolsTitle")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <section aria-label={t("schoolsTitle")}>
          {(schools ?? []).length === 0 ? (
            <EmptyState icon={<School />} title={t("noSchools")} />
          ) : (
            <ul className="flex flex-col gap-3">
              {schools!.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/admin/schools/${s.id}`}
                    className="flex items-center gap-4 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="font-semibold text-foreground">{s.name}</span>
                      <span className="text-small text-body">
                        {[s.city, s.country, s.school_type ? t(`schoolTypes.${s.school_type}` as never) : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {s.is_demo ? <Badge>DEMO</Badge> : null}
                    {s.archived_at ? <Badge tone="neutral">{t("inactive")}</Badge> : null}
                    <ChevronRight aria-hidden className="size-5 text-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <CreateSchoolForm />
      </div>
    </>
  );
}
