import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getLocale, getTranslations } from "next-intl/server";
import { getPrograms } from "@/features/programs/queries";
import { getAssistantAvailable } from "@/features/assistant/queries";
import {
  Bell,
  BookOpen,
  Bot,
  ChevronRight,
  FolderKanban,
  KeyRound,
  CalendarDays,
  ClipboardList,
  LifeBuoy,
  MessagesSquare,
  ShieldCheck,
  Sprout,
  UsersRound,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/public/language-switcher";
import { PageHeader } from "@/features/app/components/page-header";
import { ProfileSignOut } from "@/features/app/components/profile-sign-out";
import { COMMUNITY_ROLES, PROJECT_ROLES } from "@/components/layout/nav-config";
import { appUser } from "@/lib/auth/session";

export default async function ProfilePage() {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const t = await getTranslations("app.profile");
  const user = await appUser();
  const name = user.displayName ?? user.username ?? "";
  const hasCommunity = user.roles.some((r) => (COMMUNITY_ROLES as readonly string[]).includes(r));
  const hasProjects = user.roles.some((r) => (PROJECT_ROLES as readonly string[]).includes(r));
  const assistant = user.accountKind === "adult" ? await getAssistantAvailable() : false;
  const learner = user.roles.some((r) => r === "student" || r === "private");
  // Tafel 10 #1: eigene Programme mit Klasse und Fortschritt (nur Lernaktivität).
  const myPrograms = learner ? (await getPrograms(await getLocale())).filter((p) => p.mine) : [];
  return (
    <>
      <PageHeader title={t("title")} />
      <Card className="flex items-center gap-4">
        <Avatar name={name} size="lg" />
        <div className="min-w-0">
          <p className="text-h3 text-foreground">{name}</p>
          {user.username ? (
            <p className="text-small text-body">
              {t("username")}: {user.username}
            </p>
          ) : null}
        </div>
      </Card>
      {myPrograms.length ? (
        <nav aria-label={t("programsLabel")} className="mt-4">
          <ul className="flex flex-col gap-3">
            {myPrograms.map((p) => {
              const percent = p.mine!.total ? Math.round((p.mine!.completed / p.mine!.total) * 100) : 0;
              return (
                <li key={p.id}>
                  <Link
                    href={`/programs/${p.slug}`}
                    className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
                  >
                    <BookOpen aria-hidden className="size-5 shrink-0 text-foreground" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-base font-medium text-foreground">{p.title}</span>
                      {p.mine!.className ? (
                        <span className="text-small text-body">{t("classLabel", { name: p.mine!.className })}</span>
                      ) : null}
                    </span>
                    <span className="tabular text-small text-body">{t("percentDone", { percent })}</span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
      <dl className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <dt className="text-small font-medium text-muted">{t("roles")}</dt>
          <dd className="flex flex-wrap gap-2">
            {user.roleKeys.map((key) => (
              <span key={key} className="rounded-full bg-surface-selected px-3 py-1 text-small text-foreground">
                {t(`roleNames.${key}` as never)}
              </span>
            ))}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-small font-medium text-muted">{t("language")}</dt>
          <dd>
            <LanguageSwitcher />
          </dd>
        </div>
      </dl>
      <nav aria-label={t("linksLabel")} className="mt-6 flex flex-col gap-3">
        {user.roles.some((r) => r === "student" || r === "private") ? (
          <Link
            href="/growth"
            className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
          >
            <span className="flex items-center gap-3 font-medium text-foreground">
              <Sprout aria-hidden className="size-5" />
              {t("growth")}
            </span>
            <ChevronRight aria-hidden className="size-5 text-foreground" />
          </Link>
        ) : null}
        {hasCommunity ? (
          <>
            <Link
              href="/community"
              className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
            >
              <span className="flex items-center gap-3 font-medium text-foreground">
                <UsersRound aria-hidden className="size-5" />
                {t("community")}
              </span>
              <ChevronRight aria-hidden className="size-5 text-foreground" />
            </Link>
            <Link
              href="/messages"
              className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
            >
              <span className="flex items-center gap-3 font-medium text-foreground">
                <MessagesSquare aria-hidden className="size-5" />
                {t("messages")}
              </span>
              <ChevronRight aria-hidden className="size-5 text-foreground" />
            </Link>
          </>
        ) : null}
        {hasProjects ? (
          <Link
            href="/projects"
            className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
          >
            <span className="flex items-center gap-3 font-medium text-foreground">
              <FolderKanban aria-hidden className="size-5" />
              {t("projects")}
            </span>
            <ChevronRight aria-hidden className="size-5 text-foreground" />
          </Link>
        ) : null}
        <Link
          href="/events"
          className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
        >
          <span className="flex items-center gap-3 font-medium text-foreground">
            <CalendarDays aria-hidden className="size-5" />
            {t("events")}
          </span>
          <ChevronRight aria-hidden className="size-5 text-foreground" />
        </Link>
        <Link
          href="/surveys"
          className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
        >
          <span className="flex items-center gap-3 font-medium text-foreground">
            <ClipboardList aria-hidden className="size-5" />
            {t("surveys")}
          </span>
          <ChevronRight aria-hidden className="size-5 text-foreground" />
        </Link>
        <Link
          href="/settings/notifications"
          className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
        >
          <span className="flex items-center gap-3 font-medium text-foreground">
            <Bell aria-hidden className="size-5" />
            {t("notificationSettings")}
          </span>
          <ChevronRight aria-hidden className="size-5 text-foreground" />
        </Link>
        <Link
          href="/profile/privacy"
          className="flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
        >
          <span className="flex items-center gap-3 font-medium text-foreground">
            <ShieldCheck aria-hidden className="size-5" />
            {t("privacy")}
          </span>
          <ChevronRight aria-hidden className="size-5 text-foreground" />
        </Link>
      </nav>
      {user.accountKind === "adult" ? (
        <Link
          href="/licenses"
          className="mt-6 flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
        >
          <span className="flex items-center gap-3 font-medium text-foreground">
            <KeyRound aria-hidden className="size-5" />
            {t("licenses")}
          </span>
          <ChevronRight aria-hidden className="size-5 text-foreground" />
        </Link>
      ) : null}
      {assistant ? (
        <Link
          href="/assistant"
          className="mt-3 flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
        >
          <span className="flex items-center gap-3 font-medium text-foreground">
            <Bot aria-hidden className="size-5" />
            {t("assistant")}
          </span>
          <ChevronRight aria-hidden className="size-5 text-foreground" />
        </Link>
      ) : null}
      <Link
        href="/help"
        className="mt-3 flex items-center justify-between rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
      >
        <span className="flex items-center gap-3 font-medium text-foreground">
          <LifeBuoy aria-hidden className="size-5" />
          {t("help")}
        </span>
        <ChevronRight aria-hidden className="size-5 text-foreground" />
      </Link>
      <div className="mt-10 lg:max-w-sm">
        <ProfileSignOut />
      </div>
    </>
  );
}
