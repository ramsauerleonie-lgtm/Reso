import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { getPushConfig } from "./config";

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushResult = "sent" | "gone" | "failed";

/**
 * Web-Push ohne Inhalt: Die Nachricht enthält nur einen allgemeinen Hinweis und den Pfad
 * zur Benachrichtigungsliste – nie Titel, Namen oder Texte.
 */
export async function sendPush(target: PushTarget, payload: { title: string; body: string }): Promise<PushResult> {
  const config = getPushConfig();
  if (!config) return "failed";
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify({ title: payload.title, body: payload.body, url: "/notifications" }),
      {
        vapidDetails: { subject: config.subject, publicKey: config.publicKey, privateKey: config.privateKey },
        TTL: 86_400,
        urgency: "normal",
        timeout: 10_000,
      },
    );
    return "sent";
  } catch (error) {
    if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) return "gone";
    return "failed";
  }
}
