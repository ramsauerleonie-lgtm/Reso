import { contentImageSrc, RichText } from "@/components/ui/rich-text";
import { FeedbackButton } from "@/features/feedback/components/feedback-button";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Download } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AudioPlayer } from "@/features/programs/components/audio-player";
import { BookmarkButton, ExerciseSet, MarkDone, Workbook } from "@/features/programs/components/learning-ui";
import { BulletList } from "@/features/programs/components/program-views";
import { VideoPlayer } from "@/features/programs/components/video-player";
import { mediaUrl } from "@/features/programs/media-utils";
import { getContent, isBookmarked } from "@/features/programs/queries";
import { uuidSchema } from "@/lib/validation/school";

type Props = PageProps<"/[locale]/programs/[slug]/modules/[position]/[contentId]">;

export default async function ContentPage({ params }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <ContentView params={params} />
    </Suspense>
  );
}

/** Lerninhalt: Video, Audio, Workbook, PDF, Übungen, Text (Tafel 05 #2–4). */
async function ContentView({ params }: Pick<Props, "params">) {
  const { slug, position, contentId } = await params;
  const n = Number.parseInt(position, 10);
  if (!Number.isInteger(n) || !uuidSchema.safeParse(contentId).success) notFound();
  const t = await getTranslations("programs");
  const locale = await getLocale();
  const data = await getContent(slug, n, contentId, locale);
  if (!data) notFound();
  const { program, module, content, exercises, answers } = data;
  const track = Boolean(program.mine) && content.audience === "learner";
  const completed = content.status === "completed";
  const moduleHref = `/programs/${program.slug}/modules/${module.position}`;
  const saved = await isBookmarked("content", content.id);

  return (
    <article className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link href={moduleHref} className="text-small text-body underline-offset-4 hover:underline">
            {t("module.number", { n: module.position })} · {module.title ?? t("module.placeholderTitle")}
          </Link>
          <h1 className="text-h1">{content.title}</h1>
          <div className="flex flex-wrap gap-2">
            <Badge tone="outline">{t(`kind.${content.kind}`)}</Badge>
            {content.audience === "teacher" ? <Badge tone="info">{t("forTeachers")}</Badge> : null}
          </div>
        </div>
        <BookmarkButton type="content" id={content.id} saved={saved} />
      </div>

      {content.kind === "video" ? (
        content.hasMedia ? (
          <VideoPlayer
            contentId={content.id}
            src={mediaUrl(content.id)}
            captionsSrc={content.hasCaptions ? mediaUrl(content.id, { captions: true }) : undefined}
            captionsLang={program.contentLocale}
            title={content.title}
            durationSeconds={content.durationSeconds}
            initialPosition={content.positionSeconds}
            completed={completed}
            track={track}
          />
        ) : (
          <MediaPending />
        )
      ) : null}

      {content.kind === "audio" ? (
        content.hasMedia ? (
          <AudioPlayer
            contentId={content.id}
            src={mediaUrl(content.id)}
            title={content.title}
            programTitle={program.title}
            durationSeconds={content.durationSeconds}
            initialPosition={content.positionSeconds}
            completed={completed}
            track={track}
          />
        ) : (
          <MediaPending />
        )
      ) : null}

      {content.body ? <RichText text={content.body} imageSrc={contentImageSrc(content.id)} /> : null}
      <BulletList title={t("goalsInUnit")} items={content.learningGoals} />

      {content.kind === "workbook" ? (
        <Workbook
          contentId={content.id}
          exercises={exercises}
          answers={answers}
          hasPdf={content.hasMedia}
          track={track}
          completed={completed}
          noteHref={`/${locale}${moduleHref}#notes`}
        />
      ) : null}

      {content.kind === "exercise" ? (
        <ExerciseSet
          contentId={content.id}
          exercises={exercises}
          answers={answers}
          track={track}
          completed={completed}
        />
      ) : null}

      {content.kind === "pdf" ? (
        content.hasMedia ? (
          <div className="flex flex-col gap-3">
            <iframe
              src={mediaUrl(content.id)}
              title={content.title}
              className="h-[70vh] w-full rounded-lg border border-border bg-surface"
            />
            <Button variant="secondary" asChild className="self-start">
              <a href={mediaUrl(content.id, { download: true })}>
                <Download aria-hidden />
                {t("download")}
              </a>
            </Button>
          </div>
        ) : (
          <MediaPending />
        )
      ) : null}

      {["text", "group_task", "closing", "pdf"].includes(content.kind) ? (
        <MarkDone contentId={content.id} track={track} completed={completed} />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild>
          <Link href={moduleHref}>{t("backToModule")}</Link>
        </Button>
        {content.kind === "exercise" && exercises.length === 1 ? (
          <FeedbackButton targetType="exercise" targetId={exercises[0]!.id} />
        ) : (
          <FeedbackButton targetType="content" targetId={content.id} />
        )}
      </div>
    </article>
  );
}

async function MediaPending() {
  const t = await getTranslations("programs.player");
  return <p className="rounded-md border border-border bg-surface-muted p-4 text-body">{t("pending")}</p>;
}
