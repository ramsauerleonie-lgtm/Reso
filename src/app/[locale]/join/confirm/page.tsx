import { Suspense } from "react";
import { School } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { redirect } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { StepProgress } from "@/components/ui/progress";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import { readJoinToken } from "@/features/auth/join-token";
import { cancelJoinAction } from "@/features/auth/student-actions";
import { isSupabaseConfigured } from "@/lib/env";
import { isServerConfigured } from "@/lib/env.server";

export default async function JoinConfirmPage() {
  const t = await getTranslations("join");
  return (
    <AuthFrame
      title={t("confirm.title")}
      progress={<StepProgress total={3} current={2} label={t("steps", { current: 2, total: 3 })} />}
    >
      <Suspense fallback={<PageSkeleton label={t("steps", { current: 2, total: 3 })} />}>
        <ConfirmContent />
      </Suspense>
    </AuthFrame>
  );
}

async function ConfirmContent() {
  const locale = await rootLocale();
  const join = isSupabaseConfigured() && isServerConfigured() ? await readJoinToken() : null;
  if (!join) redirect(`/${locale}/join`);
  const t = await getTranslations("join.confirm");
  return (
    <>
      <Card className="flex items-start gap-4">
        <IconTile size="lg" tone="gold">
          <School />
        </IconTile>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-small text-body">{join.schoolName}</p>
          <p className="text-h3 text-foreground">{join.className}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone="success">{t("valid")}</Badge>
            {join.isDemo ? <Badge>{t("demo")}</Badge> : null}
          </div>
        </div>
      </Card>
      <p className="mt-4 text-small text-body">{t("approvalHint")}</p>
      <Button asChild variant="accent" size="lg" block className="mt-8">
        <Link href="/join/profile">{t("continue")}</Link>
      </Button>
      <form action={cancelJoinAction} className="mt-4">
        <input type="hidden" name="locale" value={locale} />
        <Button type="submit" variant="ghost" size="md" block>
          {t("other")}
        </Button>
      </form>
    </>
  );
}
