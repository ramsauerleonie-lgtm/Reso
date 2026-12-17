/*
 * RESO – Service Worker (PWA + Web-Push).
 *
 * Datenschutz (verbindlich, siehe CLAUDE.md):
 * - Gespeichert werden NUR öffentliche, unveränderliche Programmdateien (/_next/static/…, mit
 *   Inhalts-Hash im Namen), die App-Icons und die Offline-Seite. Diese enthalten keine
 *   personenbezogenen Daten.
 * - NIE gespeichert: Seiten (HTML), Daten-/RSC-Abrufe, /api/…, Medien, Dateien, Benachrichtigungen,
 *   alles von anderen Adressen. Diese Anfragen gehen unverändert ins Netz.
 * - Ohne Netz zeigt eine Seitennavigation die Offline-Seite statt alter Inhalte.
 * - Push-Nachrichten enthalten nur einen allgemeinen Hinweis ohne Inhalt.
 *
 * Updates: Eine neue Fassung wartet, bis die Person in der App „Aktualisieren“ wählt
 * (Nachricht SKIP_WAITING). Bei Änderungen an dieser Datei VERSION erhöhen.
 */
const VERSION = "reso-sw-2";
const STATIC_CACHE = `${VERSION}-static`;
const SHELL_CACHE = `${VERSION}-shell`;
const OFFLINE_URL = "/offline.html";
const SHELL_FILES = [OFFLINE_URL, "/icons/icon-192.png"];
const MAX_STATIC_ENTRIES = 300;
// In der Entwicklung (?cache=0) wird nichts zwischengespeichert, sonst veralten Module.
const CACHING = new URL(self.location.href).searchParams.get("cache") !== "0";

self.addEventListener("install", (event) => {
  if (!CACHING) {
    self.skipWaiting();
    return;
  }
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_FILES)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Alte Fassungen entfernen; ohne Zwischenspeicher (Entwicklung) alles entfernen.
      await Promise.all(
        keys.filter((key) => !CACHING || !key.startsWith(`${VERSION}-`)).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isStaticAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_STATIC_ENTRIES; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  // Nur vollständige, eigene Antworten speichern.
  if (response.ok && response.type === "basic" && !response.headers.get("cache-control")?.includes("no-store")) {
    await cache.put(request, response.clone());
    trim(cache);
  }
  return response;
}

async function networkOrOffline(request) {
  try {
    return await fetch(request);
  } catch {
    const offline = await caches.match(OFFLINE_URL);
    return offline || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  if (!CACHING) return;
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  // Seitenaufrufe: immer aus dem Netz, nie gespeichert; ohne Netz die Offline-Seite.
  if (request.mode === "navigate") event.respondWith(networkOrOffline(request));
  // Alles andere (Daten, /api, Medien, Dateien) läuft unverändert ins Netz.
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === "string" && data.title ? data.title : "RESO";
  const body = typeof data.body === "string" ? data.body : "";
  const url = typeof data.url === "string" && /^\/[A-Za-z0-9/_-]*$/.test(data.url) ? data.url : "/";
  event.waitUntil(
    self.registration.showNotification(title, { body, tag: "reso", icon: "/icons/icon-192.png", data: { url } }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if ("focus" in client && new URL(client.url).origin === self.location.origin) {
          client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
