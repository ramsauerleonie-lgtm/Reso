import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/public/language-switcher";
import { PublicLayout } from "@/components/public/public-layout";
import { cn } from "@/lib/utils";

/** Rahmen für Anmelde-, Beitritts- und Onboarding-Seiten (Tafeln 01/02). */
export function AuthFrame({
  backHref,
  title,
  subtitle,
  progress,
  children,
  className,
}: {
  backHref?: string;
  title: string;
  subtitle?: React.ReactNode;
  /** z. B. <StepProgress/> statt Logo. */
  progress?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const t = useTranslations("common");
  return (
    <PublicLayout
      top={
        <>
          {backHref ? (
            <Link
              href={backHref}
              aria-label={t("back")}
              className="-ml-2 grid size-11 place-items-center rounded-full text-foreground hover:bg-surface-muted"
            >
              <ChevronLeft aria-hidden className="size-6" />
            </Link>
          ) : (
            <span />
          )}
          {progress ?? <LanguageSwitcher />}
        </>
      }
    >
      {progress ? null : <LogoMark className="mt-2 size-12" />}
      <h1 className={cn("text-h1", progress ? "mt-4" : "mt-6")}>{title}</h1>
      {subtitle ? <p className="mt-2 text-body">{subtitle}</p> : null}
      <div className={cn("mt-8 flex flex-1 flex-col", className)}>{children}</div>
    </PublicLayout>
  );
}
