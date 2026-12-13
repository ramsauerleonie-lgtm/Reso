import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { CheckCircle2 } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { RulesGate } from "@/features/community/components/rules";
import { getCommunityStatus } from "@/features/community/queries";
import { RULE_KEYS } from "@/features/community/schemas";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

export default async function RulesPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Rules />
    </Suspense>
  );
}

/** Community-Regeln inkl. Erklärung zu anonymen Beiträgen (Entwurf, vor Livegang rechtlich/pädagogisch prüfen). */
async function Rules() {
  await appUser();
  const t = await getTranslations("community.rules");
  const status = await getCommunityStatus();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <BackLink href="/community" label={t("back")} />
        <PageHeader title={t("title")} description={t("intro")} />
        <Badge tone="next">{t("draft")}</Badge>
      </div>
      {RULE_KEYS.map((k) => (
        <Card key={k} className="flex flex-col gap-2">
          <h2 className="text-h3">{t(`sections.${k}.title`)}</h2>
          <p className="text-body whitespace-pre-line">{t(`sections.${k}.text`)}</p>
        </Card>
      ))}
      {status.accepted ? (
        <p className="flex items-center gap-2 text-small text-foreground" role="status">
          <CheckCircle2 aria-hidden className="size-5 text-success" />
          {t("acceptedVersion", { version: status.rulesVersion })}
        </p>
      ) : (
        <RulesGate />
      )}
    </div>
  );
}
