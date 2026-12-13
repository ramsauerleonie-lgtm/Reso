import { Suspense } from "react";
import { HeartHandshake } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { LinkChildForm } from "@/features/family/components/link-child-form";
import { UnlinkChild } from "@/features/family/components/unlink-child";
import { getChildren } from "@/features/family/queries";
import { dateOnly } from "@/features/family/schemas";
import { appUser } from "@/lib/auth/session";

export default async function FamilyChildrenPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Children />
    </Suspense>
  );
}

/** Meine Kinder (Master-Prompt §30): Klasse, Programme, Verbindungsstatus, Kind hinzufügen, lösen. */
async function Children() {
  await appUser();
  const t = await getTranslations("family");
  const format = await getFormatter();
  const locale = await getLocale();
  const children = await getChildren(locale);
  return (
    <>
      <PageHeader title={t("childrenTitle")} description={t("children.subtitle")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        {children.length === 0 ? (
          <EmptyState icon={<HeartHandshake />} title={t("noChildrenTitle")} description={t("noChildrenText")} />
        ) : (
          <ul className="flex flex-col gap-3">
            {children.map((c) => (
              <li key={c.linkId}>
                <Card className="flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <Avatar name={c.name} />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="font-semibold text-foreground">{c.name}</p>
                      <p className="text-small text-body">
                        {t("children.linkedSince", {
                          date: format.dateTime(dateOnly(c.linkedAt), { dateStyle: "medium" }),
                        })}
                      </p>
                    </div>
                    <Badge tone="success">{t("children.statusActive")}</Badge>
                  </div>
                  <dl className="grid gap-3 text-small sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <dt className="font-medium text-muted">{t("children.classLabel")}</dt>
                      <dd className="text-body">
                        {c.classes.length ? c.classes.map((k) => `${k.name} · ${k.school}`).join(", ") : t("noClass")}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                      <dt className="font-medium text-muted">{t("children.programsLabel")}</dt>
                      <dd className="text-body">
                        {c.programs.length
                          ? c.programs.map((p) => p.title ?? t("programFallback")).join(", ")
                          : t("noPrograms")}
                      </dd>
                    </div>
                  </dl>
                  <div className="self-start">
                    <UnlinkChild linkId={c.linkId} name={c.name} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
        <LinkChildForm />
      </div>
    </>
  );
}
