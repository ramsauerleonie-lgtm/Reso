import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env.server";
import { deriveKey, signToken, verifyToken } from "@/lib/security/tokens";

/** Zwischenstand des Klassenbeitritts – signiert, 30 Minuten gültig, httpOnly. */
export type JoinToken = {
  codeId: string;
  classId: string;
  className: string;
  schoolName: string;
  isDemo: boolean;
};

const COOKIE = "reso_join";
const TTL_SECONDS = 30 * 60;

function key() {
  return deriveKey(getServerEnv().APP_SECRET, "class-join");
}

export async function setJoinToken(token: JoinToken) {
  (await cookies()).set(COOKIE, signToken(token, key(), TTL_SECONDS), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

export async function readJoinToken(): Promise<JoinToken | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  await io(); // Ablaufprüfung nutzt die aktuelle Zeit
  return verifyToken<JoinToken>(value, key());
}

export async function clearJoinToken() {
  (await cookies()).delete(COOKIE);
}
