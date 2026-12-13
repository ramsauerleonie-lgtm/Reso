"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bookmark,
  BookOpen,
  Hand,
  Heart,
  KeyRound,
  Lightbulb,
  Lock,
  Monitor,
  Moon,
  PlayCircle,
  ShieldCheck,
  Sun,
  SunMedium,
  Users,
  Waves,
  Zap,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { BadgeGrid, PointsCard } from "@/features/growth/components/achievements";
import { CheckinWizard } from "@/features/growth/components/checkin-form";
import { CheckinValues, TopicBadges } from "@/features/growth/components/entry-view";
import { AudioPlayer } from "@/features/programs/components/audio-player";
import { VideoPlayer } from "@/features/programs/components/video-player";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CodeInput } from "@/components/ui/code-input";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SecretField, TextAreaField, TextField } from "@/components/ui/field";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { Progress, StepProgress } from "@/components/ui/progress";
import { ProgressRing } from "@/components/ui/progress-ring";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { ScaleRating } from "@/components/ui/scale-rating";
import { ChipGroup, Segmented } from "@/components/ui/segmented";
import { SelectTiles } from "@/components/ui/select-tiles";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { BeachScene, LondonScene, MountainScene, TealWavesScene } from "@/components/illustrations/scenes";
import { ModuleCard } from "@/components/learning/module-card";
import { ProgramCard } from "@/components/learning/program-card";
import { ROLES } from "@/lib/roles";
import { useTheme, type ThemePreference } from "@/components/layout/theme-provider";

