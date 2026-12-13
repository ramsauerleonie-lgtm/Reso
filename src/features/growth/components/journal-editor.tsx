"use client";

import { useMemo, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { BookHeart, Search, Sparkles, TrendingUp } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { ListGroup, ListRowContent } from "@/components/ui/list-row";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { saveJournalAction, type GrowthError } from "../actions";
import { JOURNAL_KINDS, LIMITS, type JournalKind } from "../schemas";
import { SupportNote } from "./support-note";

export const JOURNAL_ICONS: Record<JournalKind, React.ReactNode> = {
  reflection: <BookHeart />,
  success: <Sparkles />,
  change: <TrendingUp />,
};

/** Eintrag im Reflexionsbuch schreiben oder bearbeiten. Texte werden serverseitig verschlüsselt. */
export function JournalEditor({
  id,
  initial,
  textEnabled,
}: {
  id?: string;
  initial: { kind: JournalKind; title: string; body: string };
  textEnabled: boolean;
}) {
  const t = useTranslations("growth.journal");
  const tErr = useTranslations("growth.errors");
  const router = useRouter();
  const { toast } = useToast();
  const [kind, setKind] = useState<JournalKind>(initial.kind);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [error, setError] = useState<GrowthError | null>(null);
  const [pending, startTransition] = useTransition();

  if (!textEnabled) {
    return (
      <p role="alert" className="rounded-md bg-warning-surface p-4 text-foreground">
        {tErr("unavailable")}
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await saveJournalAction({ kind, title, body }, id);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          toast({ tone: "success", title: t("saved") });
          router.push(`/growth/journal/${result.id}`);
        });
      }}
    >
      <Segmented
        label={t("kindLabel")}
        value={kind}
        onChange={(v) => setKind(v as JournalKind)}
        options={JOURNAL_KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
      />
      <TextField
        label={t("titleLabel")}
        optionalLabel={t("optional")}
        maxLength={LIMITS.journalTitle}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextAreaField
        label={t("bodyLabel")}
        hint={t(`prompts.${kind}`)}
        maxLength={LIMITS.journalBody}
        counter
        required
        rows={10}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <SupportNote />
      {error ? (
        <p role="alert" className="text-small text-danger">
          {tErr(error)}
        </p>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" variant="accent" loading={pending} disabled={!body.trim()}>
          {t("save")}
        </Button>
        <Button variant="secondary" asChild>
          <Link href={id ? `/growth/journal/${id}` : "/growth/journal"}>{t("cancel")}</Link>
        </Button>
      </div>
      <p className="text-small text-muted">{t("privacyNote")}</p>
    </form>
  );
}

export type JournalListItem = {
  id: string;
  kind: JournalKind;
  title: string | null;
  body: string | null;
  createdAt: string;
  unreadable: boolean;
};

/** Liste mit Suche. Gesucht wird nur im Browser (Texte sind in der Datenbank verschlüsselt). */
export function JournalList({ entries }: { entries: JournalListItem[] }) {
  const t = useTranslations("growth.journal");
  const format = useFormatter();
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return entries;
    return entries.filter((e) => `${e.title ?? ""} ${e.body ?? ""}`.toLocaleLowerCase().includes(q));
  }, [entries, query]);
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted"
        />
        <label htmlFor="journal-search" className="sr-only">
          {t("search")}
        </label>
        <input
          id="journal-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
          className="h-12 w-full rounded-md border border-border-input bg-surface pr-4 pl-11 text-base text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-ring"
        />
      </div>
      {filtered.length === 0 ? (
        <p className="text-body" role="status">
          {t("noResults")}
        </p>
      ) : (
        <ListGroup>
          {filtered.map((e) => (
            <li key={e.id}>
              <Link href={`/growth/journal/${e.id}`}>
                <ListRowContent
                  icon={JOURNAL_ICONS[e.kind]}
                  title={e.unreadable ? t("unreadableTitle") : e.title || excerpt(e.body)}
                  subtitle={`${t(`kinds.${e.kind}`)} · ${format.dateTime(new Date(e.createdAt), { dateStyle: "medium" })}`}
                />
              </Link>
            </li>
          ))}
        </ListGroup>
      )}
    </div>
  );
}

function excerpt(text: string | null) {
  const s = (text ?? "").replace(/\s+/g, " ").trim();
  return s.length > 80 ? `${s.slice(0, 79)}…` : s;
}
