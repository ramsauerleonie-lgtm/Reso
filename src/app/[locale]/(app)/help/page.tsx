import { Suspense } from "react";
import { FeedbackButton } from "@/features/feedback/components/feedback-button";
import { LifeBuoy, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/app/components/page-header";
import { faqFor } from "@/features/support/faq";
import { appUser } from "@/lib/auth/session";

export default async function HelpPage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Help />
    </Suspense>
  );
}

/** Hilfe: sachliche Erklärungen zur Bedienung der App (keine Inhalte der Resonanzmethode) + Support. */
async function Help() {
  const user = await appUser();
  const t = await getTranslations("help");
  const sections = faqFor(user.roles);
  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex flex-col gap-6">
          {sections.map((section) => (
            <section key={section.key} aria-labelledby={`help-${section.key}`} className="flex flex-col gap-2">
              <h2 id={`help-${section.key}`} className="text-h3">
                {t(`sections.${section.key}`)}
              </h2>
              <div className="flex flex-col gap-2">
                {section.items.map((item) => (
                  <details key={item} className="group rounded-lg border border-border bg-surface">
                    <summary className="flex min-h-11 cursor-pointer items-center px-4 py-3 text-small font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                      {t(`faq.${item}.q`)}
                    </summary>
                    <p className="px-4 pb-4 text-small whitespace-pre-line text-body">{t(`faq.${item}.a`)}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <LifeBuoy aria-hidden className="size-6 text-foreground" />
            <h2 className="text-h3">{t("contactTitle")}</h2>
            <p className="text-small text-body">{t("contactText")}</p>
            <Button asChild variant="primary">
              <Link href="/help/support">{t("contactButton")}</Link>
            </Button>
            <div>
              <FeedbackButton targetType="app" variant="secondary" />
            </div>
          </Card>
          <Card className="flex flex-col gap-3">
            <ShieldCheck aria-hidden className="size-6 text-foreground" />
            <h2 className="text-h3">{t("privacyTitle")}</h2>
            <p className="text-small text-body">{t("privacyText")}</p>
            <Button asChild variant="secondary">
              <Link href="/profile/privacy">{t("privacyButton")}</Link>
            </Button>
          </Card>
        </div>
      </div>
    </>
  );
}
