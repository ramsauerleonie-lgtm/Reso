"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getInstallPrompt,
  isIos,
  isStandalone,
  setInstallPrompt,
  subscribeInstallPrompt,
} from "@/lib/browser/service-worker";

type Mode = "unknown" | "installed" | "ios" | "other";

const noSubscribe = () => () => undefined;
const deviceMode = (): Mode => (isStandalone() ? "installed" : isIos() ? "ios" : "other");

/** „App installieren“: Schaltfläche, wo der Browser es anbietet, sonst kurze Anleitung. */
export function InstallCard() {
  const t = useTranslations("pwa.install");
  const prompt = useSyncExternalStore(subscribeInstallPrompt, getInstallPrompt, () => null);
  // Gerätemerkmale erst im Browser lesen (Server: "unknown", nichts anzeigen).
  const device = useSyncExternalStore(noSubscribe, deviceMode, (): Mode => "unknown");
  const [accepted, setAccepted] = useState(false);
  const mode: Mode = accepted ? "installed" : device;

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    setInstallPrompt(null);
    if (outcome === "accepted") setAccepted(true);
  };

  if (mode === "unknown") return null;
  return (
    <section
      aria-labelledby="install-title"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-card"
    >
      <h2 id="install-title" className="flex items-center gap-3 font-medium text-foreground">
        <Smartphone aria-hidden className="size-5 shrink-0" />
        {t("title")}
      </h2>
      {mode === "installed" ? (
        <p className="text-small text-body">{t("installed")}</p>
      ) : prompt ? (
        <>
          <p className="text-small text-body">{t("text")}</p>
          <div>
            <Button variant="primary" size="md" onClick={install}>
              <Download aria-hidden />
              {t("action")}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-small text-body">{mode === "ios" ? t("ios") : t("other")}</p>
      )}
    </section>
  );
}
