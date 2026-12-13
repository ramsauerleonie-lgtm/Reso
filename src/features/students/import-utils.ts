import { displayNameSchema, usernameSchema } from "@/lib/validation/auth";
import { MAX_IMPORT_ROWS } from "@/lib/validation/school";

/**
 * Reine Hilfsfunktionen für den Schülerimport (CSV/XLSX). Sie laufen im Browser
 * (Vorschau) und auf dem Server (Benutzernamen). Keine Netzwerkzugriffe.
 */

export type Cell = string | number | boolean | Date | null | undefined;
export type Mapping = { displayName: number; username: number | null };

export type PreviewRow = {
  /** 1-basierte Zeilennummer in der Datei (inkl. Kopfzeile). */
  row: number;
  displayName: string;
  username: string;
  status: "ok" | "error" | "duplicate";
  /** Fehlerschlüssel im Namespace "validation" bzw. "teach.import.issues". */
  issue?: string;
};

/** CSV mit automatischer Trennzeichen-Erkennung (; , Tab), Anführungszeichen und BOM. */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^﻿/, "");
  const firstLine = input.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [";", ",", "\t"].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best,
  );
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function cellToText(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim();
}

const NAME_HEADERS =
  /^(anzeigename|name|alias|vorname|spitzname|display ?name|first ?name|nickname|schüler(:?in)?|student)$/i;
const USERNAME_HEADERS = /^(benutzername|benutzer|username|user ?name|login|kennung)( ?\(optional\))?$/i;

/** Erkennt Kopfzeile und Spalten anhand üblicher Bezeichnungen. */
export function guessMapping(header: string[]): { mapping: Mapping; hasHeader: boolean } {
  const normalized = header.map((h) => h.trim());
  const nameIdx = normalized.findIndex((h) => NAME_HEADERS.test(h));
  const userIdx = normalized.findIndex((h) => USERNAME_HEADERS.test(h));
  if (nameIdx >= 0) {
    return { mapping: { displayName: nameIdx, username: userIdx >= 0 ? userIdx : null }, hasHeader: true };
  }
  return { mapping: { displayName: 0, username: header.length > 1 ? 1 : null }, hasHeader: false };
}

const normalizeName = (v: string) => v.trim().toLocaleLowerCase("de").replace(/\s+/g, " ");

/**
 * Validiert die Zeilen und markiert Duplikate innerhalb der Datei und gegenüber
 * bereits vorhandenen Schüler:innen der Klasse.
 */
export function buildPreview(
  rows: Cell[][],
  mapping: Mapping,
  hasHeader: boolean,
  existing: { displayNames: string[]; usernames: string[] },
): { rows: PreviewRow[]; truncated: boolean } {
  const seenNames = new Set(existing.displayNames.map(normalizeName));
  const seenUsernames = new Set(existing.usernames.map((u) => u.toLowerCase()));
  const body = rows.slice(hasHeader ? 1 : 0);
  const offset = hasHeader ? 2 : 1;
  const out: PreviewRow[] = [];
  for (let i = 0; i < Math.min(body.length, MAX_IMPORT_ROWS); i++) {
    const cells = body[i]!;
    const displayName = cellToText(cells[mapping.displayName]);
    const username = mapping.username === null ? "" : cellToText(cells[mapping.username]).toLowerCase();
    const row = i + offset;
    if (!displayName && !username) continue;

    const nameCheck = displayNameSchema.safeParse(displayName);
    if (!nameCheck.success) {
      out.push({ row, displayName, username, status: "error", issue: nameCheck.error.issues[0]!.message });
      continue;
    }
    if (username) {
      const userCheck = usernameSchema.safeParse(username);
      if (!userCheck.success) {
        out.push({ row, displayName, username, status: "error", issue: userCheck.error.issues[0]!.message });
        continue;
      }
      if (seenUsernames.has(username)) {
        out.push({ row, displayName, username, status: "duplicate", issue: "duplicateUsername" });
        continue;
      }
    }
    const key = normalizeName(nameCheck.data);
    if (seenNames.has(key)) {
      out.push({ row, displayName: nameCheck.data, username, status: "duplicate", issue: "duplicateName" });
      continue;
    }
    seenNames.add(key);
    if (username) seenUsernames.add(username);
    out.push({ row, displayName: nameCheck.data, username, status: "ok" });
  }
  return { rows: out, truncated: body.length > MAX_IMPORT_ROWS };
}

const TRANSLIT: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss", æ: "ae", ø: "oe", å: "aa" };

/** Basis für einen Benutzernamen aus dem Anzeigenamen (ohne Zufallsanteil). */
export function usernameBase(displayName: string): string {
  const ascii = displayName
    .toLocaleLowerCase("de")
    .replace(/[äöüßæøå]/g, (c) => TRANSLIT[c] ?? c)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
  const words = ascii.split(/[^a-z0-9]+/).filter(Boolean);
  const base = words.join(".").slice(0, 16).replace(/\.+$/, "");
  return base.length >= 2 ? base : "schueler";
}

/** Benutzername mit Zufallsziffern, passend zu usernameSchema (3–24 Zeichen). */
export function suggestUsername(displayName: string, random: () => number = Math.random): string {
  const digits = String(Math.floor(random() * 9000) + 1000);
  return `${usernameBase(displayName)}.${digits}`;
}

/**
 * CSV für Excel (Semikolon, UTF-8-BOM). Zellen, die mit = + - @ beginnen, werden
 * mit einem Apostroph entschärft (Schutz vor Formel-Injection).
 */
export function toCsv(rows: string[][]): string {
  const escape = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[";\n\r,]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "﻿" + rows.map((r) => r.map(escape).join(";")).join("\r\n") + "\r\n";
}
