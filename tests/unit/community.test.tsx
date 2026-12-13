import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import de from "../../messages/de.json";
import {
  isGlobalGroup,
  isStudentSpace,
  pollSchema,
  postSchema,
  reportSchema,
  restrictSchema,
  revealSchema,
} from "@/features/community/schemas";
import type { Post } from "@/features/community/queries";

const GROUP = "11111111-1111-4111-8111-111111111111";
const POST = "22222222-2222-4222-8222-222222222222";
const AUTHOR = "33333333-3333-4333-8333-333333333333";

describe("community schemas", () => {
  it("trims and limits post bodies", () => {
    const ok = postSchema.parse({ groupId: GROUP, category: "exchange", body: "  Hallo  " });
    expect(ok.body).toBe("Hallo");
    expect(ok.anonymous).toBe(false);
    expect(postSchema.safeParse({ groupId: GROUP, category: "exchange", body: "   " }).success).toBe(false);
    expect(postSchema.safeParse({ groupId: GROUP, category: "exchange", body: "x".repeat(2001) }).success).toBe(false);
    expect(postSchema.safeParse({ groupId: "nope", category: "exchange", body: "x" }).success).toBe(false);
  });

  it("validates polls (2–6 distinct answers, 1–30 days)", () => {
    expect(pollSchema.safeParse({ question: "Was hilft?", options: ["A", "B"], days: 7 }).success).toBe(true);
    expect(pollSchema.safeParse({ question: "Was hilft?", options: ["A"], days: 7 }).success).toBe(false);
    expect(pollSchema.safeParse({ question: "Was hilft?", options: ["A", "a"], days: 7 }).success).toBe(false);
    expect(
      pollSchema.safeParse({ question: "Was hilft?", options: ["1", "2", "3", "4", "5", "6", "7"], days: null })
        .success,
    ).toBe(false);
    expect(pollSchema.safeParse({ question: "Was hilft?", options: ["A", "B"], days: 31 }).success).toBe(false);
  });

  it("requires reasons for revealing authors and restrictions", () => {
    expect(revealSchema.safeParse({ reportId: POST, reason: "kurz" }).success).toBe(false);
    expect(revealSchema.safeParse({ reportId: POST, reason: "Mobbingverdacht, Klärung nötig" }).success).toBe(true);
    expect(restrictSchema.safeParse({ userId: AUTHOR, days: 31, reason: "Wiederholte Beleidigungen" }).success).toBe(
      false,
    );
    expect(restrictSchema.safeParse({ userId: AUTHOR, days: 3, reason: "Wiederholte Beleidigungen" }).success).toBe(
      true,
    );
  });

  it("only accepts known report reasons", () => {
    expect(reportSchema.safeParse({ type: "post", id: POST, reason: "bullying" }).success).toBe(true);
    expect(reportSchema.safeParse({ type: "post", id: POST, reason: "dislike" }).success).toBe(false);
    expect(reportSchema.parse({ type: "message", id: POST, reason: "spam", note: "  " }).note).toBeNull();
  });

  it("classifies group kinds", () => {
    expect(isGlobalGroup("students_global")).toBe(true);
    expect(isGlobalGroup("class")).toBe(false);
    expect(isStudentSpace("teachers")).toBe(false);
    expect(isStudentSpace("class")).toBe(true);
  });
});

const setReaction = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const };
});
const createPost = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const, data: { id: POST, pending: true } };
});
const report = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const };
});

