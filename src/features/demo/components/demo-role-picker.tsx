"use client";

import { useActionState } from "react";
import { ChevronRight, GraduationCap, HeartHandshake, Presentation, UserRound } from "lucide-react";
import { useLocale } from "next-intl";
import { IconTile } from "@/components/ui/icon-tile";
import { initialActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { startDemoAction } from "../actions";
import { DEMO_ROLES } from "../roles";

const ICONS = {
  student: GraduationCap,
  teacher: Presentation,
  parent: HeartHandshake,
  private_participant: UserRound,
};

export function DemoRolePicker() {
  const [state, action, pending] = useActionState(startDemoAction, initialActionState);
  const { t, formError } = useFormMessages(state);
  const locale = useLocale();
  return (
    <form action={action} aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      {formError ? <FormAlert className="mb-4">{formError}</FormAlert> : null}
      <ul aria-label={t("demo.listLabel")} className="flex flex-col gap-3">
        {DEMO_ROLES.map((role) => {
          const Icon = ICONS[role];
          return (
            <li key={role}>
              <button
                type="submit"
                name="role"
                value={role}
                disabled={pending}
                className="group flex w-full items-center gap-4 rounded-lg border border-border bg-surface p-4 text-left shadow-card transition-colors hover:border-accent hover:bg-surface-selected disabled:cursor-progress"
              >
                <IconTile size="lg" tone={role === "student" ? "gold" : "sky"}>
                  <Icon />
                </IconTile>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-base font-semibold text-foreground">{t(`demo.roles.${role}.title`)}</span>
                  <span className="text-small text-body">{t(`demo.roles.${role}.description`)}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </form>
  );
}
