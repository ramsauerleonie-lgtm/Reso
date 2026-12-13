import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { EditSchoolForm } from "@/features/admin/components/admin-forms";
import { SchoolCommunicationForm } from "@/features/community/components/group-forms";
import { LicenseStateBadge } from "@/features/licenses/components/license-ui";
import { getLicenses, productTitle } from "@/features/licenses/queries";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Props = PageProps<"/[locale]/admin/schools/[schoolId]">;

export default async function AdminSchoolPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <SchoolDetail params={params} />
    </Suspense>
  );
}

async function SchoolDetail({ params }: Pick<Props, "params">) {
  await appUser();
  const { schoolId } = await params;
  if (!z.uuid().safeParse(schoolId).success) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: school } = await supabase
    .from("schools")
    .select(
      "id, name, country, city, school_type, contact_name, contact_email, is_demo, archived_at, community_enabled, messaging_enabled, student_direct_messages_enabled",
    )
    .eq("id", schoolId)
    .maybeSingle();
  if (!school) notFound();
  const [{ data: teachers }, { data: classes }, licenses] = await Promise.all([
    supabase
      .from("school_memberships")
      .select("user_id, profiles(display_name)")
      .eq("school_id", schoolId)
      .eq("member_role", "teacher")
      .eq("status", "active"),
    supabase.from("classes").select("id, name, school_year, archived_at").eq("school_id", schoolId).order("name"),
    getLicenses({ schoolId }),
  ]);
  const t = await getTranslations("admin");
  const locale = await getLocale();
  const format = await getFormatter();
  return (
    <>
      <PageHeader
        title={school.name}
        description={[school.city, school.country].filter(Boolean).join(" · ")}
        action={school.is_demo ? <Badge>DEMO</Badge> : undefined}
      />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <EditSchoolForm
          schoolId={school.id}
          archived={school.archived_at !== null}
          values={{
            name: school.name,
            country: school.country ?? "",
            city: school.city ?? "",
            schoolType: school.school_type ?? "",
            contactName: school.contact_name ?? "",
            contactEmail: school.contact_email ?? "",
          }}
        />
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3">
            <h2 className="text-h3">{t("communicationTitle")}</h2>
            <p className="text-small text-body">{t("communicationText")}</p>
            <SchoolCommunicationForm
              schoolId={school.id}
              community={school.community_enabled}
              messaging={school.messaging_enabled}
              studentDirect={school.student_direct_messages_enabled}
            />
          </Card>
          <section aria-labelledby="school-teachers">
            <h2 id="school-teachers" className="mb-3 text-h3">
              {t("teachersTitle", { count: teachers?.length ?? 0 })}
            </h2>
            {(teachers ?? []).length === 0 ? (
              <p className="text-small text-muted">{t("noTeachers")}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {teachers!.map((m) => (
                  <li key={m.user_id}>
                    <Badge tone="outline">{m.profiles?.display_name ?? "–"}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/admin/users"
              className="mt-3 inline-block text-small font-medium text-foreground underline underline-offset-4"
            >
              {t("inviteTeachers")}
            </Link>
          </section>
          <section aria-labelledby="school-classes">
            <h2 id="school-classes" className="mb-3 text-h3">
              {t("classesTitle", { count: classes?.length ?? 0 })}
            </h2>
            {(classes ?? []).length === 0 ? (
              <p className="text-small text-muted">{t("noClasses")}</p>
            ) : (
              <ul className="flex flex-col gap-1 text-small">
                {classes!.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-2 border-b border-border py-2 last:border-0"
                  >
                    <span className="text-foreground">{[c.name, c.school_year].filter(Boolean).join(" · ")}</span>
                    {c.archived_at ? <Badge tone="neutral">{t("archived")}</Badge> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="school-licenses">
            <h2 id="school-licenses" className="mb-3 text-h3">
              {t("licensesTitle", { count: licenses.length })}
            </h2>
            {licenses.length === 0 ? (
              <p className="text-small text-muted">{t("noLicenses")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {licenses.map((l) => (
                  <li key={l.id}>
                    <Link
                      href={`/admin/licenses/${l.id}`}
                      className="block rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Card className="flex flex-wrap items-center justify-between gap-2 hover:border-accent">
                        <span className="font-medium text-foreground">{productTitle(l.productTitle, locale)}</span>
                        <span className="flex items-center gap-2 text-small text-body">
                          {format.dateTime(new Date(l.endsAt), { dateStyle: "medium" })}
                          <LicenseStateBadge state={l.state} />
                        </span>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
