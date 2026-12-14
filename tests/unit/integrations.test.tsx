import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider, createTranslator } from "next-intl";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { ToastProvider } from "@/components/ui/toast";
import {
  NOTIFICATION_KINDS,
  localizedText,
  notificationText,
  safeNotificationLink,
} from "@/features/notifications/format";
import { AppNotificationList } from "@/features/notifications/components/notification-list";
import { NotificationSettingsForm } from "@/features/notifications/components/notification-settings";
import { AiSettingsForm } from "@/features/integrations/components/ai-settings";
import { AiFlagBadges } from "@/features/integrations/components/ai-flags";
import { AI_CHAT_ROLES, NOTICE_ROLES } from "@/features/integrations/schemas";
import { assistantSystemPrompt, isValidConversation } from "@/lib/ai/safety";
import { CHAT_LIMITS, MODERATION_CATEGORIES } from "@/lib/ai/types";
import { isAuthorizedCron, isCronJob } from "@/lib/integrations/cron";
import { TEST_EMAIL_PATTERN, normalizedPurchaseSchema } from "@/lib/integrations/purchases";
import { composeEmail } from "@/lib/integrations/dispatch";

vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/features/notifications/actions", () => ({}));
vi.mock("@/features/integrations/actions", () => ({}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function withIntl(ui: React.ReactNode, locale: "de" | "en" = "de") {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "de" ? de : en} timeZone="Europe/Vienna">
      <ToastProvider closeLabel="Schließen">{ui}</ToastProvider>
    </NextIntlClientProvider>,
  );
}

const fmt = (iso: string) => iso.slice(0, 10);

describe("Benachrichtigungstexte", () => {
  const tDe = createTranslator({ locale: "de", messages: de, namespace: "notifications.kind" });
  const tEn = createTranslator({ locale: "en", messages: en, namespace: "notifications.kind" });
  const t = (tr: typeof tDe) => (key: string, values?: Record<string, string | number>) =>
    tr(key as never, values as never);

  it("hat für jede Art einen Titel in beiden Sprachen", () => {
    for (const kind of NOTIFICATION_KINDS) {
      expect(notificationText(t(tDe), kind, {}, "de", fmt).title).not.toBe("");
      expect(notificationText(t(tEn), kind, {}, "en", fmt).title).not.toBe("");
    }
  });

  it("setzt mehrsprachige Produkttitel und Datum ein", () => {
    const text = notificationText(
      t(tDe),
      "license_expiring",
      { product: { de: "Mentaler Urlaub", en: "Mental holiday" }, ends_at: "2027-01-14T10:00:00Z", days: 7 },
      "de",
      fmt,
    );
    expect(text.body).toBe("„Mentaler Urlaub“ ist bis 2027-01-14 gültig.");
    expect(localizedText({ de: "A", en: "B" }, "en")).toBe("B");
    expect(localizedText({ de: "A" }, "en")).toBe("A");
  });

  it("Nachrichtenhinweis enthält keinen Inhalt", () => {
    const text = notificationText(t(tDe), "message", { body: "Geheim" }, "de", fmt);
    expect(`${text.title} ${text.body}`).not.toContain("Geheim");
  });

  it("Mitteilungen der Verwaltung zeigen Titel und Text, unbekannte Arten einen neutralen Text", () => {
    expect(notificationText(t(tDe), "admin_notice", { title: "Wartung", body: "Am Samstag" }, "de", fmt)).toEqual({
      title: "Wartung",
      body: "Am Samstag",
    });
    expect(notificationText(t(tDe), "unbekannt", {}, "de", fmt).title).toBe("Neue Benachrichtigung");
  });

  it("lässt nur interne Links zu", () => {
    expect(safeNotificationLink("/events/123")).toBe("/events/123");
    expect(safeNotificationLink("//evil.example")).toBeNull();
    expect(safeNotificationLink("https://evil.example")).toBeNull();
    expect(safeNotificationLink("javascript:alert(1)")).toBeNull();
    expect(safeNotificationLink("/a b")).toBeNull();
    expect(safeNotificationLink(null)).toBeNull();
  });
});

describe("E-Mail", () => {
  it("ist reiner Text mit Link und Abmeldehinweis, ohne HTML", async () => {
    const mail = await composeEmail("de", {
      kind: "event_published",
      params: { title: "<b>Projekttag</b>", starts_at: "2027-02-01T08:00:00Z" },
      link: "/events/abc",
    });
    expect(mail.subject.startsWith("RESO:")).toBe(true);
    expect(mail.text).toContain("/de/events/abc");
    expect(mail.text).toContain("/de/settings/notifications");
    // Titel bleibt Text (keine HTML-Mail), fremde Links werden ersetzt.
    const unsafe = await composeEmail("en", { kind: "message", params: {}, link: "https://evil.example" });
    expect(unsafe.text).toContain("/en/notifications");
    expect(unsafe.text).not.toContain("evil.example");
  });
});