vi.mock("@/features/community/actions", () => ({
  setReactionAction: (...args: unknown[]) => setReaction(...args),
  createPostAction: (...args: unknown[]) => createPost(...args),
  reportAction: (...args: unknown[]) => report(...args),
  toggleSaveAction: vi.fn(async () => ({ ok: true })),
  votePollAction: vi.fn(async () => ({ ok: true })),
  blockUserAction: vi.fn(async () => ({ ok: true })),
  deletePostAction: vi.fn(async () => ({ ok: true })),
  hidePostAction: vi.fn(async () => ({ ok: true })),
  moderateAction: vi.fn(async () => ({ ok: true })),
  updatePostAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const { PostCard } = await import("@/features/community/components/post-card");
const { Composer } = await import("@/features/community/components/composer");
const { ToastProvider } = await import("@/components/ui/toast");

function withIntl(ui: React.ReactNode) {
  return (
    <NextIntlClientProvider locale="de" messages={de} timeZone="Europe/Vienna">
      <ToastProvider closeLabel="Schließen">{ui}</ToastProvider>
    </NextIntlClientProvider>
  );
}

function post(overrides: Partial<Post> = {}): Post {
  return {
    id: POST,
    groupId: GROUP,
    category: "exchange",
    body: "Ich habe heute etwas Neues ausprobiert.\n<b>kein HTML</b>",
    anonymous: false,
    authorId: AUTHOR,
    authorName: "Mia",
    authorKind: "student",
    mine: false,
    status: "published",
    pinned: false,
    edited: false,
    createdAt: "2026-12-13T10:00:00.000Z",
    commentCount: 2,
    reactions: { heart: 3 },
    myReaction: null,
    saved: false,
    poll: null,
    ...overrides,
  };
}

describe("PostCard", () => {
  beforeEach(() => setReaction.mockClear());

  it("shows anonymous posts without any author information", () => {
    render(
      withIntl(
        <PostCard
          post={post({ anonymous: true, authorId: null, authorName: null, authorKind: null })}
          categoryLabel="Austausch"
          studentSpace
          canModerate={false}
        />,
      ),
    );
    expect(screen.getByText("Anonym")).toBeInTheDocument();
    expect(screen.queryByText("Mia")).not.toBeInTheDocument();
  });

  it("renders text as plain text and marks adults in student spaces as teachers", () => {
    render(
      withIntl(
        <PostCard
          post={post({ authorName: "Frau Demo", authorKind: "adult" })}
          categoryLabel="Austausch"
          studentSpace
          canModerate={false}
        />,
      ),
    );
    expect(screen.getByText("Lehrkraft")).toBeInTheDocument();
    expect(screen.getByText(/<b>kein HTML<\/b>/)).toBeInTheDocument();
    expect(document.querySelector("b")).toBeNull();
  });

  it("toggles appreciative reactions (counts only)", async () => {
    const user = userEvent.setup();
    render(withIntl(<PostCard post={post()} categoryLabel="Austausch" studentSpace canModerate={false} />));
    const heart = screen.getByRole("button", { name: "Herz, 3" });
    expect(heart).toHaveAttribute("aria-pressed", "false");
    await user.click(heart);
    await waitFor(() => expect(setReaction).toHaveBeenCalledWith(POST, "heart"));
  });

  it("explains pending posts and hides interactions until approval", () => {
    render(
      withIntl(
        <PostCard
          post={post({ status: "pending", mine: true })}
          categoryLabel="Austausch"
          studentSpace
          canModerate={false}
        />,
      ),
    );
    expect(screen.getByText("Wartet auf Freigabe")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Herz/ })).not.toBeInTheDocument();
  });

  it("reports a post with a reason", async () => {
    const user = userEvent.setup();
    render(withIntl(<PostCard post={post()} categoryLabel="Austausch" studentSpace canModerate={false} />));
    await user.click(screen.getByRole("button", { name: "Weitere Aktionen" }));
    await user.click(await screen.findByRole("menuitem", { name: "Melden" }));
    await user.click(await screen.findByRole("radio", { name: /Private Daten/ }));
    await user.click(screen.getByRole("button", { name: "Meldung senden" }));
    await waitFor(() =>
      expect(report).toHaveBeenCalledWith(expect.objectContaining({ type: "post", id: POST, reason: "personal_data" })),
    );
  });
});

describe("Composer", () => {
  it("posts anonymously into a pre-moderated group and confirms the review", async () => {
    const user = userEvent.setup();
    render(
      withIntl(
        <Composer
          groupId={GROUP}
          categories={[
            { key: "exchange", label: "Austausch" },
            { key: "question", label: "Fragen" },
          ]}
          allowAnonymous
          preModerated
        />,
      ),
    );
    expect(screen.getByText(/jeder Beitrag vor dem Erscheinen geprüft/)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Fragen" }));
    await user.type(screen.getByLabelText("Dein Beitrag"), "Wie lernt ihr für Tests?");
    await user.click(screen.getByRole("switch", { name: "Anonym posten" }));
    await user.click(screen.getByRole("button", { name: "Posten" }));
    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.objectContaining({
          groupId: GROUP,
          category: "question",
          body: "Wie lernt ihr für Tests?",
          anonymous: true,
          poll: null,
        }),
      ),
    );
    expect(await screen.findByText("Zur Prüfung gesendet")).toBeInTheDocument();
  });

  it("hides the anonymous switch when the group does not allow it", () => {
    render(
      withIntl(
        <Composer
          groupId={GROUP}
          categories={[{ key: "exchange", label: "Austausch" }]}
          allowAnonymous={false}
          preModerated={false}
        />,
      ),
    );
    expect(screen.queryByRole("switch", { name: "Anonym posten" })).not.toBeInTheDocument();
  });
});
