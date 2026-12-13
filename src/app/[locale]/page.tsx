import { useTranslations } from "next-intl";
import { LogIn, PlayCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { WavesBackground } from "@/components/illustrations/scenes";
import { LanguageSwitcher } from "@/components/public/language-switcher";
import { PublicLayout } from "@/components/public/public-layout";

/** Start page (board 01 #1, Master-Prompt §8). */
export default function StartPage() {
  const t = useTranslations();
  return (
    <PublicLayout
      top={
        <>
          <span />
          <LanguageSwitcher />
        </>
      }
      className="relative"
    >
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] lg:hidden" aria-hidden>
        <WavesBackground />
      </div>
      <div className="relative flex flex-1 flex-col items-center pt-[6vh] text-center">
        <Logo layout="stacked" label={t("common.logoLabel")} />
        <h1 className="mt-[6vh] text-display font-semibold">{t("start.title")}</h1>
        <p className="mt-3 text-lead text-body">{t("start.subtitle")}</p>
        <div className="mt-auto flex w-full flex-col gap-3 pt-10">
          <Button asChild size="lg" block>
            <Link href="/start">
              <LogIn aria-hidden />
              {t("start.signIn")}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg" block>
            <Link href="/demo">
              <PlayCircle aria-hidden />
              {t("start.demo")}
            </Link>
          </Button>
          <Button asChild variant="link" block>
            <Link href="/join">{t("start.haveClassCode")}</Link>
          </Button>
        </div>
      </div>
    </PublicLayout>
  );
}
