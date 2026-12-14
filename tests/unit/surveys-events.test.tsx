import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { ToastProvider } from "@/components/ui/toast";
import { buildIcs, icsDate, icsEscape, icsFold } from "@/features/events/ics";
import { AUDIENCE_FOR_SCOPE, EVENT_CATEGORIES, eventSchema, isMeetingUrl, monthRange } from "@/features/events/schemas";
import { feedbackSchema } from "@/features/feedback/schemas";
import { emptyQuestion, nextOptionKey } from "@/features/surveys/components/survey-builder";
import { SurveyResponse } from "@/features/surveys/components/survey-response";
import { SurveyResultsView } from "@/features/surveys/components/survey-results";
import {
  answersSchema,
  missingRequired,
  questionSchema,
  summaryRows,
  surveySchema,
  type SurveyQuestion,
  type SurveyResults,
} from "@/features/surveys/schemas";
import { toCsv } from "@/features/students/import-utils";

vi.mock("@/features/surveys/actions", () => ({ submitSurveyAction: vi.fn(), saveSurveyAction: vi.fn() }));
vi.mock("@/features/events/actions", () => ({}));
vi.mock("@/features/feedback/actions", () => ({}));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const ID = "11111111-1111-4111-8111-111111111111";
const Q1 = "22222222-2222-4222-8222-222222222222";
const Q2 = "33333333-3333-4333-8333-333333333333";

function withIntl(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="de" messages={de} timeZone="Europe/Vienna">
      <ToastProvider closeLabel="Schließen">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );
}

