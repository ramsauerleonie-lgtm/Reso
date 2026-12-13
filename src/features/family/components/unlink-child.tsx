"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { unlinkChildAction } from "../actions";

/** Verknüpfung lösen – destruktiv, mit Bestätigung. */
export function UnlinkChild({ linkId, name }: { linkId: string; name: string }) {
  const t = useTranslations("family.children");
  const tc = useTranslations("common");
  const { toast } = useToast();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive" size="sm">
          {t("unlink")}
        </Button>
      }
      title={t("unlinkTitle", { name })}
      description={t("unlinkText", { name })}
      confirmLabel={t("unlink")}
      cancelLabel={tc("cancel")}
      onConfirm={async () => {
        const result = await unlinkChildAction(linkId);
        toast(
          result.ok
            ? { tone: "success", title: t("unlinked") }
            : { tone: "error", title: t(result.error === "notAllowed" ? "errorNotAllowed" : "errorGeneric") },
        );
      }}
    />
  );
}
