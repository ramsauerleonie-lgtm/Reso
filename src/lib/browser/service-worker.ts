/**
 * Gemeinsamer Service Worker für PWA (Offline-Seite, Programmdateien) und Web-Push.
 * Was gespeichert wird, regelt ausschließlich `public/sw.js` (keine personenbezogenen Daten).
 */

/** In der Entwicklung ohne Zwischenspeicher (`?cache=0`), sonst veralten Module. */
export const SW_URL = process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?cache=0";

export function serviceWorkerSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator;
}

/** Automatische Registrierung nur im Produktions-Build (oder ausdrücklich für Tests). */
export function autoRegisterEnabled(): boolean {
  return process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_ENABLE_SW === "true";
}

export function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  // updateViaCache "none": neue Fassungen von sw.js werden nie aus dem HTTP-Cache gelesen.
  return navigator.serviceWorker.register(SW_URL, { scope: "/", updateViaCache: "none" });
}

// --- Installationsangebot (Chromium/Android): Ereignis kommt früh, daher global merken ---

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

export function setInstallPrompt(event: InstallPromptEvent | null) {
  deferredPrompt = event;
  for (const listener of listeners) listener();
}

export function getInstallPrompt(): InstallPromptEvent | null {
  return deferredPrompt;
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}
