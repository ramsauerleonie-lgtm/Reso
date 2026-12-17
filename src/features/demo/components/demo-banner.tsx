"use client";

import { useTransition } from "react";
import { FlaskConical } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";

/** Dauerhafter Hinweis im Schaukonto; „Demo beenden“ führt zurück zur Rollenauswahl. */
export function DemoBanner() {
  const t = useTranslations("demo.banner");
  const locale = useLocale();
  const [pending, start] = useTransition();
  return (
    <div
      role="note"
      className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-border bg-surface-muted px-4 py-2 text-small text-body"
    >
      <FlaskConical aria-hidden className="size-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-48">{t("text")}</p>
      <Button
        variant="secondary"
        loading={pending}
        onClick={() =>
          start(async () => {
            await signOutAction();
            // Harte Navigation wie beim Abmelden: verwirft versteckt gehaltene Seiten.
            window.location.replace(`/${locale}/demo`);
          })
        }
      >
        {t("leave")}
      </Button>
    </div>
  );
}
