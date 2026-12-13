"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Sign-out with confirmation dialog (Master-Prompt §31).
 * `onSignOut` performs the actual sign-out (Supabase, Phase 3) and must hard-navigate afterwards,
 * so hidden <Activity> routes with personal data are discarded.
 */
export function SignOutButton({
  onSignOut,
  variant = "row",
}: {
  onSignOut: () => void | Promise<void>;
  variant?: "row" | "button";
}) {
  const t = useTranslations();
  return (
    <ConfirmDialog
      trigger={
        variant === "button" ? (
          <Button variant="destructive" size="lg" block>
            <LogOut aria-hidden />
            {t("nav.signOut")}
          </Button>
        ) : (
          <button
            type="button"
            className={cn(
              "flex h-11 w-full items-center gap-3 rounded-md px-3 text-small text-danger transition-colors hover:bg-danger-surface",
            )}
          >
            <LogOut aria-hidden className="size-5" strokeWidth={1.75} />
            {t("nav.signOut")}
          </button>
        )
      }
      icon={<LogOut />}
      title={t("signOut.title")}
      description={t("signOut.description")}
      confirmLabel={t("signOut.confirm")}
      cancelLabel={t("signOut.cancel")}
      onConfirm={onSignOut}
    />
  );
}
