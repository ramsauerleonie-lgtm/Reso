"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { registerServiceWorker } from "@/lib/browser/service-worker";
import { deletePushSubscriptionAction, savePushSubscriptionAction } from "../actions";

type State = "checking" | "unsupported" | "denied" | "off" | "on";

function keyToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function supported() {
  return (
    typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
  );
}

async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

/**
 * Push für dieses Gerät – nur nach aktiver Zustimmung (Browser-Abfrage erst auf Klick).
 * Inhalt der Push-Nachricht: nur „Neue Benachrichtigung in RESO“.
 */
export function PushDevice({ publicKey, devices }: { publicKey: string; devices: number }) {
  const t = useTranslations("notifications.push");
  const tErr = useTranslations("notifications.errors");
  const { toast } = useToast();
  const [state, setState] = useState<State>("checking");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: State = "unsupported";
      if (supported()) {
        if (Notification.permission === "denied") next = "denied";
        else next = (await currentSubscription().catch(() => null)) ? "on" : "off";
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = () =>
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = await registerServiceWorker();
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) }));
        const json = sub.toJSON();
        const r = await savePushSubscriptionAction({
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
        });
        if (!r.ok) {
          await sub.unsubscribe().catch(() => undefined);
          toast({ title: tErr(r.error), tone: "error" });
          return;
        }
        setState("on");
        toast({ title: t("enabled"), tone: "success" });
      } catch {
        toast({ title: tErr("generic"), tone: "error" });
      }
    });

  const disable = (all: boolean) =>
    startTransition(async () => {
      const sub = await currentSubscription().catch(() => null);
      const endpoint = sub?.endpoint ?? null;
      await sub?.unsubscribe().catch(() => undefined);
      const r = await deletePushSubscriptionAction(all ? null : endpoint);
      if (!r.ok) toast({ title: tErr(r.error), tone: "error" });
      else toast({ title: t("disabled"), tone: "success" });
      setState("off");
    });

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <BellRing aria-hidden className="mt-0.5 size-5 shrink-0 text-foreground" />
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-foreground">{t("title")}</p>
          <p className="text-small text-body">{t("text")}</p>
          <p className="text-caption text-muted" role="status">
            {state === "checking" ? t("checking") : t(`state.${state}`)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {state === "off" ? (
          <Button variant="secondary" size="sm" loading={pending} onClick={enable}>
            {t("enable")}
          </Button>
        ) : null}
        {state === "on" ? (
          <Button variant="secondary" size="sm" loading={pending} onClick={() => disable(false)}>
            {t("disable")}
          </Button>
        ) : null}
        {devices > 0 ? (
          <Button variant="destructive" size="sm" loading={pending} onClick={() => disable(true)}>
            {t("disableAll", { count: devices })}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
