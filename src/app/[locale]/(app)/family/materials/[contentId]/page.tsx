import { contentImageSrc, RichText } from "@/components/ui/rich-text";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AudioPlayer } from "@/features/programs/components/audio-player";
import { BulletList } from "@/features/programs/components/program-views";
import { VideoPlayer } from "@/features/programs/components/video-player";
import { mediaUrl } from "@/features/programs/media-utils";
import { getParentMaterial } from "@/features/family/queries";
import { childIdSchema } from "@/features/family/schemas";
import { BackLink } from "@/features/growth/components/back-link";
import { appUser } from "@/lib/auth/session";

type Props = PageProps<"/[locale]/family/materials/[contentId]">;

export default async function FamilyMaterialPage({ params, searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Material params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/** Eltern-Material (nur lesen/abspielen; kein Fortschritt, keine Antworten). */
async function Material({ params, searchParams }: Props) {
  await appUser();
  const { contentId } = await params;
  const { child } = await searchParams;
  if (!childIdSchema.safeParse(contentId).success) notFound();
  const locale = await getLocale();
  const material = await getParentMaterial(contentId, locale);
  if (!material) notFound();
  const t = await getTranslations("family.programs");
  const tp = await getTranslations("programs");
  const tPlayer = await getTranslations("programs.player");
  const back =
    typeof child === "string" && childIdSchema.safeParse(child).success
      ? `/family/programs?child=${child}`
      : "/family/programs";
  const title = material.title ?? t("untitled");
  const pending = (
    <p className="rounded-md border border-border bg-surface-muted p-4 text-body">{tPlayer("pending")}</p>
  );

  return (
    <article className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <BackLink href={back} label={t("backToPrograms")} />
        <p className="text-small text-body">
          {material.program.title ?? ""} · {tp("module.number", { n: material.module.position })} ·{" "}
          {material.module.isPlaceholder || !material.module.title
            ? tp("module.placeholderTitle")
            : material.module.title}
        </p>
        <h1 className="text-h1">{title}</h1>
        <div className="flex flex-wrap gap-2">
          <Badge tone="outline">{tp(`kind.${material.kind}`)}</Badge>
          <Badge tone="info">{t("forParents")}</Badge>
        </div>
      </div>

      {material.kind === "video" ? (
        material.hasMedia ? (
          <VideoPlayer
            contentId={material.id}
            src={mediaUrl(material.id)}
            captionsSrc={material.hasCaptions ? mediaUrl(material.id, { captions: true }) : undefined}
            captionsLang={material.contentLocale}
            title={title}
            durationSeconds={material.durationSeconds}
            initialPosition={0}
            completed={false}
            track={false}
          />
        ) : (
          pending
        )
      ) : null}

      {material.kind === "audio" ? (
        material.hasMedia ? (
          <AudioPlayer
            contentId={material.id}
            src={mediaUrl(material.id)}
            title={title}
            programTitle={material.program.title ?? ""}
            durationSeconds={material.durationSeconds}
            initialPosition={0}
            completed={false}
            track={false}
          />
        ) : (
          pending
        )
      ) : null}

      {material.body ? <RichText text={material.body} imageSrc={contentImageSrc(material.id)} /> : null}
      <BulletList title={tp("goalsInUnit")} items={material.learningGoals} />

      {material.kind === "pdf" || material.kind === "workbook" ? (
        material.hasMedia ? (
          <div className="flex flex-col gap-3">
            <iframe
              src={mediaUrl(material.id)}
              title={title}
              className="h-[70vh] w-full rounded-lg border border-border bg-surface"
            />
            <Button variant="secondary" asChild className="self-start">
              <a href={mediaUrl(material.id, { download: true })}>
                <Download aria-hidden />
                {tp("download")}
              </a>
            </Button>
          </div>
        ) : (
          pending
        )
      ) : null}
    </article>
  );
}
