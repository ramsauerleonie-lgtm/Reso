import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageHeader } from "@/features/app/components/page-header";
import { BackLink } from "@/features/growth/components/back-link";
import { ClassIdeas, IdeaForm, MyIdeas } from "@/features/projects/components/ideas";
import { getClassIdeas, getMyActiveClasses, getMyIdeas } from "@/features/projects/queries";
import { appUser } from "@/lib/auth/session";

export default async function IdeasPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Ideas />
    </Suspense>
  );
}

/** Projektideen: Schüler:innen schlagen vor, Klassenlehrkräfte entscheiden. */
async function Ideas() {
  const user = await appUser();
  const t = await getTranslations("projects.ideas");
  const tp = await getTranslations("projects");
  const isStudent = user.accountKind === "student";
  const isTeacher = user.roles.includes("teacher");
  const [classes, mine, classIdeas] = await Promise.all([
    isStudent ? getMyActiveClasses() : Promise.resolve([]),
    isStudent ? getMyIdeas() : Promise.resolve([]),
    isTeacher ? getClassIdeas() : Promise.resolve([]),
  ]);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/projects" label={tp("backToProjects")} />
        <PageHeader title={t("pageTitle")} description={isTeacher ? t("subtitleTeacher") : t("subtitle")} />
      </div>
      {isStudent ? (
        <>
          <section aria-labelledby="ideas-new" className="flex flex-col gap-3">
            <h2 id="ideas-new" className="text-h2">
              {t("newTitle")}
            </h2>
            <IdeaForm classes={classes} />
          </section>
          <section aria-labelledby="ideas-mine" className="flex flex-col gap-3">
            <h2 id="ideas-mine" className="text-h2">
              {t("mineTitle")}
            </h2>
            <MyIdeas ideas={mine} />
          </section>
        </>
      ) : null}
      {isTeacher ? (
        <section aria-labelledby="ideas-class" className="flex flex-col gap-3">
          <h2 id="ideas-class" className="text-h2">
            {t("classTitle")}
          </h2>
          <ClassIdeas ideas={classIdeas} />
        </section>
      ) : null}
      {!isStudent && !isTeacher ? <p className="text-small text-muted">{t("notAvailable")}</p> : null}
    </div>
  );
}
