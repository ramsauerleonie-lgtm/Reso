/*
 * RESO – Service Worker nur für Web-Push.
 * Speichert nichts und cached nichts (keine sensiblen Daten im Offline-Cache).
 * Push-Nachrichten enthalten nur einen allgemeinen Hinweis ohne Inhalt.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
  event.waitUntil(self.registration.showNotification(title, { body, tag: "reso", data: { url } }));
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
