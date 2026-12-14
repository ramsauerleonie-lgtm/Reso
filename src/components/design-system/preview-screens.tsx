"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Bookmark,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Download,
  FileText,
  Flag,
  Headphones,
  KeyRound,
  Library,
  MessageCircle,
  Package,
  Search,
  Settings,
  Target,
  Ticket,
  UserPlus,
  Users,
  Waves,
} from "lucide-react";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, CartesianGrid } from "recharts";
import { Link, useRouter } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { Progress } from "@/components/ui/progress";
import { ProgressRing } from "@/components/ui/progress-ring";
import { SectionHeader } from "@/components/ui/section-header";
import { ChipGroup, Segmented } from "@/components/ui/segmented";
import { MountainScene, TealWavesScene, BeachScene } from "@/components/illustrations/scenes";
import { ModuleCard } from "@/components/learning/module-card";
import { ProgramCard } from "@/components/learning/program-card";
import { SignOutButton } from "@/components/layout/sign-out-button";
import type { Role } from "@/lib/roles";
import { cn } from "@/lib/utils";

function RowLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-card hover:border-border-strong",
        className,
      )}
    >
      {children}
      <ChevronRight aria-hidden className="ml-auto size-5 shrink-0 text-foreground" />
    </Link>
  );
}

function StudentToday({ base }: { base: string }) {
  const t = useTranslations("samples");
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="text-h1">{t("greeting")}</h1>
      <p className="mt-1 text-body">{t("greetingSub")}</p>
      <ProgressRing value={72} label={t("activityRing")} caption={t("activityRingCaption")} className="my-6" />
      <Button size="lg" block asChild>
        <Link href={`${base}/today`}>{t("startCheckin")}</Link>
      </Button>
      <div className="mt-7 w-full text-left">
        <SectionHeader title={t("assignedToday")} />
        <RowLink href={`${base}/programs`}>
          <IconTile>
            <BookOpen />
          </IconTile>
          <span className="text-base text-foreground">
            {t("module", { n: 3 })} · {t("moduleTitles.3")}
          </span>
        </RowLink>
        <SectionHeader title={t("dailyExercise")} className="mt-6" />
        <RowLink href={`${base}/library`}>
          <IconTile tone="gold">
            <Waves />
          </IconTile>
          <span className="text-base text-foreground">{t("exerciseTitle")}</span>
        </RowLink>
      </div>
    </div>
  );
}

function StudentPrograms() {
  const t = useTranslations("preview");
  const ts = useTranslations("samples");
  const [view, setView] = useState("mine");
  const labels = { video: ts("media.video"), audio: ts("media.audio"), workbook: ts("media.workbook") };
  return (
    <div>
      <h1 className="text-h1">{t("programsTitle")}</h1>
      <Segmented
        className="mt-4"
        label={ts("segmentLabel")}
        value={view}
        onChange={setView}
        options={[
          { value: "mine", label: ts("segmentMine") },
          { value: "discover", label: ts("segmentDiscover") },
        ]}
      />
      {view === "mine" ? (
        <>
          <SectionHeader title={t("assigned")} className="mt-6" />
          <ProgramCard
            title="School of Joy – Deutsch"
            scene="mountains"
            audience={ts("classRow")}
            progress={{ value: 42, label: ts("programProgress") }}
          />
          <SectionHeader title={t("freelyAvailable")} className="mt-6" />
          <div className="flex flex-col gap-3">
            <ProgramCard title="Mentaler Urlaub" scene="beach" audience={ts("chips.adults")} />
            <ProgramCard title="Mentale Fitness für Jugendliche" scene="teal" audience={ts("chips.youth")} />
            <ProgramCard title="School of Joy – English" scene="london" audience="Klasse 7–10" />
          </div>
          <SectionHeader title="School of Joy" className="mt-8" action={t("modulesOf")} />
          <Progress value={42} label={ts("programProgress")} className="mb-4" />
          <div className="flex flex-col gap-3">
            <ModuleCard
              number={1}
              title={ts("moduleTitles.1")}
              status="completed"
              media={{ video: true, audio: true, workbook: true }}
              labels={{ ...labels, status: ts("badgeDone") }}
            />
            <ModuleCard
              number={2}
              title={ts("moduleTitles.2")}
              status="completed"
              media={{ video: true, audio: true, workbook: true }}
              labels={{ ...labels, status: ts("badgeDone") }}
            />
            <ModuleCard
              number={3}
              title={ts("moduleTitles.3")}
              status="started"
              current
              media={{ video: true, audio: true, workbook: true }}
              labels={{ ...labels, status: ts("badgeNext") }}
            />
            <ModuleCard
              number={4}
              title={ts("moduleTitles.4")}
              status="locked"
              media={{ video: true, audio: true, workbook: true }}
              labels={{ ...labels, status: ts("badgeLocked") }}
            />
          </div>
        </>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          <ProgramCard layout="banner" title="School of Joy – Deutsch" scene="mountains" audience="Klasse 7–10" />
          <ProgramCard layout="banner" title="School of Joy – English" scene="london" audience="Klasse 7–10" />
          <ProgramCard layout="banner" title="Mentaler Urlaub" scene="beach" audience={ts("chips.adults")} />
          <ProgramCard
            layout="banner"
            title="Mentale Fitness für Jugendliche"
            scene="teal"
            audience={ts("chips.youth")}
          />
        </div>
      )}
    </div>
  );
}

