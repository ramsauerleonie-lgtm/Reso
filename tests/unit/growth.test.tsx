import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { randomBytes } from "node:crypto";
import de from "../../messages/de.json";
import {
  decryptOptional,
  decryptPrivate,
  encryptOptional,
  encryptPrivate,
  isPrivateContentConfigured,
  parseKeyring,
  PrivateContentDecryptError,
  PrivateContentUnavailableError,
} from "@/lib/crypto/private-content";
import { addDays, checkinSchema, dailyAverages, dayRange, journalSchema, parseMonth } from "@/features/growth/schemas";

const key = (id: string) => `${id}:${randomBytes(32).toString("base64")}`;
const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
// Format, das die Datenbank in CHECK-Bedingungen verlangt (private.is_ciphertext)
const DB_FORMAT = /^rv1\.[a-z0-9]{1,16}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/;

describe("private content encryption", () => {
  const original = process.env.PRIVATE_CONTENT_KEYS;
  afterEach(() => {
    process.env.PRIVATE_CONTENT_KEYS = original;
  });

  it("round-trips text in the database format", () => {
    process.env.PRIVATE_CONTENT_KEYS = key("k1");
    const enc = encryptPrivate("Heute war ein guter Tag 🌞", OWNER, "checkin.reflection");
    expect(enc).toMatch(DB_FORMAT);
    expect(enc).not.toContain("guter");
    expect(decryptPrivate(enc, OWNER, "checkin.reflection")).toBe("Heute war ein guter Tag 🌞");
  });

  it("uses a fresh IV so equal texts differ", () => {
    process.env.PRIVATE_CONTENT_KEYS = key("k1");
    expect(encryptPrivate("gleich", OWNER, "journal.body")).not.toBe(encryptPrivate("gleich", OWNER, "journal.body"));
  });

  it("binds ciphertext to owner and field", () => {
    process.env.PRIVATE_CONTENT_KEYS = key("k1");
    const enc = encryptPrivate("privat", OWNER, "checkin.note");
    expect(() => decryptPrivate(enc, OTHER, "checkin.note")).toThrow(PrivateContentDecryptError);
    expect(() => decryptPrivate(enc, OWNER, "journal.body")).toThrow(PrivateContentDecryptError);
  });

  it("detects tampering", () => {
    process.env.PRIVATE_CONTENT_KEYS = key("k1");
    const enc = encryptPrivate("privat", OWNER, "checkin.note");
    const parts = enc.split(".");
    const data = Buffer.from(parts[3]!, "base64url");
    data[0] = data[0]! ^ 1;
    const tampered = [...parts.slice(0, 3), data.toString("base64url")].join(".");
    expect(() => decryptPrivate(tampered, OWNER, "checkin.note")).toThrow(PrivateContentDecryptError);
    expect(decryptOptional(tampered, OWNER, "checkin.note")).toEqual({ text: null, unreadable: true });
  });

  it("supports key rotation with a keyring", () => {
    const old = key("k1");
    process.env.PRIVATE_CONTENT_KEYS = old;
    const enc = encryptPrivate("alt", OWNER, "journal.title");
    process.env.PRIVATE_CONTENT_KEYS = `${key("k2")},${old}`;
    expect(decryptPrivate(enc, OWNER, "journal.title")).toBe("alt");
    expect(encryptPrivate("neu", OWNER, "journal.title").startsWith("rv1.k2.")).toBe(true);
  });

  it("refuses to work without a valid key", () => {
    process.env.PRIVATE_CONTENT_KEYS = "";
    expect(isPrivateContentConfigured()).toBe(false);
    expect(() => encryptPrivate("x", OWNER, "checkin.note")).toThrow(PrivateContentUnavailableError);
    expect(parseKeyring("k1:dG9vLXNob3J0")).toBeNull();
    expect(parseKeyring(`K1:${randomBytes(32).toString("base64")}`)).toBeNull();
    expect(parseKeyring(`${key("k1")},${key("k1")}`)).toBeNull();
  });

  it("maps empty optional text to null", () => {
    process.env.PRIVATE_CONTENT_KEYS = key("k1");
    expect(encryptOptional("   ", OWNER, "checkin.note")).toBeNull();
    expect(decryptOptional(null, OWNER, "checkin.note")).toEqual({ text: null, unreadable: false });
  });
});

