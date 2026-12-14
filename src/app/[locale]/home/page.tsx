import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getCurrentUser, landingPath } from "@/lib/auth/session";

/**
 * Startadresse der installierten App (`start_url` im Manifest):
 * angemeldet → Startbereich der Rolle, sonst → Startseite.
 */
export default function AppHomePage() {
  return (
    <Suspense fallback={null}>
      <GoHome />
    </Suspense>
  );
}

async function GoHome(): Promise<null> {
  const locale = await getLocale();
  const user = await getCurrentUser();
  redirect(`/${locale}${user ? landingPath(user) : ""}`);
}
