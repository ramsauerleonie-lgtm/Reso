/**
 * Einfache Formatierung für CMS-Texte (freigegeben, Phase 9): eine kleine Markdown-Teilmenge,
 * die nie als HTML interpretiert wird. Unterstützt:
 *   ## / ### Überschrift · - Liste · 1. nummerierte Liste · **fett** · *kursiv* · [Link](https://…)
 *   ![Beschreibung](media:<uuid>) als eigene Zeile (Bild aus der Medienverwaltung).
 * Alles andere bleibt Text. Ältere Inhalte ohne Formatierung werden unverändert als Absätze dargestellt.
 */

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "br" };

export type Block =
  | { type: "heading"; level: 2 | 3; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "image"; assetId: string; alt: string };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const IMAGE_LINE = new RegExp(`^!\\[([^\\]]{0,200})\\]\\(media:(${UUID})\\)$`, "i");
const IMAGE_REF = new RegExp(`media:(${UUID})`, "gi");

/** Nur https-Links (kein javascript:, data:, http:). */
export function safeHref(href: string) {
  try {
    const url = new URL(href);
    return url.protocol === "https:" && !/["'<>\s]/.test(href) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Bild-IDs, auf die ein Text verweist. */
export function imageRefs(source: string) {
  return Array.from(new Set(Array.from(source.matchAll(IMAGE_REF), (m) => m[1]!.toLowerCase())));
}

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let buffer = "";
  const flush = () => {
    if (buffer) out.push({ type: "text", text: buffer });
    buffer = "";
  };
  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);
    if (rest[0] === "\n") {
      flush();
      out.push({ type: "br" });
      i += 1;
      continue;
    }
    const strong = /^\*\*(?=\S)([\s\S]*?\S)\*\*/.exec(rest);
    if (strong) {
      flush();
      out.push({ type: "strong", children: parseInline(strong[1]!) });
      i += strong[0].length;
      continue;
    }
    const em = /^([*_])(?=\S)([^*_\n]*?\S)\1/.exec(rest);
    if (em) {
      flush();
      out.push({ type: "em", children: parseInline(em[2]!) });
      i += em[0].length;
      continue;
    }
    const link = /^\[([^\]\n]{1,300})\]\(([^)\s]{1,2000})\)/.exec(rest);
    if (link) {
      const href = safeHref(link[2]!);
      if (href) {
        flush();
        out.push({ type: "link", href, children: parseInline(link[1]!) });
        i += link[0].length;
        continue;
      }
    }
    buffer += rest[0];
    i += 1;
  }
  flush();
  return out;
}

export function parseRichText(source: string | null | undefined): Block[] {
  const lines = (source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    const text = paragraph.join("\n").trim();
    if (text) blocks.push({ type: "paragraph", children: parseInline(text) });
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push({ type: "list", ordered: list.ordered, items: list.items.map((t) => parseInline(t)) });
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{2,3})\s+(.+)$/.exec(trimmed);
    const image = IMAGE_LINE.exec(trimmed);
    const bullet = /^[-*]\s+(.+)$/.exec(trimmed);
    const numbered = /^\d{1,3}[.)]\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", level: heading[1]!.length === 2 ? 2 : 3, children: parseInline(heading[2]!) });
    } else if (image) {
      flushParagraph();
      flushList();
      blocks.push({ type: "image", alt: image[1]!.trim(), assetId: image[2]!.toLowerCase() });
    } else if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      const current = list as { ordered: boolean; items: string[] } | null;
      if (!current || current.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list!.items.push((bullet ?? numbered)![1]!);
    } else {
      flushList();
      paragraph.push(trimmed);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}