describe("growth schemas", () => {
  it("accepts a voluntary check-in with only one item", () => {
    expect(checkinSchema.safeParse({ calm: 3 }).success).toBe(true);
    expect(checkinSchema.safeParse({ topics: ["family"] }).success).toBe(true);
  });

  it("rejects empty or invalid check-ins", () => {
    const empty = checkinSchema.safeParse({ note: "   " });
    expect(empty.success).toBe(false);
    expect(empty.error?.issues.some((i) => i.message === "empty")).toBe(true);
    expect(checkinSchema.safeParse({ energy: 6 }).success).toBe(false);
    expect(checkinSchema.safeParse({ topics: ["party"] }).success).toBe(false);
    expect(checkinSchema.safeParse({ energy: 3, note: "x".repeat(201) }).success).toBe(false);
  });

  it("trims journal text and requires a body", () => {
    expect(journalSchema.parse({ kind: "success", body: "  geschafft  " }).body).toBe("geschafft");
    expect(journalSchema.safeParse({ kind: "success", body: "   " }).success).toBe(false);
    expect(journalSchema.safeParse({ kind: "diagnosis", body: "x" }).success).toBe(false);
  });

  it("computes daily averages without inventing values", () => {
    const days = dayRange("2026-12-01", "2026-12-03");
    expect(days).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    const avg = dailyAverages(
      [
        { createdAt: "2026-12-01T08:00:00Z", values: { energy: 2, calm: null } },
        { createdAt: "2026-12-01T18:00:00Z", values: { energy: 5 } },
        { createdAt: "2026-12-03T09:00:00Z", values: { calm: 4 } },
      ],
      days,
    );
    expect(avg.energy.map((p) => p.value)).toEqual([3.5, null, null]);
    expect(avg.calm.map((p) => p.value)).toEqual([null, null, 4]);
  });

  it("parses months and dates safely", () => {
    expect(parseMonth("2026-05", "2026-12-13")).toEqual({ year: 2026, month: 5 });
    expect(parseMonth("2026-13", "2026-12-13")).toEqual({ year: 2026, month: 12 });
    expect(parseMonth("<script>", "2026-12-13")).toEqual({ year: 2026, month: 12 });
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

// --- Check-in-Ablauf -------------------------------------------------------------------

const saveCheckin = vi.fn(async (...args: unknown[]) => {
  void args;
  return { ok: true as const, id: "33333333-3333-4333-8333-333333333333", shared: false };
});
vi.mock("@/features/growth/actions", () => ({
  saveCheckinAction: (...args: unknown[]) => saveCheckin(...args),
  updateCheckinAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));

const { CheckinWizard } = await import("@/features/growth/components/checkin-form");
const { ToastProvider } = await import("@/components/ui/toast");

function withIntl(ui: React.ReactNode) {
  return (
    <NextIntlClientProvider locale="de" messages={de} timeZone="Europe/Vienna">
      <ToastProvider closeLabel="Schließen">{ui}</ToastProvider>
    </NextIntlClientProvider>
  );
}

describe("CheckinWizard", () => {
  beforeEach(() => saveCheckin.mockClear());

  it("saves privately without a sharing step when no teacher is available", async () => {
    const user = userEvent.setup();
    render(withIntl(<CheckinWizard shareOptions={[]} textEnabled />));
    expect(screen.getByRole("heading", { name: "Wie geht es dir gerade?" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("radiogroup", { name: "Energie" })).getByRole("radio", { name: "4" }));
    await user.click(screen.getByRole("button", { name: "Weiter" }));
    expect(screen.getByRole("heading", { name: "Dein Moment" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Familie" }));
    await user.click(screen.getByRole("button", { name: "Check-in speichern" }));
    await waitFor(() => expect(saveCheckin).toHaveBeenCalledTimes(1));
    expect(saveCheckin.mock.calls[0]![0]).toMatchObject({ energy: 4, topics: ["family"], shareWith: null });
    expect(await screen.findByText("Nur für dich sichtbar.")).toBeInTheDocument();
  });

  it("skipping step 1 clears its values", async () => {
    const user = userEvent.setup();
    render(withIntl(<CheckinWizard shareOptions={[]} textEnabled />));
    await user.click(within(screen.getByRole("radiogroup", { name: "Energie" })).getByRole("radio", { name: "4" }));
    await user.click(screen.getByRole("button", { name: "Überspringen" }));
    await user.click(screen.getByRole("button", { name: "Ich selbst" }));
    await user.click(screen.getByRole("button", { name: "Check-in speichern" }));
    await waitFor(() => expect(saveCheckin).toHaveBeenCalled());
    expect(saveCheckin.mock.calls[0]![0]).toMatchObject({ energy: null, topics: ["self"] });
  });

  it("defaults to private and shares only on explicit choice", async () => {
    const user = userEvent.setup();
    const options = [
      { teacherId: "44444444-4444-4444-8444-444444444444", teacherName: "[DEMO] Frau B.", className: "7b" },
    ];
    render(withIntl(<CheckinWizard shareOptions={options} textEnabled />));
    await user.click(screen.getByRole("button", { name: "Weiter" }));
    await user.click(screen.getByRole("button", { name: "Weiter" }));
    expect(screen.getByRole("radio", { name: /Nur ich/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Privat speichern" })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Mit \[DEMO\] Frau B\. teilen/ }));
    await user.click(screen.getByRole("button", { name: "Teilen und speichern" }));
    await waitFor(() => expect(saveCheckin).toHaveBeenCalled());
    expect(saveCheckin.mock.calls[0]![0]).toMatchObject({ shareWith: options[0]!.teacherId });
  });

  it("disables text fields when encryption is not configured", () => {
    render(withIntl(<CheckinWizard shareOptions={[]} textEnabled={false} />));
    expect(screen.getByLabelText(/Was beschäftigt dich heute/)).toBeDisabled();
  });
});
