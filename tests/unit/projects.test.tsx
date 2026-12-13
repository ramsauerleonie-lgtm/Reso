import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import de from "../../messages/de.json";
import {
  httpsUrl,
  isProjectTab,
  materialSchema,
  partnershipDecisionSchema,
  projectSchema,
  resultSchema,
  taskProgress,
} from "@/features/projects/schemas";
import type { ProjectDetail, ProjectResult, ResultDetail } from "@/features/projects/queries";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const ME = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const TASK_MINE = "44444444-4444-4444-8444-444444444444";
const TASK_OTHER = "55555555-5555-4555-8555-555555555555";
const RESULT = "66666666-6666-4666-8666-666666666666";

describe("project schemas", () => {
  it("accepts only https links without markup", () => {
    expect(httpsUrl.safeParse("https://example.org/plan").success).toBe(true);
    expect(httpsUrl.safeParse("").success).toBe(true);
    expect(httpsUrl.safeParse("http://example.org").success).toBe(false);
    expect(httpsUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(httpsUrl.safeParse('https://example.org/"><script>').success).toBe(false);
  });

  it("requires a link or a note for materials", () => {
    const base = { projectId: PROJECT, materialId: null, title: "Plan" };
    expect(materialSchema.safeParse({ ...base, url: "", note: "" }).success).toBe(false);
    expect(materialSchema.safeParse({ ...base, url: "", note: "Kräuter rechts" }).success).toBe(true);
  });

  it("checks titles and date order", () => {
    const base = { title: "Garten", description: "", goals: "", theme: "sustainability" as const };
    expect(projectSchema.safeParse({ ...base, startsOn: "2026-12-10", endsOn: "2026-12-01" }).success).toBe(false);
    expect(projectSchema.safeParse({ ...base, startsOn: "2026-12-01", endsOn: "2026-12-10" }).success).toBe(true);
    expect(projectSchema.safeParse({ ...base, title: "ab", startsOn: null, endsOn: null }).success).toBe(false);
    expect(projectSchema.safeParse({ ...base, theme: "ranking", startsOn: null, endsOn: null }).success).toBe(false);
  });

  it("limits result sections to text with headings", () => {
    const base = {
      projectId: PROJECT,
      resultId: null,
      kind: "presentation" as const,
      title: "Unser Garten",
      summary: "",
      teamId: null,
    };
    expect(resultSchema.safeParse({ ...base, sections: [{ heading: "Start", body: "Text" }] }).success).toBe(true);
    expect(resultSchema.safeParse({ ...base, sections: [{ heading: "", body: "Text" }] }).success).toBe(false);
    expect(
      resultSchema.safeParse({ ...base, sections: Array.from({ length: 21 }, () => ({ heading: "x", body: "" })) })
        .success,
    ).toBe(false);
  });

  it("requires a responsible teacher when the partner school approves", () => {
    const base = { partnershipId: PROJECT, side: "partner" as const, approve: true };
    expect(partnershipDecisionSchema.safeParse({ ...base, leadId: null }).success).toBe(false);
    expect(partnershipDecisionSchema.safeParse({ ...base, leadId: ME }).success).toBe(true);
    expect(partnershipDecisionSchema.safeParse({ ...base, side: "owner", leadId: null }).success).toBe(true);
  });

  it("computes progress from tasks only", () => {
    expect(taskProgress(0, 0)).toBe(0);
    expect(taskProgress(1, 3)).toBe(33);
    expect(taskProgress(5, 3)).toBe(100);
    expect(isProjectTab("results")).toBe(true);
    expect(isProjectTab("ranking")).toBe(false);
  });
});

const setTaskStatus = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const };
});
const shareResult = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const };
});

