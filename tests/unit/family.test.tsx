import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import de from "../../messages/de.json";
import { COMMUNITY_ROLES, secondaryNavFor } from "@/components/layout/nav-config";
import { DEFAULT_PERIOD, dateOnly, isPeriod, percent, periodStart, pickChild } from "@/features/family/schemas";

const CHILD_A = "11111111-1111-4111-8111-111111111111";
const CHILD_B = "22222222-2222-4222-8222-222222222222";
const LINK = "33333333-3333-4333-8333-333333333333";

describe("family helpers", () => {
  const children = [
    { childId: CHILD_A, name: "Kind A" },
    { childId: CHILD_B, name: "Kind B" },
  ];

  it("picks the requested child only if it is linked", () => {
    expect(pickChild(children, CHILD_B)?.name).toBe("Kind B");
    expect(pickChild(children, "44444444-4444-4444-8444-444444444444")?.name).toBe("Kind A");
    expect(pickChild(children, "not-a-uuid")?.name).toBe("Kind A");
    expect(pickChild(children, ["x"])?.name).toBe("Kind A");
    expect(pickChild([], CHILD_A)).toBeNull();
  });

  it("accepts only the offered periods", () => {
    expect(isPeriod("4")).toBe(true);
    expect(isPeriod("26")).toBe(true);
    expect(isPeriod("520")).toBe(false);
    expect(isPeriod(undefined)).toBe(false);
    expect(DEFAULT_PERIOD).toBe("8");
  });

  it("computes period start and percentages", () => {
    expect(periodStart("2026-12-13", 1)).toBe("2026-12-07");
    expect(periodStart("2026-12-13", 4)).toBe("2026-11-16");
    expect(percent(1, 3)).toBe(33);
    expect(percent(0, 0)).toBe(0);
    expect(dateOnly("2026-12-13").toISOString()).toBe("2026-12-13T12:00:00.000Z");
  });
});

describe("navigation for private participants", () => {
  it("hides community, messages and projects for private participants (approved Phase 8)", () => {
    const keys = secondaryNavFor("private").map((i) => i.key);
    expect(keys).not.toContain("community");
    expect(keys).not.toContain("messages");
    expect(keys).not.toContain("projects");
    expect(keys).toContain("notifications");
    expect(COMMUNITY_ROLES).not.toContain("private");
  });

  it("keeps the exchange for school and family roles", () => {
    expect(secondaryNavFor("parent").map((i) => i.key)).toContain("messages");
    expect(secondaryNavFor("parent").map((i) => i.key)).not.toContain("projects");
    expect(secondaryNavFor("student").map((i) => i.key)).toEqual(
      expect.arrayContaining(["community", "messages", "projects"]),
    );
  });
});

const unlink = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const };
});
vi.mock("@/features/family/actions", () => ({
  unlinkChildAction: (...args: unknown[]) => unlink(...args),
}));

const { WeeklyChart } = await import("@/features/family/components/weekly-chart");
const { UnlinkChild } = await import("@/features/family/components/unlink-child");
const { ToastProvider } = await import("@/components/ui/toast");

function withIntl(ui: React.ReactNode) {
  return (
    <NextIntlClientProvider locale="de" messages={de} timeZone="Europe/Vienna">
      <ToastProvider closeLabel="Schließen">{ui}</ToastProvider>
    </NextIntlClientProvider>
  );
}

describe("WeeklyChart", () => {
  it("offers a table view with week and count only", () => {
    render(
      withIntl(
        <WeeklyChart
          childName="Kind A"
          weeks={[
            { weekStart: "2026-11-30", completed: 2 },
            { weekStart: "2026-12-07", completed: 0 },
          ]}
        />,
      ),
    );
    expect(screen.getByText("Abgeschlossene Lerneinheiten von Kind A pro Woche")).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent("Woche ab 30.11.2026");
    expect(rows[1]).toHaveTextContent("2");
    expect(screen.getByRole("columnheader", { name: "Lerneinheiten" })).toBeInTheDocument();
  });
});

describe("UnlinkChild", () => {
  it("asks for confirmation before disconnecting", async () => {
    const user = userEvent.setup();
    render(withIntl(<UnlinkChild linkId={LINK} name="Kind A" />));
    await user.click(screen.getByRole("button", { name: "Verbindung lösen" }));
    expect(screen.getByText("Verbindung zu Kind A lösen?")).toBeInTheDocument();
    expect(unlink).not.toHaveBeenCalled();
    const confirm = screen.getAllByRole("button", { name: "Verbindung lösen" }).at(-1)!;
    await user.click(confirm);
    await waitFor(() => expect(unlink).toHaveBeenCalledWith(LINK));
    expect(await screen.findByText("Verbindung gelöst.")).toBeInTheDocument();
  });
});
