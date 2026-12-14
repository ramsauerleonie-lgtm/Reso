import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { getSmtpConfig } from "./config";

export type MailMessage = { to: string; subject: string; text: string };

let cached: { key: string; transport: Transporter } | null = null;

function transport() {
  const config = getSmtpConfig();
  if (!config) return null;
  const key = `${config.host}:${config.port}:${config.user ?? ""}`;
  if (cached?.key !== key) {
    cached = {
      key,
      transport: nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: config.user ? { user: config.user, pass: config.pass ?? "" } : undefined,
        // Nur verschlüsselt übertragen (STARTTLS erzwingen, wenn nicht direkt TLS).
        requireTLS: !config.secure,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      }),
    };
  }
  return { transport: cached.transport, from: config.from };
}

export function isMailConfigured(): boolean {
  return getSmtpConfig() !== null;
}

/** Sendet eine reine Text-E-Mail (kein HTML). Ohne SMTP-Konfiguration: `false`, nichts wird gesendet. */
export async function sendMail(message: MailMessage): Promise<boolean> {
  const t = transport();
  if (!t) return false;
  await t.transport.sendMail({ from: t.from, to: message.to, subject: message.subject, text: message.text });
  return true;
}