describe("Zeitpläne", () => {
  const secret = "s".repeat(40);
  it("verlangt das Geheimnis als Bearer-Token", () => {
    expect(isAuthorizedCron(`Bearer ${secret}`, secret)).toBe(true);
    expect(isAuthorizedCron(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isAuthorizedCron(secret, secret)).toBe(false);
    expect(isAuthorizedCron(null, secret)).toBe(false);
    expect(isAuthorizedCron(`Bearer ${secret}`, null)).toBe(false);
  });
  it("kennt nur festgelegte Aufgaben", () => {
    expect(isCronJob("dispatch")).toBe(true);
    expect(isCronJob("drop")).toBe(false);
  });
});

describe("Kauf-Schnittstelle", () => {
  it("Testmodus nur mit fiktiven Adressen", () => {
    expect(TEST_EMAIL_PATTERN.test("kim@example.test")).toBe(true);
    expect(TEST_EMAIL_PATTERN.test("kim@example.com")).toBe(true);
    expect(TEST_EMAIL_PATTERN.test("kim@gmail.com")).toBe(false);
  });
  it("prüft normalisierte Ereignisse", () => {
    const base = { externalId: "e1", eventType: "purchase", productRef: "p", purchaseRef: "o", email: null };
    expect(normalizedPurchaseSchema.safeParse(base).success).toBe(true);
    expect(normalizedPurchaseSchema.safeParse({ ...base, eventType: "gift" }).success).toBe(false);
    expect(normalizedPurchaseSchema.safeParse({ ...base, months: 61 }).success).toBe(false);
  });
});

describe("KI", () => {
  it("Systemprompt enthält die festen Sicherheitsregeln", () => {
    const prompt = assistantSystemPrompt("de");
    expect(prompt).toMatch(/Never diagnose/);
    expect(prompt).toMatch(/not a replacement for therapy/);
    expect(prompt).toMatch(/You are an AI/);
    expect(prompt).toMatch(/keep secrets/);
    expect(prompt).toMatch(/check-ins, reflections/);
    expect(prompt).toMatch(/112/);
    expect(prompt).toMatch(/German/);
    expect(assistantSystemPrompt("en")).toMatch(/Answer in English/);
  });

  it("prüft den Gesprächsverlauf", () => {
    expect(isValidConversation([{ role: "user", content: "Hallo" }])).toBe(true);
    expect(isValidConversation([])).toBe(false);
    expect(isValidConversation([{ role: "assistant", content: "x" }])).toBe(false);
    expect(
      isValidConversation([
        { role: "user", content: "a" },
        { role: "assistant", content: "b" },
      ]),
    ).toBe(false);
    expect(isValidConversation([{ role: "user", content: "x".repeat(CHAT_LIMITS.chars + 1) }])).toBe(false);
    expect(isValidConversation([{ role: "user", content: "   " }])).toBe(false);
  });

  it("Schüler:innen sind weder für den Assistenten noch für KI-Prüfung vorgesehen", () => {
    expect(AI_CHAT_ROLES).not.toContain("student" as never);
    expect(NOTICE_ROLES).toContain("student");
    expect(MODERATION_CATEGORIES).toHaveLength(7);
  });

  it("Einstellungsformular bietet keine Freischaltung für Schüler:innen", () => {
    withIntl(
      <AiSettingsForm
        initial={{ chatbotEnabled: true, chatbotRoles: ["parent"], moderationEnabled: false }}
        providerConfigured={false}
      />,
    );
    expect(screen.getByText(/Kein KI-Anbieter eingerichtet/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Eltern" })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: /Schüler/ })).toBeNull();
    expect(screen.getByText(/Für Schüler:innen nicht verfügbar/)).toBeInTheDocument();
  });

  it("zeigt KI-Hinweise als Kategorien", () => {
    withIntl(<AiFlagBadges categories={["insult", "spam"]} />);
    expect(screen.getByText("KI-Hinweis")).toBeInTheDocument();
    expect(screen.getByText("Beleidigung")).toBeInTheDocument();
  });
});

describe("Benachrichtigungen – Oberfläche", () => {
  it("zeigt Hinweise mit Link, Ungelesen-Markierung und Text", () => {
    withIntl(
      <AppNotificationList
        notifications={[
          {
            id: "n1",
            kind: "survey_open",
            params: { title: "Feedback zum Modul" },
            link: "/surveys/1",
            createdAt: "2026-12-14T10:00:00Z",
            read: false,
          },
          {
            id: "n2",
            kind: "admin_notice",
            params: { title: "Wartung", body: "Samstag 8–10 Uhr" },
            link: "https://evil.example",
            createdAt: "2026-12-13T10:00:00Z",
            read: true,
          },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Neue Umfrage" })).toHaveAttribute("href", "/surveys/1");
    expect(screen.getByText("Wartung")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Wartung" })).toBeNull();
    expect(screen.getAllByText(/Ungelesen/)).toHaveLength(1);
  });

  it("blendet E-Mail/Push aus, wenn das Konto sie nicht erhalten darf", () => {
    const categories = (["learning", "admin"] as const).map((category) => ({
      category,
      inApp: true,
      email: false,
      push: false,
    }));
    const base = { pushPublicKey: null, pushDevices: 0, categories };
    const { unmount } = withIntl(
      <NotificationSettingsForm
        settings={{ ...base, emailAllowed: false, pushAllowed: false, emailConfigured: true, pushConfigured: true }}
      />,
    );
    expect(screen.queryByRole("switch", { name: "Per E-Mail" })).toBeNull();
    expect(screen.getByText("Mitteilungen der Verwaltung erscheinen immer in der App.")).toBeInTheDocument();
    unmount();
    withIntl(
      <NotificationSettingsForm
        settings={{ ...base, emailAllowed: true, pushAllowed: true, emailConfigured: true, pushConfigured: false }}
      />,
    );
    expect(screen.getAllByRole("switch", { name: "Per E-Mail" })).toHaveLength(2);
    expect(screen.queryByRole("switch", { name: /Push/ })).toBeNull();
  });
});
