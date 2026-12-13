import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { JoinCodePanel, JoinRequestActions, StudentCodeButtons } from "@/features/classes/components/class-forms";
import { getClassDetail } from "@/features/classes/queries";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/teach/classes/[classId]">;

export default async function ClassDetailPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ClassDetail params={params} />
    </Suspense>
  );
}

async function ClassDetail({ params }: { params: Props["params"] }) {
  await appUser();
  const { classId } = await params;
  if (!z.uuid().safeParse(classId).success) notFound();
  const detail = await getClassDetail(classId);
  if (!detail) notFound();
  const t = await getTranslations("teach.class");
  return (
    <>
      <PageHeader title={detail.name} description={detail.schoolName} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="flex flex-col gap-6">
          <section aria-labelledby="requests">
            <h2 id="requests" className="mb-3 text-h3">
              {t("requestsTitle")}
            </h2>
            {detail.pending.length === 0 ? (
              <p className="text-small text-muted">{t("noRequests")}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {detail.pending.map((p) => (
                  <li key={p.membershipId}>
                    <Card className="flex flex-wrap items-center gap-4">
                      <Avatar name={p.name} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground">{p.name}</p>
                        <p className="text-small text-body">@{p.username}</p>
                      </div>
                      <JoinRequestActions membershipId={p.membershipId} name={p.name} />
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="students">
            <h2 id="students" className="mb-3 text-h3">
              {t("studentsTitle")}
            </h2>
            {detail.students.length === 0 ? (
              <p className="text-small text-muted">{t("noStudents")}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {detail.students.map((s) => (
                  <li key={s.membershipId}>
                    <Card className="flex flex-col gap-3">
                      <div className="flex items-center gap-4">
                        <Avatar name={s.name} />
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{s.name}</p>
                          <p className="text-small text-body">@{s.username}</p>
                        </div>
                      </div>
                      <StudentCodeButtons studentId={s.studentId} name={s.name} />
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <JoinCodePanel classId={detail.id} active={detail.activeCode} />
      </div>
    </>
  );
}
