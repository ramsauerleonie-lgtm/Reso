"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { deleteEntityAction, setStatusAction } from "../actions";
import type { CmsStatus } from "../schemas";
import { StatusBadge, useCmsAction } from "./cms-kit";

/** Entwurf / Veröffentlicht / Archiviert und Löschen (nur Entwürfe ohne Lernspuren). */
export function StatusControls({
  entity,
  id,
  status,
  canPublish,
  afterDelete,
}: {
  entity: "program" | "module" | "content";
  id: string;
  status: CmsStatus;
  canPublish: boolean;
  afterDelete: string;
}) {
  const t = useTranslations("cms.status");
  const tc = useTranslations("common");
  const router = useRouter();
  const { run, pending } = useCmsAction();
  const set = (next: CmsStatus, success: string) =>
    run(() => setStatusAction({ entity, id, status: next }), { success });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={status} />
      {status !== "published" && canPublish ? (
        <Button size="sm" variant="primary" loading={pending} onClick={() => set("published", t("publishedDone"))}>
          {t("publish")}
        </Button>
      ) : null}
      {status === "published" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => set("draft", t("draftDone"))}>
          {t("unpublish")}
        </Button>
      ) : null}
      {status === "archived" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => set("draft", t("draftDone"))}>
          {t("restore")}
        </Button>
      ) : (
        <ConfirmDialog
          trigger={
            <Button size="sm" variant="secondary" disabled={pending}>
              {t("archive")}
            </Button>
          }
          tone="accent"
          title={t("archiveTitle")}
          description={t("archiveText")}
          confirmLabel={t("archive")}
          cancelLabel={tc("cancel")}
          onConfirm={() => set("archived", t("archivedDone"))}
        />
      )}
      {status === "draft" ? (
        <ConfirmDialog
          trigger={
            <Button size="sm" variant="destructive" disabled={pending}>
              {t("delete")}
            </Button>
          }
          title={t("deleteTitle")}
          description={t("deleteText")}
          confirmLabel={t("delete")}
          cancelLabel={tc("cancel")}
          onConfirm={() =>
            run(() => deleteEntityAction({ entity, id }), {
              success: t("deleted"),
              onDone: () => router.push(afterDelete),
            })
          }
        />
      ) : null}
      {!canPublish && status !== "published" ? <p className="text-caption text-muted">{t("noPublish")}</p> : null}
    </div>
  );
}
