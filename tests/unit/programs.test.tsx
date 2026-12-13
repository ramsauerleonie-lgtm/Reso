import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import de from "../../messages/de.json";
import { isAnswered, parseAnswer, parseExercise, validateAnswer, type Exercise } from "@/features/programs/definitions";
import { formatTime, mediaUrl, resumePosition } from "@/features/programs/media-utils";

const saveAnswer = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const, savedAt: "2026-12-13T10:00:00Z" };
});
const recordProgress = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const, status: "completed" };
});
vi.mock("@/features/programs/actions", () => ({
  saveExerciseAnswerAction: (...args: unknown[]) => saveAnswer(...args),
  recordProgressAction: (...args: unknown[]) => recordProgress(...args),
  saveModuleNoteAction: vi.fn(async () => ({ ok: true })),
  toggleBookmarkAction: vi.fn(async () => ({ ok: true })),
  resetProgressAction: vi.fn(async () => ({ ok: true })),
}));

const { ExerciseField } = await import("@/features/programs/components/exercise-field");
const { AudioPlayer } = await import("@/features/programs/components/audio-player");
const { VideoPlayer } = await import("@/features/programs/components/video-player");

function withIntl(ui: React.ReactNode) {
  return (
    <NextIntlClientProvider locale="de" messages={de} timeZone="Europe/Vienna">
      {ui}
    </NextIntlClientProvider>
  );
}

const single = parseExercise({
  id: "e1",
  type: "single_choice",
  position: 1,
  definition: {
    prompt: "Wähle",
    options: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
    ],
  },
}) as Exercise;

describe("exercise definitions", () => {
  it("parses valid definitions and rejects invalid ones instead of guessing", () => {
    expect(single?.type).toBe("single_choice");
    expect(
      parseExercise({ id: "x", type: "single_choice", position: 1, definition: { prompt: "Nur eine", options: [] } }),
    ).toBeNull();
    expect(parseExercise({ id: "x", type: "unknown", position: 1, definition: { prompt: "?" } })).toBeNull();
    expect(
      parseExercise({ id: "x", type: "scale", position: 1, definition: { prompt: "Skala", min: 5, max: 1 } }),
    ).toBeNull();
  });

  it("validates answers against the exercise", () => {
    expect(validateAnswer(single, { kind: "choice", selected: ["a"] })).toBe(true);
    expect(validateAnswer(single, { kind: "choice", selected: ["a", "b"] })).toBe(false);
    expect(validateAnswer(single, { kind: "choice", selected: ["z"] })).toBe(false);
    expect(validateAnswer(single, { kind: "text", text: "a" })).toBe(false);
    const scale = parseExercise({
      id: "s",
      type: "scale",
      position: 1,
      definition: { prompt: "Skala", min: 1, max: 5 },
    })!;
    expect(validateAnswer(scale, { kind: "scale", value: 3 })).toBe(true);
    expect(validateAnswer(scale, { kind: "scale", value: 9 })).toBe(false);
    const match = parseExercise({
      id: "m",
      type: "matching",
      position: 1,
      definition: {
        prompt: "Zuordnen",
        pairs: [
          { id: "a", left: "A", right: "1" },
          { id: "b", left: "B", right: "2" },
        ],
      },
    })!;
    expect(validateAnswer(match, { kind: "matching", matches: { a: "b" } })).toBe(true);
    expect(validateAnswer(match, { kind: "matching", matches: { a: "zz" } })).toBe(false);
  });

  it("parses stored answers safely", () => {
    expect(parseAnswer({ kind: "text", text: "hi" })).toEqual({ kind: "text", text: "hi" });
    expect(parseAnswer({ kind: "text" })).toBeNull();
    expect(parseAnswer("nope")).toBeNull();
    expect(isAnswered({ kind: "text", text: "  " })).toBe(false);
    expect(isAnswered({ kind: "choice", selected: ["a"] })).toBe(true);
  });
});

