import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import de from "../../messages/de.json";
import { RichText } from "@/components/ui/rich-text";
import { imageRefs, parseInline, parseRichText, safeHref } from "@/lib/rich-text/parse";
import { SortableList } from "@/features/cms/components/cms-kit";
import { definitionFrom, draftFrom, nextOptionId } from "@/features/cms/components/exercise-builder";
import { insertBlock, prefixLines, wrapSelection } from "@/features/cms/components/rich-text-editor";
import {
  contentSchema,
  exerciseSchema,
  filledTranslations,
  mediaKindFor,
  moveItem,
  programSchema,
  slugify,
} from "@/features/cms/schemas";
import { faqFor } from "@/features/support/faq";
import { attachmentProblem, ticketSchema } from "@/features/support/schemas";
import { definitionSchemas } from "@/features/programs/definitions";

vi.mock("@/features/cms/actions", () => ({}));
vi.mock("@/features/support/actions", () => ({}));

const ASSET = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ID = "11111111-1111-4111-8111-111111111111";

describe("rich text parser", () => {
  it("accepts only https links", () => {
    expect(safeHref("https://example.org/a")).toBe("https://example.org/a");
    expect(safeHref("http://example.org")).toBeNull();
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,<b>x</b>")).toBeNull();
    expect(safeHref('https://example.org/"onmouseover')).toBeNull();
  });

  it("keeps unsafe links and HTML as plain text", () => {
    const nodes = parseInline("[klick](javascript:alert(1)) <script>x</script>");
    expect(nodes.every((n) => n.type === "text")).toBe(true);
    expect(nodes.map((n) => (n.type === "text" ? n.text : "")).join("")).toContain("<script>");
  });

  it("parses headings, lists, emphasis and images", () => {
    const blocks = parseRichText(
      `## Titel\n\nText mit **fett** und *kursiv*.\n\n- eins\n- zwei\n\n1. a\n2. b\n\n![Bild](media:${ASSET})`,
    );
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "list", "list", "image"]);
    expect(blocks[2]).toMatchObject({ ordered: false });
    expect(blocks[3]).toMatchObject({ ordered: true });
    expect(blocks[4]).toMatchObject({ assetId: ASSET, alt: "Bild" });
    const para = blocks[1]!;
    expect(para.type === "paragraph" && para.children.map((c) => c.type)).toEqual([
      "text",
      "strong",
      "text",
      "em",
      "text",
    ]);
  });

  it("only treats media references with a UUID as images", () => {
    expect(parseRichText("![x](https://evil.example/x.png)")[0]!.type).toBe("paragraph");
    expect(imageRefs(`a media:${ASSET} b media:${ASSET.toUpperCase()}`)).toEqual([ASSET]);
  });

  it("renders text as React elements, never as HTML", () => {
    const { container } = render(
      <RichText text={`<img src=x onerror=alert(1)>\n\n[Link](https://example.org)`} imageSrc={(id) => `/f/${id}`} />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("<img src=x onerror=alert(1)>");
    const link = screen.getByRole("link", { name: "Link" });
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("drops images without an image source", () => {
    const { container } = render(<RichText text={`![x](media:${ASSET})`} />);
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("rich text editor helpers", () => {
  it("wraps the selection or inserts a sample", () => {
    expect(wrapSelection("ab cd", 3, 5, "**", "x")).toEqual({ text: "ab **cd**", start: 5, end: 7 });
    expect(wrapSelection("", 0, 0, "*", "Text").text).toBe("*Text*");
  });

  it("prefixes all selected lines and replaces existing markers", () => {
    expect(prefixLines("a\nb\nc", 0, 3, (i) => `${i + 1}. `).text).toBe("1. a\n2. b\nc");
    expect(prefixLines("- a", 0, 0, () => "## ").text).toBe("## a");
  });

  it("inserts blocks on their own line", () => {
    expect(insertBlock("Text", 4, "![x](media:1)").text).toBe("Text\n\n![x](media:1)\n\n");
    expect(insertBlock("", 0, "B").text).toBe("B\n\n");
  });
});

describe("cms schemas", () => {
  it("maps files to media kinds within limits", () => {
    expect(mediaKindFor("video/mp4", 1000)).toBe("video");
    expect(mediaKindFor("video/mp4", 3 * 1024 ** 3)).toBeNull();
    expect(mediaKindFor("image/svg+xml", 10)).toBeNull();
    expect(mediaKindFor("text/vtt", 10)).toBe("captions");
    expect(mediaKindFor("application/pdf", 0)).toBeNull();
  });

  it("moves items and ignores invalid moves", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b"], 0, 5)).toEqual(["a", "b"]);
  });

  it("creates readable slugs", () => {
    expect(slugify("Mentale Fitness für Jugendliche")).toBe("mentale-fitness-fuer-jugendliche");
    expect(slugify("  !!  ")).toBe("");
  });

  it("drops empty translations and rejects duplicate locales", () => {
    expect(filledTranslations([{ title: "A" }, { title: " " }])).toHaveLength(1);
    const base = {
      id: null,
      slug: "abc",
      scene: "teal",
      audience: "all",
      contentLocale: "de",
      unlockMode: "monthly",
      coverId: null,
    } as const;
    const tr = { locale: "de" as const, title: "A", description: "", audience_label: "" };
    expect(programSchema.safeParse({ ...base, translations: [tr] }).success).toBe(true);
    expect(programSchema.safeParse({ ...base, translations: [tr, tr] }).success).toBe(false);
    expect(programSchema.safeParse({ ...base, slug: "Ab C", translations: [tr] }).success).toBe(false);
  });

  it("allows media only for matching content kinds", () => {
    const content = {
      id: null,
      moduleId: ID,
      kind: "text",
      audience: "learner",
      mediaId: ASSET,
      captionsId: null,
      durationSeconds: null,
      isRequired: true,
      translations: [{ locale: "de", title: "T", body: "", learning_goals: [] }],
    } as const;
    expect(contentSchema.safeParse(content).success).toBe(false);
    expect(contentSchema.safeParse({ ...content, kind: "video" }).success).toBe(true);
    expect(contentSchema.safeParse({ ...content, kind: "audio", captionsId: ASSET }).success).toBe(false);
  });
});

describe("exercise builder", () => {
  it("builds valid definitions for every type from a filled draft", () => {
    const draft = {
      ...draftFrom(undefined),
      prompt: "Frage",
      options: [
        { id: "o1", label: "A" },
        { id: "o2", label: "B" },
      ],
      pairs: [
        { id: "o1", left: "L1", right: "R1" },
        { id: "o2", left: "L2", right: "R2" },
      ],
    };
    for (const type of Object.keys(definitionSchemas) as (keyof typeof definitionSchemas)[]) {
      expect(definitionSchemas[type].safeParse(definitionFrom(type, draft)).success, type).toBe(true);
    }
  });

  it("omits empty optional fields and round-trips stored definitions", () => {
    const def = definitionFrom("free_text", { ...draftFrom(undefined), prompt: "P", hint: " " });
    expect(def).toEqual({ prompt: "P", hint: undefined, placeholder: undefined, maxLength: undefined });
    const stored = { prompt: "P", items: [{ id: "o1", label: "X" }] };
    expect(definitionFrom("checklist", draftFrom(stored))).toMatchObject(stored);
  });

  it("rejects invalid definitions on save", () => {
    const bad = { prompt: "P", options: [{ id: "o1", label: "nur eine" }] };
    expect(
      exerciseSchema.safeParse({
        id: null,
        contentId: ID,
        type: "single_choice",
        translations: [{ locale: "de", definition: bad }],
      }).success,
    ).toBe(false);
  });

  it("generates option ids shared across languages", () => {
    expect(nextOptionId([{ id: "o1" }, { id: "o2" }])).toBe("o3");
    expect(nextOptionId([{ id: "o3" }])).toBe("o2");
    expect(nextOptionId([{ id: "o2" }, { id: "o3" }])).toBe("o4");
  });
});

describe("sortable list", () => {
  it("reorders with the keyboard buttons and announces the new position", async () => {
    const onReorder = vi.fn();
    render(
      <NextIntlClientProvider locale="de" messages={de}>
        <SortableList
          items={[
            { id: "a", name: "Erstes" },
            { id: "b", name: "Zweites" },
          ]}
          label="Liste"
          itemLabel={(i) => i.name}
          onReorder={onReorder}
          renderItem={(i) => <span>{i.name}</span>}
        />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("button", { name: "Erstes nach oben" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Erstes nach unten" }));
    expect(onReorder).toHaveBeenCalledWith(["b", "a"]);
    expect(screen.getByText("Erstes ist jetzt an Position 2.")).toBeInTheDocument();
  });
});

describe("support", () => {
  it("accepts only images and PDFs up to 5 MB", () => {
    expect(attachmentProblem({ type: "image/png", size: 100 })).toBeNull();
    expect(attachmentProblem({ type: "application/zip", size: 100 })).toBe("type");
    expect(attachmentProblem({ type: "application/pdf", size: 6 * 1024 * 1024 })).toBe("size");
  });

  it("validates ticket input", () => {
    expect(ticketSchema.safeParse({ topic: "privacy", subject: "Frage", body: "Text" }).success).toBe(true);
    expect(ticketSchema.safeParse({ topic: "privacy", subject: "ab", body: "Text" }).success).toBe(false);
    expect(ticketSchema.safeParse({ topic: "billing", subject: "Frage", body: "Text" }).success).toBe(false);
  });

  it("shows help topics by role and always the privacy section", () => {
    const student = faqFor(["student"]);
    expect(student.map((s) => s.key)).toContain("privacy");
    expect(student.flatMap((s) => s.items)).toContain("studentForgotPin");
    expect(student.flatMap((s) => s.items)).not.toContain("parentCode");
    const teacher = faqFor(["teacher"]).flatMap((s) => s.items);
    expect(teacher).toContain("parentCode");
    expect(teacher).not.toContain("studentForgotPin");
  });

  it("has help texts for every topic in both languages", async () => {
    const en = (await import("../../messages/en.json")).default;
    for (const role of ["student", "teacher", "parent", "private", "admin"] as const) {
      for (const section of faqFor([role])) {
        expect(de.help.sections).toHaveProperty(section.key);
        for (const item of section.items) {
          expect(de.help.faq).toHaveProperty(item);
          expect(en.help.faq).toHaveProperty(item);
        }
      }
    }
  });
});
