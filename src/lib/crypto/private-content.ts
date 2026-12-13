import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Verschlüsselung privater Freitexte (Check-ins, Reflexionsbuch) – freigegebene
 * Entscheidung Phase 6. Texte werden im Next.js-Server mit AES-256-GCM
 * verschlüsselt, bevor sie in die Datenbank gelangen. Wer die Datenbank direkt
 * liest (Support, Backups, SQL-Zugang), sieht nur Chiffrat.
 *
 * Format: `rv1.<schlüssel-id>.<iv>.<chiffrat+tag>` (base64url). Die Datenbank
 * prüft dieses Format (`private.is_ciphertext`).
 *
 * Schlüsselring: `PRIVATE_CONTENT_KEYS="k2:<base64 32 Byte>,k1:<base64 32 Byte>"`.
 * Der erste Schlüssel verschlüsselt, alle entschlüsseln (Rotation ohne Datenverlust).
 * Geht ein Schlüssel verloren, sind die damit verschlüsselten Texte verloren.
 *
 * Associated Data bindet jedes Chiffrat an Eigentümer:in und Feld, sodass es
 * nicht in einen fremden Eintrag oder ein anderes Feld kopiert werden kann.
 */

const VERSION = "rv1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

export type PrivateField = "checkin.note" | "checkin.reflection" | "journal.title" | "journal.body";

export class PrivateContentUnavailableError extends Error {
  constructor() {
    super("PRIVATE_CONTENT_KEYS is not configured");
    this.name = "PrivateContentUnavailableError";
  }
}

export class PrivateContentDecryptError extends Error {
  constructor() {
    super("private content could not be decrypted");
    this.name = "PrivateContentDecryptError";
  }
}

type Keyring = { activeId: string; keys: Map<string, Buffer> };

let cached: { raw: string; ring: Keyring | null } | null = null;

/** Liest und prüft den Schlüsselring. Ungültige Einträge machen den ganzen Ring ungültig. */
export function parseKeyring(raw: string | undefined): Keyring | null {
  if (!raw) return null;
  const keys = new Map<string, Buffer>();
  let activeId: string | null = null;
  for (const part of raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)) {
    const idx = part.indexOf(":");
    if (idx < 1) return null;
    const id = part.slice(0, idx);
    if (!/^[a-z0-9]{1,16}$/.test(id) || keys.has(id)) return null;
    const key = Buffer.from(part.slice(idx + 1), "base64");
    if (key.length !== 32) return null;
    keys.set(id, key);
    activeId ??= id;
  }
  return activeId ? { activeId, keys } : null;
}

function keyring(): Keyring | null {
  const raw = process.env.PRIVATE_CONTENT_KEYS ?? "";
  if (cached?.raw !== raw) cached = { raw, ring: parseKeyring(raw) };
  return cached.ring;
}

export function isPrivateContentConfigured(): boolean {
  return keyring() !== null;
}

function aad(ownerId: string, field: PrivateField) {
  return Buffer.from(`${VERSION}|${ownerId}|${field}`, "utf8");
}

export function encryptPrivate(plaintext: string, ownerId: string, field: PrivateField): string {
  const ring = keyring();
  if (!ring) throw new PrivateContentUnavailableError();
  const key = ring.keys.get(ring.activeId)!;
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad(ownerId, field));
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return [VERSION, ring.activeId, iv.toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptPrivate(value: string, ownerId: string, field: PrivateField): string {
  const ring = keyring();
  if (!ring) throw new PrivateContentUnavailableError();
  const [version, keyId, ivPart, dataPart, extra] = value.split(".");
  if (version !== VERSION || !keyId || !ivPart || !dataPart || extra !== undefined) {
    throw new PrivateContentDecryptError();
  }
  const key = ring.keys.get(keyId);
  if (!key) throw new PrivateContentDecryptError();
  const iv = Buffer.from(ivPart, "base64url");
  const data = Buffer.from(dataPart, "base64url");
  if (iv.length !== IV_BYTES || data.length < TAG_BYTES) throw new PrivateContentDecryptError();
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(aad(ownerId, field));
    decipher.setAuthTag(data.subarray(data.length - TAG_BYTES));
    return Buffer.concat([decipher.update(data.subarray(0, data.length - TAG_BYTES)), decipher.final()]).toString(
      "utf8",
    );
  } catch {
    throw new PrivateContentDecryptError();
  }
}

/** Verschlüsselt optionalen Text; leere Eingaben werden zu `null`. */
export function encryptOptional(text: string | null | undefined, ownerId: string, field: PrivateField) {
  const trimmed = text?.trim();
  return trimmed ? encryptPrivate(trimmed, ownerId, field) : null;
}

/** Entschlüsselt optional; nicht lesbare Werte (z. B. fehlender alter Schlüssel) werden als `null` + Fehlerflag gemeldet. */
export function decryptOptional(
  value: string | null | undefined,
  ownerId: string,
  field: PrivateField,
): { text: string | null; unreadable: boolean } {
  if (!value) return { text: null, unreadable: false };
  try {
    return { text: decryptPrivate(value, ownerId, field), unreadable: false };
  } catch {
    return { text: null, unreadable: true };
  }
}