describe("media utils", () => {
  it("formats times and resumes sensibly", () => {
    expect(formatTime(504)).toBe("08:24");
    expect(formatTime(3725)).toBe("1:02:05");
    expect(formatTime(Number.NaN)).toBe("00:00");
    expect(resumePosition(120, 504)).toBe(120);
    expect(resumePosition(502, 504)).toBe(0);
    expect(resumePosition(10, Number.NaN)).toBe(10);
  });

  it("builds media URLs without exposing storage paths", () => {
    expect(mediaUrl("abc")).toBe("/api/media/abc");
    expect(mediaUrl("abc", { captions: true })).toBe("/api/media/abc?variant=captions");
    expect(mediaUrl("abc", { download: true })).toBe("/api/media/abc?download=1");
  });
});

describe("ExerciseField", () => {
  beforeEach(() => saveAnswer.mockClear());

  it("saves a choice immediately and shows the saved state", async () => {
    render(withIntl(<ExerciseField exercise={single} />));
    await userEvent.click(screen.getByRole("radio", { name: "B" }));
    await waitFor(() => expect(saveAnswer).toHaveBeenCalledWith("e1", { kind: "choice", selected: ["b"] }));
    expect(await screen.findByText("Gespeichert")).toBeInTheDocument();
  });

  it("marks reflections as private", () => {
    const reflection = parseExercise({
      id: "r",
      type: "reflection",
      position: 1,
      definition: { prompt: "Was nimmst du mit?" },
    })!;
    render(withIntl(<ExerciseField exercise={reflection} />));
    expect(screen.getByText("Privat – nur du siehst deine Antwort.")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Was nimmst du mit?" })).toBeInTheDocument();
  });

  it("offers an accessible select per pair for matching", () => {
    const match = parseExercise({
      id: "m",
      type: "matching",
      position: 1,
      definition: {
        prompt: "Zuordnen",
        pairs: [
          { id: "a", left: "Begriff A", right: "Erklärung A" },
          { id: "b", left: "Begriff B", right: "Erklärung B" },
        ],
      },
    })!;
    render(withIntl(<ExerciseField exercise={match} />));
    expect(screen.getByRole("combobox", { name: "Begriff A" })).toBeInTheDocument();
  });
});

describe("media players", () => {
  beforeEach(() => recordProgress.mockClear());

  it("video player exposes labelled controls and records completion", async () => {
    render(
      withIntl(
        <VideoPlayer
          contentId="c1"
          src="/api/media/c1"
          captionsSrc="/api/media/c1?variant=captions"
          captionsLang="de"
          title="Einführung"
          durationSeconds={504}
          initialPosition={0}
          completed={false}
          track
        />,
      ),
    );
    for (const name of ["Abspielen", "Ton aus", "Untertitel", "Vollbild", "Position", "Wiedergabegeschwindigkeit"]) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole("button", { name: "Video abschließen" }));
    await waitFor(() =>
      expect(recordProgress).toHaveBeenCalledWith({ contentId: "c1", positionSeconds: 0, completed: true }),
    );
    expect(await screen.findByText("Abgeschlossen")).toBeInTheDocument();
  });

  it("preview mode does not offer completion", () => {
    render(
      withIntl(
        <AudioPlayer
          contentId="c2"
          src="/api/media/c2"
          title="Audio"
          programTitle="Programm"
          durationSeconds={730}
          initialPosition={0}
          completed={false}
          track={false}
        />,
      ),
    );
    expect(screen.queryByRole("button", { name: "Als abgeschlossen markieren" })).toBeNull();
    expect(screen.getByText("Vorschau – dein Fortschritt wird hier nicht gespeichert.")).toBeInTheDocument();
  });

  it("audio player dims the screen and can be undimmed", async () => {
    render(
      withIntl(
        <AudioPlayer
          contentId="c2"
          src="/api/media/c2"
          title="Audio"
          programTitle="Programm"
          durationSeconds={730}
          initialPosition={0}
          completed={false}
          track
        />,
      ),
    );
    await userEvent.click(screen.getByRole("switch", { name: "Bildschirm beim Hören dimmen" }));
    const overlay = screen.getByRole("button", { name: "Bildschirm wieder aufhellen" });
    await userEvent.click(overlay);
    expect(screen.queryByRole("button", { name: "Bildschirm wieder aufhellen" })).toBeNull();
    expect(screen.getByLabelText("15 Sekunden zurück")).toBeInTheDocument();
  });
});
