import {
  BicepsFlexed,
  BookOpen,
  FolderHeart,
  Globe,
  GraduationCap,
  HandHeart,
  Heart,
  HeartHandshake,
  Lightbulb,
  School,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { isGlobalGroup, type GroupKind, type Reaction } from "../schemas";

export const GROUP_ICONS: Record<GroupKind, LucideIcon> = {
  class: Users,
  school: School,
  program: BookOpen,
  custom: FolderHeart,
  students_global: Globe,
  teachers: GraduationCap,
  parents: HeartHandshake,
};

export const REACTION_ICONS: Record<Reaction, LucideIcon> = {
  heart: Heart,
  thanks: HandHeart,
  strong: BicepsFlexed,
  idea: Lightbulb,
};

/** Anzeigename einer Gruppe: übergreifende Gruppen werden übersetzt, alle anderen tragen ihren Namen. */
export function useGroupTitle() {
  const t = useTranslations("community.kinds");
  return (group: { kind: GroupKind; title: string | null }) =>
    isGlobalGroup(group.kind) ? t(group.kind) : (group.title ?? t(group.kind));
}

/** Kopfzeile eines Beitrags/Kommentars: „Anonym“, Name oder „Du“, Lehrkraft-Kennzeichen, Zeit. */
export function AuthorLine({
  name,
  anonymous,
  mine,
  adultInStudentSpace,
  createdAt,
  edited,
}: {
  name: string | null;
  anonymous: boolean;
  mine: boolean;
  adultInStudentSpace: boolean;
  createdAt: string;
  edited?: boolean;
}) {
  const t = useTranslations("community.post");
  const format = useFormatter();
  const label = anonymous ? (mine ? t("anonymousMine") : t("anonymous")) : mine ? t("you") : (name ?? t("unknown"));
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-small">
      <span className="font-semibold text-foreground">{label}</span>
      {adultInStudentSpace && !anonymous ? <Badge tone="info">{t("teacherBadge")}</Badge> : null}
      <span className="text-muted">
        <time dateTime={createdAt}>
          {format.dateTime(new Date(createdAt), { dateStyle: "medium", timeStyle: "short" })}
        </time>
        {edited ? ` · ${t("edited")}` : null}
      </span>
    </p>
  );
}

/** Freitext immer als Text (nie HTML), Zeilenumbrüche bleiben erhalten. */
export function PlainText({ text, className }: { text: string; className?: string }) {
  return <p className={className ?? "text-base break-words whitespace-pre-wrap text-foreground"}>{text}</p>;
}
