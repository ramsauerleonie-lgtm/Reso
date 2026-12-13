import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, GraduationCap, HeartHandshake, Presentation, UserRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { IconTile } from "@/components/ui/icon-tile";
import { LanguageSwitcher } from "@/components/public/language-switcher";
import { PublicLayout } from "@/components/public/public-layout";

const OPTIONS = [
  { key: "student", href: "/join", icon: GraduationCap },
  { key: "teacher", href: "/login?as=teacher", icon: Presentation },
  { key: "parent", href: "/login?as=parent", icon: HeartHandshake },
  { key: "private", href: "/login?as=private", icon: UserRound },
] as const;

/** Role selection „Wie möchtest du starten?“ (Master-Prompt §8). */
export default function RoleSelectPage() {
  const t = useTranslations();
  return (
    <PublicLayout
      top={
        <>
          <Link
            href="/"
            aria-label={t("common.back")}
            className="-ml-2 grid size-11 place-items-center rounded-full text-foreground hover:bg-surface-muted"
          >
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
          <LanguageSwitcher />
        </>
      }
    >
      <Logo label={t("common.logoLabel")} className="mt-2" />
      <h1 className="mt-8 text-h1">{t("roleSelect.title")}</h1>
      <p className="mt-2 text-body">{t("roleSelect.subtitle")}</p>
      <ul aria-label={t("roleSelect.listLabel")} className="mt-8 flex flex-col gap-3">
        {OPTIONS.map(({ key, href, icon: Icon }) => (
          <li key={key}>
            <Link
              href={href}
              className="group flex items-center gap-4 rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-accent hover:bg-surface-selected"
            >
              <IconTile size="lg" tone={key === "student" ? "gold" : "sky"}>
                <Icon />
              </IconTile>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-base font-semibold text-foreground">{t(`roleSelect.${key}.title`)}</span>
                <span className="text-small text-body">{t(`roleSelect.${key}.description`)}</span>
              </span>
              <ChevronRight
                aria-hidden
                className="size-5 shrink-0 text-foreground transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        ))}
      </ul>
    </PublicLayout>
  );
}
