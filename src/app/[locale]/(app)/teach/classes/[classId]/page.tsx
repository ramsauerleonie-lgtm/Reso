import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { FileUp, FolderKanban, KeyRound, Lightbulb, Package, UserCheck, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import {
  ArchiveClassButton,
  ClassSettingsForm,
  DeleteClassForm,
  JoinCodePanel,
  JoinRequestActions,
  TransferClassForm,
} from "@/features/classes/components/class-forms";
import { ClassTabs, CLASS_TABS, type ClassTab } from "@/features/classes/components/class-tabs";
import {
  getClassBase,
  getClassImports,
  getClassOverview,
  getClassProducts,
  getMoveTargets,
  getStudents,
} from "@/features/classes/queries";
import { ClassProductToggles } from "@/features/licenses/components/license-ui";
import { AddStudentForm } from "@/features/students/components/add-student-form";
import { StudentList } from "@/features/students/components/student-list";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/teach/classes/[classId]">;

export default async function ClassDetailPage({ params, searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ClassDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ClassDetail({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const user = await appUser();
  const { classId } = await params;
  const { tab: rawTab } = await searchParams;
  if (!z.guid().safeParse(classId).success) notFound();
  const base = await getClassBase(classId, user.id);
  if (!base) notFound();
  const tab: ClassTab = CLASS_TABS.includes(rawTab as ClassTab) ? (rawTab as ClassTab) : "overview";
  const t = await getTranslations("teach");
  const subtitle = [base.schoolName, base.schoolYear, base.gradeLabel && t("classes.grade", { grade: base.gradeLabel })]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <PageHeader
        title={base.name}
        description={subtitle}
        action={base.archived ? <Badge tone="neutral">{t("classes.archivedBadge")}</Badge> : undefined}
      />
      <ClassTabs classId={classId} active={tab} />
      <div className="mt-6">
        {tab === "overview" ? (
          <OverviewTab classId={classId} archived={base.archived} teachers={base.teachers} />
        ) : null}
        {tab === "students" ? (
          <StudentsTab classId={classId} userId={user.id} schoolId={base.schoolId} archived={base.archived} />
        ) : null}
        {tab === "access" ? <AccessTab classId={classId} archived={base.archived} /> : null}
        {tab === "products" ? <ProductsTab classId={classId} archived={base.archived} /> : null}
        {tab === "settings" ? (
          <SettingsTab classId={classId} base={base} canDelete={base.isOwner || user.roles.includes("admin")} />
        ) : null}
      </div>
    </>
  );
}

async function OverviewTab({
  classId,
  archived,
  teachers,
}: {
  classId: string;
  archived: boolean;
  teachers: { id: string; name: string; isOwner: boolean }[];
}) {
  const t = await getTranslations("teach");
  const overview = await getClassOverview(classId);
  const stats = [
    { icon: <Users />, value: overview.activeCount, label: t("class.statStudents"), tone: "sky" as const },
    { icon: <UserCheck />, value: overview.pending.length, label: t("class.statPending"), tone: "gold" as const },
    { icon: <Package />, value: overview.productCount, label: t("class.statProducts"), tone: "green" as const },
  ];
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <Card key={s.label} className="flex items-center gap-4">
              <IconTile tone={s.tone}>{s.icon}</IconTile>
              <div>
                <p className="tabular text-h2 text-foreground">{s.value}</p>
                <p className="text-small text-body">{s.label}</p>
              </div>
            </Card>
          ))}
        </div>
        <section aria-labelledby="requests">
          <h2 id="requests" className="mb-3 text-h3">
            {t("class.requestsTitle")}
          </h2>
          {overview.pending.length === 0 ? (
            <p className="text-small text-muted">{t("class.noRequests")}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {overview.pending.map((p) => (
                <li key={p.membershipId}>
                  <Card className="flex flex-wrap items-center gap-4">
                    <Avatar name={p.name} />
                    <div className="min-w-0 flex-1 basis-48">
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
        <section aria-labelledby="teachers">
          <h2 id="teachers" className="mb-3 text-h3">
            {t("class.teachersTitle")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {teachers.map((tt) => (
              <li key={tt.id}>
                <Badge tone="outline">
                  {tt.name || t("class.unnamed")}
                  {tt.isOwner ? ` · ${t("class.owner")}` : ""}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <JoinCodePanel classId={classId} archived={archived} active={overview.activeCode} />
    </div>
  );
}

async function StudentsTab({
  classId,
  userId,
  schoolId,
  archived,
}: {
  classId: string;
  userId: string;
  schoolId: string;
  archived: boolean;
}) {
  const t = await getTranslations("teach.students");
  const [students, moveTargets] = await Promise.all([getStudents(classId), getMoveTargets(userId, schoolId, classId)]);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <StudentList students={students} classId={classId} moveTargets={moveTargets} readOnly={archived} />
      {!archived ? (
        <div className="flex flex-col gap-4">
          <AddStudentForm classId={classId} />
          <Button asChild variant="secondary" size="md">
            <Link href={`/teach/classes/${classId}/import`}>
              <FileUp aria-hidden />
              {t("importLink")}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="md">
            <Link href={`/projects/new?class=${classId}`}>
              <FolderKanban aria-hidden />
              {t("newProjectLink")}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="md">
            <Link href="/projects/ideas">
              <Lightbulb aria-hidden />
              {t("ideasLink")}
            </Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

async function AccessTab({ classId, archived }: { classId: string; archived: boolean }) {
  const t = await getTranslations("teach.access");
  const [overview, imports] = await Promise.all([getClassOverview(classId), getClassImports(classId)]);
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <JoinCodePanel classId={classId} archived={archived} active={overview.activeCode} />
      <div className="flex flex-col gap-6">
        <Card>
          <div className="flex items-start gap-3">
            <KeyRound aria-hidden className="mt-1 size-5 shrink-0 text-foreground" />
            <div className="flex flex-col gap-2">
              <h2 className="text-h3">{t("waysTitle")}</h2>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-small text-body">
                <li>{t("wayCode")}</li>
                <li>{t("wayCreate")}</li>
                <li>{t("wayReissue")}</li>
              </ul>
              <Button asChild variant="secondary" size="sm" className="self-start">
                <Link href={`/teach/classes/${classId}?tab=students`}>{t("toStudents")}</Link>
              </Button>
            </div>
          </div>
        </Card>
        <section aria-labelledby="imports">
          <h2 id="imports" className="mb-3 text-h3">
            {t("importsTitle")}
          </h2>
          {imports.length === 0 ? (
            <p className="text-small text-muted">{t("noImports")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {imports.map((i) => (
                <li key={i.id}>
                  <Card className="flex flex-col gap-1 text-small">
                    <span className="font-medium text-foreground">
                      {t("importEntry", { source: t(`source.${i.source}` as never), date: new Date(i.created_at) })}
                    </span>
                    <span className="text-body">
                      {t("importCounts", { created: i.created_count, skipped: i.skipped_count, errors: i.error_count })}
                    </span>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

async function ProductsTab({ classId, archived }: { classId: string; archived: boolean }) {
  const t = await getTranslations("licenses");
  const products = await getClassProducts(classId);
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-small text-body">{t("classIntro")}</p>
      <ClassProductToggles classId={classId} products={products} archived={archived} />
      <Button asChild variant="secondary" size="md" className="self-start">
        <Link href="/licenses">{t("toMyLicenses")}</Link>
      </Button>
    </div>
  );
}

async function SettingsTab({
  classId,
  base,
  canDelete,
}: {
  classId: string;
  base: NonNullable<Awaited<ReturnType<typeof getClassBase>>>;
  canDelete: boolean;
}) {
  const t = await getTranslations("teach.settings");
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <ClassSettingsForm
        classId={classId}
        disabled={base.archived}
        values={{
          name: base.name,
          gradeLabel: base.gradeLabel,
          schoolYear: base.schoolYear,
          startsOn: base.startsOn,
          endsOn: base.endsOn,
        }}
      />
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-3">
          <h2 className="text-h3">{t(base.archived ? "archivedTitle" : "archiveTitle")}</h2>
          <p className="text-small text-body">{t(base.archived ? "archivedText" : "archiveText")}</p>
          <ArchiveClassButton classId={classId} archived={base.archived} name={base.name} />
        </Card>
        <TransferClassForm classId={classId} name={base.name} />
        {base.archived && canDelete ? <DeleteClassForm classId={classId} name={base.name} /> : null}
      </div>
    </div>
  );
}
