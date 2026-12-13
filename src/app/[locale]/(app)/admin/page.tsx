import { School } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { CreateSchoolForm } from "@/features/admin/components/admin-forms";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminOverviewPage() {
  const t = await getTranslations("admin");
  await appUser();
  const supabase = await createSupabaseServerClient();
  const { data: schools } = await supabase.from("schools").select("id, name, country, is_demo").order("name").limit(200);
  return (
    <>
      <PageHeader title={t("title")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <section aria-labelledby="schools">
          <h2 id="schools" className="mb-3 text-h3">
            {t("schoolsTitle")}
          </h2>
          {(schools ?? []).length === 0 ? (
            <EmptyState icon={<School />} title={t("noSchools")} />
          ) : (
            <ul className="flex flex-col gap-3">
              {schools!.map((s) => (
                <li key={s.id}>
                  <Card className="flex items-center justify-between gap-4">
                    <span className="font-semibold text-foreground">{s.name}</span>
                    <span className="flex items-center gap-2 text-small text-body">
                      {s.country}
                      {s.is_demo ? <Badge>DEMO</Badge> : null}
                    </span>
                  </Card>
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
