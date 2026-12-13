"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors");
  return (
    <div className="page-x mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 text-center">
      <IconTile size="lg" round tone="orange">
        <AlertTriangle />
      </IconTile>
      <h1 className="text-h1">{t("genericTitle")}</h1>
      <p className="text-body">{t("genericText")}</p>
      <Button size="lg" variant="accent" onClick={reset} className="mt-4">
        {t("retry")}
      </Button>
    </div>
  );
}