function StudentLibrary({ base }: { base: string }) {
  const t = useTranslations("preview");
  const topics = t.raw("topics") as string[];
  const articles = t.raw("articles") as string[];
  const [topic, setTopic] = useState(topics[0]!);
  return (
    <div>
      <h1 className="text-h1">{t("libraryTitle")}</h1>
      <label className="relative mt-4 block">
        <span className="sr-only">{t("librarySearch")}</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          placeholder={t("librarySearch")}
          className="h-12 w-full rounded-md border border-border bg-surface-muted pr-4 pl-11 text-base text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-ring"
        />
      </label>
      <Link
        href={`${base}/library`}
        className="relative mt-4 block h-40 overflow-hidden rounded-lg border border-border shadow-card"
      >
        <MountainScene withSun sunPosition="right" className="absolute inset-0" />
        <div className="relative flex h-full flex-col items-start gap-2 p-4">
          <span className="text-h2 font-semibold text-foreground">{t("libraryHero")}</span>
          <span className="rounded-sm bg-surface/90 px-2 py-1 text-caption text-foreground">{t("libraryHeroTag")}</span>
          <span className="mt-auto text-caption text-foreground">{t("readingTime", { min: 6 })}</span>
        </div>
      </Link>
      <ChipGroup
        className="mt-4"
        label={t("libraryTitle")}
        value={topic}
        onChange={setTopic}
        options={topics.map((x) => ({ value: x, label: x }))}
      />
      <SectionHeader title={t("recommended")} className="mt-5" />
      <ul className="flex flex-col gap-3">
        {articles.map((a, i) => (
          <li key={a} className="flex overflow-hidden rounded-lg border border-border bg-surface shadow-card">
            {i === 0 ? <BeachScene className="w-24 shrink-0" /> : <TealWavesScene className="w-24 shrink-0" />}
            <div className="flex flex-1 items-center gap-2 p-3">
              <div className="flex-1">
                <p className="text-base font-medium text-foreground">{a}</p>
                <p className="text-caption text-muted">{t("readingTime", { min: 5 + i })} · School of Joy</p>
              </div>
              <Button variant="ghost" size="icon" aria-label={t("bookmark", { title: a })}>
                <Bookmark aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StudentProgress() {
  const t = useTranslations("preview");
  const days = t.raw("weekdays") as string[];
  const data = days.map((d, i) => ({ d, v: [10, 45, 70, 80, 60, 40, 55][i] }));
  return (
    <div>
      <h1 className="text-h1">{t("progressTitle")}</h1>
      <div className="relative mt-4 h-24 overflow-hidden rounded-lg border border-border">
        <MountainScene withSun sunPosition="right" className="absolute inset-0" />
        <p className="relative max-w-[60%] p-4 text-h2 font-semibold text-foreground">{t("daysInResonance")}</p>
      </div>
      <Card className="mt-3">
        <p className="text-small font-semibold text-foreground">{t("weekSeries")}</p>
        <ol className="mt-3 grid grid-cols-7 text-center">
          {days.map((d, i) => (
            <li key={d} className="flex flex-col items-center gap-1.5 text-caption text-muted">
              {d}
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full",
                  i < 5 ? "bg-primary text-primary-foreground" : "border border-border-strong",
                )}
              >
                {i < 5 ? <Check aria-hidden className="size-3.5 stroke-3" /> : null}
              </span>
            </li>
          ))}
        </ol>
      </Card>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {(
          [
            [BookOpen, 2, t("statsModules")],
            [Headphones, 6, t("statsExercises")],
            [MessageCircle, 4, t("statsCheckins")],
          ] as const
        ).map(([Icon, n, label]) => (
          <Card key={label} className="p-3">
            <div className="flex items-center gap-2 text-foreground">
              <Icon aria-hidden className="size-5" strokeWidth={1.6} />
              <span className="text-h2 font-semibold">{n}</span>
            </div>
            <p className="mt-1 text-caption text-body">{label}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-3">
        <p className="text-small font-semibold text-foreground">{t("historyTitle")}</p>
        <p className="text-caption text-muted">{t("historyNote")}</p>
        <div className="mt-3 h-40" role="img" aria-label={t("historyTitle")}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart accessibilityLayer={false} data={data} margin={{ top: 6, right: 8, bottom: 0, left: -24 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="d"
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--foreground-muted)", fontSize: 12 }}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--foreground-muted)", fontSize: 12 }}
              />
              <Line
                type="monotone"
                dataKey="v"
                stroke="var(--accent)"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "var(--accent)" }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

function StudentProfile({ base }: { base: string }) {
  const t = useTranslations("preview");
  const ts = useTranslations("samples");
  const tn = useTranslations("nav");
  const router = useRouter();
  return (
    <div>
      <h1 className="text-h1">{t("profileTitle")}</h1>
      <Card className="mt-4 flex items-center gap-4">
        <Avatar name="Mia" size="lg" />
        <div>
          <p className="text-h1 font-semibold text-foreground">Mia</p>
          <p className="text-small text-muted">@mia_sonnenweg</p>
        </div>
      </Card>
      <div className="mt-3 flex flex-col gap-3">
        <ListGroup>
          <li>
            <Link href={`${base}/profile`}>
              <ListRowContent icon={<Users />} title={ts("classRow")} subtitle={ts("classRowSub")} />
            </Link>
          </li>
          <li>
            <Link href={`${base}/programs`}>
              <ListRowContent
                icon={<BookOpen />}
                title="School of Joy – Deutsch"
                trailing={<span className="font-medium text-success">42 %</span>}
              />
            </Link>
          </li>
          <li>
            <Link href={`${base}/profile`}>
              <ListRowContent icon={<Target />} title={t("myGoals")} subtitle={t("goalsSelected")} />
            </Link>
          </li>
        </ListGroup>
        <ListGroup>
          <li>
            <Link href={`${base}/profile`}>
              <ListRowContent icon={<Bookmark />} title={t("saved")} />
            </Link>
          </li>
          <li>
            <Link href={`${base}/profile`}>
              <ListRowContent icon={<Download />} title={t("downloads")} />
            </Link>
          </li>
          <li>
            <Link href={`${base}/settings`}>
              <ListRowContent icon={<Settings />} title={tn("settings")} />
            </Link>
          </li>
        </ListGroup>
        <div className="mt-3">
          <SignOutButton variant="button" onSignOut={() => router.push("/")} />
        </div>
      </div>
    </div>
  );
}

function TeacherOverview({ base }: { base: string }) {
  const t = useTranslations("preview");
  const ts = useTranslations("samples");
  const qa = t.raw("qa") as string[];
  const icons = [Users, BookOpen, Package, BarChart3, KeyRound, FileText];
  const hrefs = ["/teach/students", "/teach/classes", "/teach/products", "/teach", "/teach/students", "/teach"];
  return (
    <div>
      <p className="text-small text-muted">{t("teacherDate")}</p>
      <h1 className="mt-1 text-h1">{ts("teacherGreeting")}</h1>
      <div className="mt-5 grid grid-cols-3 gap-3">
        {(
          [
            [ts("teacherStats.students"), 54],
            [ts("teacherStats.active"), 51],
            [ts("teacherStats.classes"), 2],
          ] as const
        ).map(([label, n]) => (
          <Card key={label} className="p-3">
            <p className="tabular text-h1 font-semibold text-foreground">{n}</p>
            <p className="text-caption text-body">{label}</p>
          </Card>
        ))}
      </div>
      <SectionHeader title={t("myClasses")} className="mt-6" />
      <div className="flex flex-col gap-3">
        {[
          ["7B", 28, 42],
          ["8A", 26, 18],
        ].map(([c, n, p]) => (
          <RowLink key={c} href={`${base}/teach/classes`}>
            <IconTile tone="gold">
              <Users />
            </IconTile>
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="text-base font-medium text-foreground">
                {t("className", { name: c as string })} ·{" "}
                <span className="font-normal text-body">{t("classStudents", { count: n as number })}</span>
              </span>
              <Progress value={p as number} label={t("className", { name: c as string })} />
            </span>
          </RowLink>
        ))}
      </div>
      <SectionHeader title={t("quickActions")} className="mt-6" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {qa.map((label, i) => {
          const Icon = icons[i]!;
          return (
            <li key={label}>
              <Link
                href={base + hrefs[i]}
                className="flex h-full flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-card hover:border-accent"
              >
                <IconTile tone={i === 4 ? "gold" : "sky"}>
                  <Icon />
                </IconTile>
                <span className="text-small font-medium text-foreground">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Button className="mt-6" size="lg" block asChild>
        <Link href={`${base}/teach/classes`}>
          <UserPlus aria-hidden />
          {t("newClass")}
        </Link>
      </Button>
    </div>
  );
}

function ParentHome() {
  const t = useTranslations("preview");
  const ts = useTranslations("samples");
  const [child, setChild] = useState("lena");
  return (
    <div>
      <h1 className="text-h1">{ts("parentGreeting")}</h1>
      <Segmented
        className="mt-4"
        label={t("parentChild")}
        value={child}
        onChange={setChild}
        options={[
          { value: "lena", label: "Lena" },
          { value: "jonas", label: "Jonas" },
        ]}
      />
      <Card className="mt-4">
        <p className="text-small font-semibold text-foreground">{t("sharedProgress")}</p>
        <Progress
          className="mt-3"
          value={child === "lena" ? 42 : 15}
          label={ts("programProgress")}
          showLabel
          valueText={`${child === "lena" ? 42 : 15} %`}
        />
      </Card>
      <Card className="mt-3 flex gap-3 bg-warning-surface">
        <IconTile tone="gold">
          <Flag />
        </IconTile>
        <div>
          <p className="text-small font-semibold text-foreground">{t("familyImpulse")}</p>
          <p className="mt-1 text-small text-body">{t("familyImpulseText")}</p>
        </div>
      </Card>
    </div>
  );
}

function AdminOverview() {
  const t = useTranslations("preview");
  const ts = useTranslations("samples");
  const tiles = t.raw("adminTiles") as string[];
  const icons = [KeyRound, Ticket, Flag, Library];
  return (
    <div>
      <h1 className="text-h1">{ts("adminGreeting")}</h1>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((label, i) => {
          const Icon = icons[i]!;
          return (
            <Card key={label} className="flex flex-col gap-3">
              <IconTile tone={i === 2 ? "orange" : "sky"}>
                <Icon />
              </IconTile>
              <p className="tabular text-h1 font-semibold text-foreground">{[128, 7, 3, 4][i]}</p>
              <p className="text-small text-body">{label}</p>
            </Card>
          );
        })}
      </div>
      <Card className="mt-4 flex items-center gap-3">
        <CalendarDays aria-hidden className="size-5 text-foreground" />
        <span className="text-small text-body">{t("upcoming")}</span>
      </Card>
    </div>
  );
}

function Upcoming({ title }: { title: string }) {
  const t = useTranslations("preview");
  return (
    <div>
      <h1 className="text-h1">{title}</h1>
      <EmptyState
        className="mt-6"
        icon={<CalendarDays />}
        title={t("upcomingTitle", { title })}
        description={t("upcoming")}
      />
    </div>
  );
}

/** Chooses the sample screen for a role + tab path. */
export function PreviewScreen({ role, path, title }: { role: Role; path: string; title: string }) {
  const base = `/design-system/preview/${role}`;
  if (role === "student" || role === "private") {
    if (path === "" || path === "today") return <StudentToday base={base} />;
    if (path === "programs") return <StudentPrograms />;
    if (path === "library") return <StudentLibrary base={base} />;
    if (path === "progress") return <StudentProgress />;
    if (path === "profile") return <StudentProfile base={base} />;
  }
  if (role === "teacher" && (path === "" || path === "teach")) return <TeacherOverview base={base} />;
  if (role === "parent" && (path === "" || path === "family")) return <ParentHome />;
  if (role === "admin" && (path === "" || path === "admin")) return <AdminOverview />;
  if (path === "profile") return <StudentProfile base={base} />;
  return <Upcoming title={title} />;
}
