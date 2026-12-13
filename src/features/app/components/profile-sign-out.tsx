"use client";

import { useLocale } from "next-intl";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { signOutAction } from "@/features/auth/actions";

export function ProfileSignOut() {
  const locale = useLocale();
  return (
    <SignOutButton
      variant="button"
      onSignOut={async () => {
        await signOutAction();
        window.location.replace(`/${locale}`);
      }}
    />
  );
}
