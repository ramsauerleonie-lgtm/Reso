"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  autoRegisterEnabled,
  registerServiceWorker,
  serviceWorkerSupported,
  setInstallPrompt,
  type InstallPromptEvent,
} from "@/lib/browser/service-worker";

/** Wie oft im Hintergrund nach einer neuen Fassung gesucht wird. */
const UPDATE_CHECK_MS = 60 * 60 * 1000;

/**
 * Registriert den Service Worker und bietet neue Fassungen an.
 * Keine automatische Aktualisierung mitten in einer Eingabe: erst auf „Aktualisieren“.
 */
export function PwaProvider() {
  const t = useTranslations("pwa.update");
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  // Neu laden nur nach „Aktualisieren“ – nicht, wenn die erste Fassung die Seite übernimmt.
  const updateRequested = useRef(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!serviceWorkerSupported() || !autoRegisterEnabled()) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let registration: ServiceWorkerRegistration | undefined;

    const track = (worker: ServiceWorker | null) => {
      if (!worker) return;
      const check = () => {
        // Nur anbieten, wenn bereits eine Fassung läuft (nicht bei der ersten Installation).
        if (worker.state === "installed" && navigator.serviceWorker.controller) setWaiting(worker);
      };
      check();
      worker.addEventListener("statechange", check);
    };

    const onControllerChange = () => {
      if (!updateRequested.current) return;
      updateRequested.current = false;
      window.location.reload();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") registration?.update().catch(() => undefined);
    };

    registerServiceWorker()
      .then((reg) => {
        registration = reg;
        track(reg.waiting);
        reg.addEventListener("updatefound", () => track(reg.installing));
        timer = setInterval(() => reg.update().catch(() => undefined), UPDATE_CHECK_MS);
      })
      .catch(() => undefined);

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timer) clearInterval(timer);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!waiting) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-card lg:bottom-6"
    >
      <p className="flex items-start gap-2 text-foreground">
        <RefreshCw aria-hidden className="mt-0.5 size-5 shrink-0" />
        <span>
          <span className="block font-medium">{t("title")}</span>
          <span className="text-small text-body">{t("text")}</span>
        </span>
      </p>
      <div className="flex gap-2">
        <Button
          variant="accent"
          size="md"
          onClick={() => {
            updateRequested.current = true;
            waiting.postMessage({ type: "SKIP_WAITING" });
          }}
        >
          {t("action")}
        </Button>
        <Button variant="ghost" size="md" onClick={() => setWaiting(null)}>
          {t("later")}
        </Button>
      </div>
    </div>
  );
}