describe("iCalendar export", () => {
  it("escapes text per RFC 5545", () => {
    expect(icsEscape("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("formats UTC timestamps", () => {
    expect(icsDate("2026-12-14T09:30:00.000Z")).toBe("20261214T093000Z");
  });

  it("folds long lines without splitting characters", () => {
    const folded = icsFold("SUMMARY:" + "ä".repeat(80));
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe("SUMMARY:" + "ä".repeat(80));
  });

  it("builds a calendar with cancelled status and no attendee data", () => {
    const ics = buildIcs(
      [
        {
          id: ID,
          title: "[TEST] Projekttag, Aula",
          description: "Zeile 1\nZeile 2",
          location: "Aula; Haus B",
          meetingUrl: "https://meet.example.test/raum",
          startsAt: "2026-12-14T09:00:00Z",
          endsAt: "2026-12-14T11:00:00Z",
          status: "cancelled",
        },
      ],
      { name: "RESO", host: "reso.test", now: new Date("2026-12-01T00:00:00Z") },
    );
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain(`UID:${ID}@reso.test`);
    expect(ics).toContain("SUMMARY:[TEST] Projekttag\\, Aula");
    expect(ics).toContain("LOCATION:Aula\\; Haus B");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics).toContain("DTSTART:20261214T090000Z");
    expect(ics).not.toMatch(/ATTENDEE|ORGANIZER/);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});

describe("event schema", () => {
  const base = {
    id: null,
    scope: "class" as const,
    schoolId: null,
    classId: ID,
    audience: ["student" as const],
    category: "workshop" as const,
    title: "Workshop",
    description: "",
    location: "",
    meetingUrl: "",
    startsAt: "2026-12-20T09:00:00.000Z",
    endsAt: "2026-12-20T10:00:00.000Z",
    registration: "open" as const,
    capacity: 20,
    registrationClosesAt: null,
  };

  it("accepts a valid class event", () => {
    expect(eventSchema.safeParse(base).success).toBe(true);
  });

  it("allows only https meeting links", () => {
    expect(isMeetingUrl("https://meet.example.org/x")).toBe(true);
    expect(isMeetingUrl("http://meet.example.org/x")).toBe(false);
    expect(isMeetingUrl("javascript:alert(1)")).toBe(false);
    expect(isMeetingUrl('https://x.org/"><script>')).toBe(false);
    expect(eventSchema.safeParse({ ...base, meetingUrl: "http://x.org" }).success).toBe(false);
  });

  it("rejects audiences that do not fit the scope", () => {
    expect(AUDIENCE_FOR_SCOPE.class).toEqual(["student", "parent"]);
    expect(eventSchema.safeParse({ ...base, audience: ["teacher"] }).success).toBe(false);
    expect(eventSchema.safeParse({ ...base, scope: "global", classId: null, audience: ["teacher"] }).success).toBe(
      true,
    );
  });

  it("checks times (order, max. 14 days, deadline before end)", () => {
    expect(eventSchema.safeParse({ ...base, endsAt: base.startsAt }).success).toBe(false);
    expect(eventSchema.safeParse({ ...base, endsAt: "2027-01-10T10:00:00.000Z" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...base, registrationClosesAt: "2026-12-21T00:00:00.000Z" }).success).toBe(false);
  });

  it("computes month ranges with buffer and neighbours", () => {
    const r = monthRange("2026-01");
    expect(r.month).toBe("2026-01");
    expect(r.prev).toBe("2025-12");
    expect(r.next).toBe("2026-02");
    expect(r.from.toISOString()).toBe("2025-12-31T00:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-02-02T00:00:00.000Z");
    expect(monthRange("2026-13", new Date("2026-05-10T00:00:00Z")).month).toBe("2026-05");
  });

  it("has labels for every category in both languages", () => {
    for (const c of EVENT_CATEGORIES) {
      expect(de.events.categories[c]).toBeTruthy();
      expect(en.events.categories[c]).toBeTruthy();
    }
  });
});

describe("survey schemas", () => {
  const question = {
    ...emptyQuestion("single_choice"),
    prompt: "Tempo",
    options: [
      { id: "o1", label: "Langsam" },
      { id: "o2", label: "Passt" },
    ],
  };
  const survey = {
    id: null,
    scope: "class" as const,
    schoolId: null,
    classId: ID,
    audience: ["student" as const],
    anonymous: true,
    title: "Umfrage",
    description: "",
    opensAt: null,
    closesAt: null,
    recurrence: "none" as const,
    questions: [question],
  };

  it("keeps surveys for students anonymous", () => {
    expect(surveySchema.safeParse(survey).success).toBe(true);
    expect(surveySchema.safeParse({ ...survey, anonymous: false }).success).toBe(false);
    expect(
      surveySchema.safeParse({ ...survey, scope: "global", classId: null, audience: ["parent"], anonymous: false })
        .success,
    ).toBe(true);
  });

  it("validates questions", () => {
    expect(questionSchema.safeParse(question).success).toBe(true);
    expect(questionSchema.safeParse({ ...question, options: [question.options[0]] }).success).toBe(false);
    expect(questionSchema.safeParse({ ...question, options: [question.options[0], question.options[0]] }).success).toBe(
      false,
    );
    expect(
      questionSchema.safeParse({ ...emptyQuestion("scale"), prompt: "x", scale_min: 5, scale_max: 5 }).success,
    ).toBe(false);
    expect(questionSchema.safeParse({ ...emptyQuestion("free_text"), prompt: "x" }).success).toBe(true);
  });

  it("creates unique option keys", () => {
    expect(nextOptionKey([{ id: "o1" }, { id: "o3" }])).toBe("o4");
    expect(nextOptionKey([{ id: "o2" }])).toBe("o3");
  });

  it("validates answers and finds missing required ones", () => {
    expect(answersSchema.safeParse({ [Q1]: { choices: ["o1"] }, [Q2]: { text: "hi" } }).success).toBe(true);
    expect(answersSchema.safeParse({ "not-a-uuid": { scale: 1 } }).success).toBe(false);
    const qs: SurveyQuestion[] = [
      { ...emptyQuestion("single_choice"), id: Q1, prompt: "a", required: true } as SurveyQuestion,
      { ...emptyQuestion("free_text"), id: Q2, prompt: "b", required: false } as SurveyQuestion,
    ];
    expect(missingRequired(qs, {})).toEqual([Q1]);
    expect(missingRequired(qs, { [Q1]: { choices: [] } })).toEqual([Q1]);
    expect(missingRequired(qs, { [Q1]: { choices: ["o1"] } })).toEqual([]);
  });
});

const results: SurveyResults = {
  id: ID,
  title: "Umfrage",
  is_anonymous: true,
  recurrence: "none",
  round: "2000-01-01",
  responses: 6,
  hidden: false,
  text_hidden: true,
  rounds: ["2000-01-01"],
  questions: [
    {
      id: Q1,
      kind: "single_choice",
      prompt: "Tempo",
      options: [
        { id: "o1", label: "=Langsam" },
        { id: "o2", label: "Passt" },
      ],
      scale_min: null,
      scale_max: null,
      min_label: null,
      max_label: null,
      answered: 6,
      counts: { o1: 2, o2: 4 },
      average: null,
      texts: null,
    },
    {
      id: Q2,
      kind: "free_text",
      prompt: "Wünsche",
      options: [],
      scale_min: null,
      scale_max: null,
      min_label: null,
      max_label: null,
      answered: 3,
      counts: null,
      average: null,
      texts: null,
    },
  ],
};

describe("survey results", () => {
  it("exports anonymous surveys only as a summary without free text", () => {
    const rows = summaryRows(results, { question: "F", answer: "A", count: "N", average: "Ø", texts: "Freitext" });
    expect(rows).toEqual([
      ["F", "A", "N"],
      ["1. Tempo", "=Langsam", "2"],
      ["1. Tempo", "Passt", "4"],
      ["2. Wünsche", "Freitext", "3"],
    ]);
    // Formel-Injektion wird beim CSV entschärft.
    expect(toCsv(rows)).toContain("'=Langsam");
  });

  it("shows nothing below the minimum group size", () => {
    withIntl(<SurveyResultsView results={{ ...results, hidden: true, responses: 3, questions: [] }} />);
    expect(screen.getByText(/ab 5 Antworten/)).toBeInTheDocument();
    expect(screen.queryByText("Tempo", { exact: false })).not.toBeInTheDocument();
  });

  it("hides free text below ten responses", () => {
    withIntl(<SurveyResultsView results={results} />);
    expect(screen.getByText(/Freitexte werden ab 10 Antworten angezeigt/)).toBeInTheDocument();
  });
});

describe("survey response", () => {
  it("asks for required answers before submitting", async () => {
    const qs: SurveyQuestion[] = [
      {
        id: Q1,
        kind: "single_choice",
        prompt: "Tempo",
        options: [
          { id: "o1", label: "Langsam" },
          { id: "o2", label: "Passt" },
        ],
        scale_min: null,
        scale_max: null,
        min_label: null,
        max_label: null,
        required: true,
      },
    ];
    withIntl(<SurveyResponse surveyId={ID} questions={qs} anonymous />);
    expect(screen.getByText(/ohne Namen und ohne Datum/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Absenden" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Bitte beantworte diese Frage.");
  });
});

describe("feedback schema", () => {
  it("needs a rating or text and a matching target", () => {
    const base = { targetType: "app" as const, targetId: null, kind: "feedback" as const, rating: 4, body: "" };
    expect(feedbackSchema.safeParse(base).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...base, rating: null, body: "  " }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, targetId: ID }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, targetType: "content", targetId: ID }).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
  });
});
