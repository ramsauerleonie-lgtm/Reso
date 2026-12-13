import { ClipboardList, School, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { PageHeader } from "@/features/app/components/page-header";
import { getMyClasses, getMyTeacherSchools } from "@/features/classes/queries";
import { appUser } from "@/lib/auth/session";

export default async function TeachOverviewPage() {
  const t = await getTranslations("teach");
  const user = await appUser();
  const [schools, classes] = await Promise.all([getMyTeacherSchools(user.id), getMyClasses(user.id)]);
  if (schools.length === 0) return <NoSchool />;
  const pending = classes.reduce((sum, c) => sum + c.pending, 0);
  return (
    <>
      <PageHeader title={t("overviewTitle")} description={schools.map((s) => s.name).join(" · ")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-4">
          <IconTile tone="sky">
            <Users />
          </IconTile>
          <div>
            <p className="tabular text-h2 text-foreground">{classes.length}</p>
            <p className="text-small text-body">{t("classesCount")}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4" active={pending > 0}>
          <IconTile tone="gold">
            <ClipboardList />
          </IconTile>
          <div>
            <p className="tabular text-h2 text-foreground">{pending}</p>
            <p className="text-small text-body">{t("pendingCount")}</p>
          </div>
        </Card>
      </div>
      <Button asChild variant="secondary" size="lg" className="mt-6">
        <Link href="/teach/classes">{t("toClasses")}</Link>
      </Button>
    </>
  );
}

async function NoSchool() {
  const t = await getTranslations("teach");
  return (
    <>
      <PageHeader title={t("overviewTitle")} />
      <EmptyState
        icon={<School />}
        title={t("noSchoolTitle")}
        description={t("noSchoolText")}
        action={
          <Button asChild variant="accent" size="md">
            <Link href="/activate">{t("noSchoolAction")}</Link>
          </Button>
        }
      />
    </>
  );
}
