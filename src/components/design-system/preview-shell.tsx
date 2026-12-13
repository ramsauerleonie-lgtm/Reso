"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { FlaskConical } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import type { Role } from "@/lib/roles";

const NAMES: Record<Role, { name: string; meta: string }> = {
  student: { name: "Mia", meta: "Klasse 7B" },
  private: { name: "Alex Demo", meta: "Privat" },
  teacher: { name: "Frau Berger", meta: "Lehrkraft" },
  parent: { name: "Familie Huber", meta: "Eltern" },
  admin: { name: "Admin Demo", meta: "Super-Administrator" },
};

/** Design preview frame. Sign-out returns to the start page (real sign-out arrives in Phase 3). */
export function PreviewShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const t = useTranslations("preview");
  const router = useRouter();
  return (
    <AppShell
      role={role}
      userName={NAMES[role].name}
      userMeta={NAMES[role].meta}
      unreadCount={3}
      hrefPrefix={`/design-system/preview/${role}`}
      onSignOut={() => router.push("/")}
    >
      <p className="mb-4 flex items-center gap-2 rounded-md bg-warning-surface px-3 py-2 text-caption text-foreground">
        <FlaskConical aria-hidden className="size-4 shrink-0" />
        {t("banner")}
      </p>
      {children}
    </AppShell>
  );
}
