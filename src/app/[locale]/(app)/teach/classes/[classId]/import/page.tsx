import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { FormAlert } from "@/features/auth/components/form-alert";
import { PageHeader } from "@/features/app/components/page-header";
import { getClassBase, getStudents } from "@/features/classes/queries";
import { ImportWizard } from "@/features/students/components/import-wizard";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/teach/classes/[classId]/import">;

export default async function ImportPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ImportContent params={params} />
    </Suspense>
  );
}

async function ImportContent({ params }: Pick<Props, "params">) {
  const user = await appUser();
  const { classId } = await params;
  if (!z.guid().safeParse(classId).success) notFound();
  const base = await getClassBase(classId, user.id);
  if (!base) notFound();
  const t = await getTranslations("teach.import");
  const students = await getStudents(classId);
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle", { name: base.name })} />
      <div className="max-w-3xl">
        {base.archived ? (
          <FormAlert>{t("archived")}</FormAlert>
        ) : (
          <ImportWizard
            classId={classId}
            className={base.name}
            existing={{ displayNames: students.map((s) => s.name), usernames: students.map((s) => s.username) }}
          />
        )}
      </div>
    </>
  );
}
