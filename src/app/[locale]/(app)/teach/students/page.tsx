import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/features/app/components/page-header";
import { getStudents } from "@/features/classes/queries";
import { StudentList } from "@/features/students/components/student-list";
import { appUser } from "@/lib/auth/session";

/** Alle Schüler:innen der eigenen aktiven Klassen (Stammdaten und Zugangsstatus). */
export default async function StudentsPage() {
  const t = await getTranslations("teach.students");
  await appUser();
  const students = await getStudents();
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <StudentList students={students} />
    </>
  );
}