const SWATCHES = [
  ["--rv-gold", "Resonanz Gold"],
  ["--rv-sun", "Sonnengelb"],
  ["--rv-navy", "Resonanz Blau"],
  ["--rv-navy-700", "Dunkelblau"],
  ["--rv-sky", "Himmelblau"],
  ["--rv-ice", "Eisblau"],
  ["--rv-offwhite", "Off-White"],
  ["--rv-green", "Erfolgsgrün"],
  ["--rv-green-tint", "Erfolg hell"],
  ["--rv-red", "Fehlerrot"],
  ["--rv-gold-tint", "Gold-Tint"],
  ["--rv-orange", "Trend-Orange"],
] as const;

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-24 border-t border-border pt-8">
      <h2 id={id} className="mb-5 text-h2">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function DesignSystemShowcase() {
  const t = useTranslations();
  const ts = useTranslations("samples");
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

  const [code, setCode] = useState("JOY7B");
  const [pin, setPin] = useState("");
  const [sharing, setSharing] = useState("ask");
  const [goals, setGoals] = useState<string[]>(["calm", "energy"]);
  const [scores, setScores] = useState<Record<string, number | undefined>>({ energy: 4 });
  const [segment, setSegment] = useState("mine");
  const [chip, setChip] = useState("all");
  const [loading, setLoading] = useState(false);
  const pinError = pin.length > 0 && !/^\d{6}$/.test(pin) ? ts("pinError") : undefined;

  const goalOptions = [
    { value: "calm", label: ts("goals.calm"), icon: <Waves /> },
    { value: "energy", label: ts("goals.energy"), icon: <Zap /> },
    { value: "connection", label: ts("goals.connection"), icon: <Users /> },
    { value: "confidence", label: ts("goals.confidence"), icon: <SunMedium /> },
    { value: "selfTrust", label: ts("goals.selfTrust"), icon: <ShieldCheck /> },
    { value: "learning", label: ts("goals.learning"), icon: <BookOpen /> },
  ];
  const mediaLabels = { video: ts("media.video"), audio: ts("media.audio"), workbook: ts("media.workbook") };

  return (
    <div className="page-x mx-auto max-w-4xl py-10">
      <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Logo label={t("common.logoLabel")} />
          <h1 className="mt-6 text-h1">{t("designSystem.title")}</h1>
          <p className="mt-2 text-body">{t("designSystem.intro")}</p>
          <p className="mt-2 inline-flex items-center gap-2 rounded-md bg-warning-surface px-3 py-1.5 text-small text-foreground">
            <Lightbulb aria-hidden className="size-4" />
            {t("designSystem.placeholderLogo")}
          </p>
        </div>
        <Segmented
          label={t("designSystem.theme")}
          value={theme}
          onChange={(v) => setTheme(v as ThemePreference)}
          options={[
            { value: "light", label: t("designSystem.themes.light"), icon: <Sun aria-hidden className="size-4" /> },
            { value: "dark", label: t("designSystem.themes.dark"), icon: <Moon aria-hidden className="size-4" /> },
            {
              value: "system",
              label: t("designSystem.themes.system"),
              icon: <Monitor aria-hidden className="size-4" />,
            },
          ]}
          className="w-full sm:w-auto"
        />
      </header>

      <div className="flex flex-col gap-12">
        <Section id="ds-colors" title={t("designSystem.sections.colors")}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map(([token, name]) => (
              <li key={token} className="overflow-hidden rounded-md border border-border bg-surface">
                <div className="h-14" style={{ background: `var(${token})` }} />
                <div className="p-2.5">
                  <p className="text-small font-medium text-foreground">{name}</p>
                  <p className="font-mono text-caption text-muted">{token}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="ds-type" title={t("designSystem.sections.typography")}>
          <div className="flex flex-col gap-3">
            <p className="text-display font-semibold text-foreground">{t("start.title")}</p>
            <p className="text-h1 font-semibold text-foreground">Klassencode eingeben</p>
            <p className="text-h2 font-semibold text-foreground">Dein Moment</p>
            <p className="text-h3 font-semibold text-foreground">Heute zugewiesen</p>
            <p className="text-lead">{t("start.subtitle")}</p>
            <p className="text-body">{ts("classCodeHint")}</p>
            <p className="text-small text-muted">6 Min. Lesezeit · School of Joy</p>
            <p className="font-hand text-[1.5rem] text-foreground">Ich erkenne ein Gefühl oft an meinem Körper.</p>
          </div>
        </Section>

        <Section id="ds-buttons" title={t("designSystem.sections.buttons")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button size="lg" block>
              <PlayCircle aria-hidden />
              {t("designSystem.buttonLabels.primary")}
            </Button>
            <Button variant="accent" size="lg" block>
              {t("designSystem.buttonLabels.accent")}
            </Button>
            <Button variant="secondary" size="lg" block>
              {t("designSystem.buttonLabels.secondary")}
            </Button>
            <ConfirmDialog
              trigger={
                <Button variant="destructive" size="lg" block>
                  {t("designSystem.buttonLabels.destructive")}
                </Button>
              }
              title={t("designSystem.buttonLabels.destructive")}
              description={t("designSystem.dialogText")}
              confirmLabel={t("designSystem.buttonLabels.destructive")}
              cancelLabel={t("common.cancel")}
              onConfirm={() => toast({ tone: "info", title: t("designSystem.buttonLabels.destructive") })}
            />
            <Button
              size="lg"
              block
              loading={loading}
              loadingLabel={t("designSystem.buttonLabels.loading")}
              onClick={() => {
                setLoading(true);
                setTimeout(() => setLoading(false), 1500);
              }}
            >
              {t("common.save")}
            </Button>
            <Button variant="accent" size="lg" block disabled>
              {t("common.continue")}
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="md">{t("common.save")}</Button>
            <Button size="sm" variant="secondary">
              {t("common.skip")}
            </Button>
            <Button variant="ghost">{t("designSystem.buttonLabels.ghost")}</Button>
            <Button variant="link">← {t("designSystem.buttonLabels.link")}</Button>
            <Button variant="secondary" size="icon" aria-label={t("common.save")}>
              <Bookmark aria-hidden />
            </Button>
          </div>
        </Section>

        <Section id="ds-forms" title={t("designSystem.sections.forms")}>
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="flex flex-col gap-5">
              <CodeInput label={ts("classCodeLabel")} hint={ts("classCodeHint")} value={code} onChange={setCode} />
              <TextField label={ts("aliasLabel")} placeholder={ts("aliasPlaceholder")} autoComplete="nickname" />
              <SecretField
                label={ts("pinLabel")}
                placeholder={ts("pinPlaceholder")}
                hint={ts("pinHint")}
                error={pinError}
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                showLabel={t("common.showSecret")}
                hideLabel={t("common.hideSecret")}
              />
              <Checkbox label={ts("stayLoggedIn")} />
            </div>
            <div className="flex flex-col gap-5">
              <TextAreaField
                label={ts("momentLabel")}
                placeholder={ts("momentPlaceholder")}
                maxLength={200}
                counter
                optionalLabel={t("common.optional")}
              />
              <TextAreaField
                label={ts("workbookQuestion")}
                handwriting
                maxLength={500}
                counter
                defaultValue="Ich erkenne ein Gefühl oft an meinem Körper."
              />
              <Card padded={false} className="px-4">
                <Switch label={ts("notifyNew")} description={ts("notifyNewText")} defaultChecked />
                <Switch label={ts("dimScreen")} icon={<Moon />} tone="green" className="border-t border-border" />
              </Card>
            </div>
          </div>
        </Section>

        <Section id="ds-selection" title={t("designSystem.sections.selection")}>
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="flex flex-col gap-6">
              <RadioCardGroup
                label={ts("sharingLabel")}
                value={sharing}
                onValueChange={setSharing}
                options={[
                  {
                    value: "ask",
                    title: ts("sharingAsk.title"),
                    description: ts("sharingAsk.description"),
                    icon: <Hand />,
                  },
                  {
                    value: "private",
                    title: ts("sharingPrivate.title"),
                    description: ts("sharingPrivate.description"),
                    icon: <Lock />,
                  },
                ]}
              />
              <div className="flex flex-col gap-2.5">
                {(
                  [
                    ["energy", ts("goals.energy"), <Zap key="e" />],
                    ["calm", ts("goals.calm"), <Waves key="c" />],
                    ["connection", ts("goals.connection"), <Users key="v" />],
                    ["confidence", ts("goals.confidence"), <SunMedium key="z" />],
                  ] as const
                ).map(([key, label, icon]) => (
                  <ScaleRating
                    key={key}
                    label={label}
                    icon={icon}
                    value={scores[key]}
                    onChange={(v) => setScores((s) => ({ ...s, [key]: v }))}
                    lowLabel={ts("scaleLow")}
                    highLabel={ts("scaleHigh")}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-6">
              <SelectTiles
                legend={ts("goalsLegend")}
                description={ts("goalsHint")}
                options={goalOptions}
                value={goals}
                onChange={setGoals}
                max={4}
                limitMessage={ts("goalsLimit")}
              />
              <Segmented
                label={ts("segmentLabel")}
                value={segment}
                onChange={setSegment}
                options={[
                  { value: "mine", label: ts("segmentMine") },
                  { value: "discover", label: ts("segmentDiscover") },
                ]}
              />
              <ChipGroup
                label={ts("chipsLabel")}
                value={chip}
                onChange={setChip}
                options={(["all", "school", "youth", "adults"] as const).map((k) => ({
                  value: k,
                  label: ts(`chips.${k}`),
                }))}
              />
            </div>
          </div>
        </Section>

        <Section id="ds-progress" title={t("designSystem.sections.progress")}>
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div className="flex flex-col gap-5">
              <StepProgress total={4} current={2} label={ts("stepLabel", { current: 2, total: 4 })} />
              <Progress value={42} label={ts("programProgress")} valueText={ts("programProgressValue")} showLabel />
              <Progress value={60} label="Workbook" tone="gold" />
              <div className="flex flex-wrap gap-2">
                <Badge tone="success">
                  <ShieldCheck aria-hidden />
                  {ts("badgeValid")}
                </Badge>
                <Badge tone="next">{ts("badgeNext")}</Badge>
                <Badge>{ts("badgeNotStarted")}</Badge>
                <Badge tone="success">{ts("badgeDone")}</Badge>
                <Badge tone="outline">
                  <Lock aria-hidden />
                  {ts("badgeLocked")}
                </Badge>
              </div>
            </div>
            <div className="flex justify-center">
              <ProgressRing value={72} label={ts("activityRing")} caption={ts("activityRingCaption")} />
            </div>
          </div>
        </Section>

        <Section id="ds-cards" title={t("designSystem.sections.cards")}>
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <ModuleCard
                number={1}
                title={ts("moduleTitles.1")}
                status="completed"
                media={{ video: true, audio: true, workbook: true }}
                labels={{ ...mediaLabels, status: ts("badgeDone") }}
              />
              <ModuleCard
                number={3}
                title={ts("moduleTitles.3")}
                status="started"
                current
                media={{ video: true, audio: true, workbook: true }}
                labels={{ ...mediaLabels, status: ts("badgeNext") }}
              />
              <ModuleCard
                number={4}
                title={ts("moduleTitles.4")}
                status="locked"
                media={{ video: true, audio: true, workbook: true }}
                labels={{ ...mediaLabels, status: ts("badgeLocked") }}
              />
            </div>
            <div className="flex flex-col gap-3">
              <ProgramCard
                title="School of Joy – Deutsch"
                scene="mountains"
                audience={ts("classRow")}
                progress={{ value: 42, label: ts("programProgress") }}
              />
              <ProgramCard title="Mentaler Urlaub" scene="beach" audience={ts("chips.adults")} layout="banner" />
              <ListGroup>
                <li>
                  <Link href="/design-system#ds-cards">
                    <ListRowContent icon={<Users />} title={ts("classRow")} subtitle={ts("classRowSub")} />
                  </Link>
                </li>
                <li>
                  <Link href="/design-system#ds-cards">
                    <ListRowContent
                      icon={<BookOpen />}
                      title={ts("programRow")}
                      trailing={<span className="font-medium text-success">42 %</span>}
                    />
                  </Link>
                </li>
                <li>
                  <Link href="/design-system#ds-cards">
                    <ListRowContent icon={<KeyRound />} title={ts("languageRow")} trailing={t("common.languages.de")} />
                  </Link>
                </li>
              </ListGroup>
            </div>
          </div>
          <Card className="mt-4 flex items-start gap-3">
            <Heart aria-hidden className="mt-0.5 size-5 text-foreground" />
            <div>
              <CardTitle>Was hat dir heute gutgetan?</CardTitle>
              <CardDescription className="mt-1">Card · rounded-lg · border · shadow-card</CardDescription>
            </div>
          </Card>
        </Section>

        <Section id="ds-illustrations" title={t("designSystem.sections.illustrations")}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["School of Joy – Deutsch", <MountainScene key="m" withSun className="h-full" />],
              ["School of Joy – English", <LondonScene key="l" />],
              ["Mentaler Urlaub", <BeachScene key="b" />],
              ["Mentale Fitness", <TealWavesScene key="t" />],
            ].map(([name, scene]) => (
              <figure key={name as string} className="overflow-hidden rounded-lg border border-border bg-surface">
                <div className="aspect-[4/3]">{scene}</div>
                <figcaption className="p-2.5 text-small text-foreground">{name}</figcaption>
              </figure>
            ))}
          </div>
        </Section>

        <Section id="ds-feedback" title={t("designSystem.sections.feedback")}>
          <div className="flex flex-wrap gap-3">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="secondary">{t("designSystem.openDialog")}</Button>
              </DialogTrigger>
              <DialogContent
                title={t("designSystem.dialogTitle")}
                description={t("designSystem.dialogText")}
                closeLabel={t("common.close")}
              >
                <Button variant="accent" size="lg" block>
                  {t("common.continue")}
                </Button>
              </DialogContent>
            </Dialog>
            <Button
              variant="secondary"
              onClick={() =>
                toast({
                  tone: "success",
                  title: t("designSystem.toastSuccess"),
                  description: t("designSystem.toastSuccessText"),
                })
              }
            >
              {t("designSystem.showToast")}
            </Button>
          </div>
        </Section>

        <Section id="ds-loading" title={t("designSystem.sections.loading")}>
          <div className="grid gap-6 lg:grid-cols-2">
            <SkeletonGroup label={t("common.loading")} className="flex flex-col gap-3">
              <Skeleton className="h-7 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
              <div className="flex items-center gap-2 text-small text-muted">
                <Spinner /> {t("common.loading")}
              </div>
            </SkeletonGroup>
            <EmptyState
              icon={<Bookmark />}
              title={t("designSystem.emptyTitle")}
              description={t("designSystem.emptyText")}
              action={
                <Button variant="accent" asChild>
                  <Link href="/design-system/preview/student/library">{t("designSystem.emptyAction")}</Link>
                </Button>
              }
            />
          </div>
        </Section>

        <Section id="ds-media" title={t("designSystem.sections.media")}>
          <p className="mb-4 text-small text-body">{t("designSystem.mediaNote")}</p>
          <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
            <VideoPlayer
              contentId="demo-video"
              src="/demo-media/demo-video.mp4"
              captionsSrc="/demo-media/demo-video.de.vtt"
              captionsLang="de"
              title={t("designSystem.mediaVideoTitle")}
              durationSeconds={12}
              initialPosition={0}
              completed={false}
              track={false}
            />
            <AudioPlayer
              contentId="demo-audio"
              src="/demo-media/demo-audio.m4a"
              title={t("designSystem.mediaAudioTitle")}
              programTitle="[DEMO]"
              durationSeconds={12}
              initialPosition={0}
              completed={false}
              track={false}
            />
          </div>
        </Section>

        <Section id="ds-growth" title={t("designSystem.sections.growth")}>
          <p className="mb-4 text-small text-body">{t("designSystem.growthNote")}</p>
          <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
            <CheckinWizard
              shareOptions={[
                {
                  teacherId: "00000000-0000-4000-a000-0000000000d1",
                  teacherName: t("designSystem.growthTeacher"),
                  className: "[DEMO] 7b",
                },
              ]}
              textEnabled
            />
            <div className="flex flex-col gap-4">
              <CheckinValues values={{ energy: 4, calm: 3, connection: null, confidence: 5 }} />
              <TopicBadges topics={["school", "friends"]} />
              <PointsCard points={85} compact />
              <BadgeGrid
                badges={[
                  { key: "first_step", threshold: 1, progress: 1, earnedAt: "2026-12-01T10:00:00Z" },
                  { key: "ten_units", threshold: 10, progress: 6, earnedAt: null },
                ]}
              />
            </div>
          </div>
        </Section>

        <Section id="ds-nav" title={t("designSystem.sections.navigation")}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ROLES.map((role) => (
              <li key={role}>
                <Button asChild variant="secondary" block>
                  <Link href={`/design-system/preview/${role}`}>
                    {t("designSystem.previewRole", { role: t(`designSystem.roles.${role}`) })}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