vi.mock("@/features/projects/actions", () => ({
  setTaskStatusAction: (...args: unknown[]) => setTaskStatus(...args),
  shareResultAction: (...args: unknown[]) => shareResult(...args),
  saveTaskAction: vi.fn(async () => ({ ok: true })),
  deleteTaskAction: vi.fn(async () => ({ ok: true })),
  saveMilestoneAction: vi.fn(async () => ({ ok: true })),
  setMilestoneDoneAction: vi.fn(async () => ({ ok: true })),
  deleteMilestoneAction: vi.fn(async () => ({ ok: true })),
  saveResultAction: vi.fn(async () => ({ ok: true, data: { id: RESULT } })),
  setResultStatusAction: vi.fn(async () => ({ ok: true })),
  deleteResultAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const { TaskBoard } = await import("@/features/projects/components/tasks");
const { PresentationView, ResultActions, ResultEditor } = await import("@/features/projects/components/results");
const { ToastProvider } = await import("@/components/ui/toast");

function withIntl(ui: React.ReactNode) {
  return (
    <NextIntlClientProvider locale="de" messages={de} timeZone="Europe/Vienna">
      <ToastProvider closeLabel="Schließen">{ui}</ToastProvider>
    </NextIntlClientProvider>
  );
}

function project(overrides: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    id: PROJECT,
    title: "Garten der Wertschätzung",
    description: null,
    goals: null,
    theme: "sustainability",
    status: "active",
    startsOn: null,
    endsOn: null,
    isDemo: true,
    classId: null,
    className: null,
    role: "member",
    isOwnerLead: false,
    myTeamId: null,
    partnered: false,
    schools: [],
    teams: [],
    milestones: [],
    materials: [],
    pendingComments: 0,
    members: [
      {
        userId: ME,
        name: "Mia [DEMO]",
        role: "member",
        schoolId: PROJECT,
        schoolName: "Demo",
        teamId: null,
        isMe: true,
        manageable: false,
      },
      {
        userId: OTHER,
        name: "Ben [DEMO]",
        role: "member",
        schoolId: PROJECT,
        schoolName: "Demo",
        teamId: null,
        isMe: false,
        manageable: false,
      },
    ],
    tasks: [
      {
        id: TASK_MINE,
        title: "Erde besorgen",
        description: "<b>kein HTML</b>",
        status: "todo",
        teamId: null,
        assigneeId: ME,
        assigneeName: "Mia [DEMO]",
        milestoneId: null,
        dueOn: null,
        doneAt: null,
        canEdit: true,
        canSetStatus: true,
        comments: 0,
      },
      {
        id: TASK_OTHER,
        title: "Plakat gestalten",
        description: null,
        status: "doing",
        teamId: null,
        assigneeId: OTHER,
        assigneeName: "Ben [DEMO]",
        milestoneId: null,
        dueOn: null,
        doneAt: null,
        canEdit: false,
        canSetStatus: false,
        comments: 2,
      },
    ],
    ...overrides,
  };
}

describe("TaskBoard", () => {
  beforeEach(() => setTaskStatus.mockClear());

  it("lets people change only tasks they may update and renders text as text", async () => {
    render(withIntl(<TaskBoard project={project()} />));
    expect(screen.getByText("<b>kein HTML</b>")).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Status von „Erde besorgen“" })).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Status von „Plakat gestalten“" })).not.toBeInTheDocument();
    const done = within(screen.getByRole("radiogroup", { name: "Status von „Erde besorgen“" })).getByRole("radio", {
      name: "Erledigt",
    });
    await userEvent.click(done);
    await waitFor(() => expect(setTaskStatus).toHaveBeenCalledWith(TASK_MINE, "done"));
  });

  it("filters to my tasks", async () => {
    render(withIntl(<TaskBoard project={project()} />));
    await userEvent.click(screen.getByRole("radio", { name: "Meine" }));
    expect(screen.getByText("Erde besorgen")).toBeInTheDocument();
    expect(screen.queryByText("Plakat gestalten")).not.toBeInTheDocument();
  });

  it("hides editing in archived projects", () => {
    render(withIntl(<TaskBoard project={project({ status: "archived" })} />));
    expect(screen.queryByRole("button", { name: /Neue Aufgabe/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Status von „Erde besorgen“" })).not.toBeInTheDocument();
  });
});

function result(overrides: Partial<ResultDetail> = {}): ResultDetail {
  return {
    id: RESULT,
    projectId: PROJECT,
    projectTitle: "Garten der Wertschätzung",
    theme: "sustainability",
    kind: "presentation",
    title: "Unser Garten",
    summary: null,
    sections: [
      { heading: "Start", body: "So sah es aus." },
      { heading: "Heute", body: "Es blüht." },
    ],
    status: "draft",
    visibility: "members",
    teamName: null,
    teamId: null,
    updatedAt: "2026-12-13T10:00:00.000Z",
    isMember: true,
    canEdit: true,
    isLead: true,
    hasClass: false,
    ...overrides,
  };
}

describe("results", () => {
  beforeEach(() => shareResult.mockClear());

  it("steps through a presentation", async () => {
    render(withIntl(<PresentationView title="Unser Garten" sections={result().sections} />));
    expect(screen.getByText("Folie 1 von 2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Weiter/ }));
    expect(screen.getByRole("heading", { name: "Heute" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Weiter/ })).toBeDisabled();
  });

  it("does not offer sharing drafts or class visibility without a class", () => {
    render(withIntl(<ResultActions result={result()} canDelete />));
    expect(screen.getByText("Freigeben geht erst, wenn das Ergebnis als fertig markiert ist.")).toBeInTheDocument();
    const select = screen.getByLabelText("Sichtbarkeit") as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(["members", "school"]);
  });

  it("lets the teacher share a final result", async () => {
    render(withIntl(<ResultActions result={result({ status: "final", hasClass: true })} canDelete={false} />));
    await userEvent.selectOptions(screen.getByLabelText("Sichtbarkeit"), "class");
    await userEvent.click(screen.getByRole("button", { name: "Sichtbarkeit speichern" }));
    await waitFor(() => expect(shareResult).toHaveBeenCalledWith(RESULT, "class"));
  });

  it("warns learners that editing a shared result withdraws the share", () => {
    const shared: ProjectResult = { ...result({ visibility: "class", status: "final" }), canEdit: true };
    render(withIntl(<ResultEditor projectId={PROJECT} teams={[]} result={shared} isLead={false} />));
    expect(screen.getByRole("note")).toHaveTextContent("wieder nur für Projektmitglieder sichtbar");
  });
});
