import { Eye, EyeOff, HeartHandshake } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { dateOnly } from "../schemas";

/** Transparenz für Schüler:innen: welche Elternkonten verbunden sind und was sie sehen. */
export async function ParentTransparency({
  viewers,
}: {
  viewers: { linkId: string; name: string; linkedOn: string }[];
}) {
  const t = await getTranslations("family.transparency");
  const format = await getFormatter();
  return (
    <section className="flex flex-col gap-3" aria-labelledby="parents-title">
      <h2 id="parents-title" className="text-h3">
        {t("title")}
      </h2>
      {viewers.length === 0 ? (
        <p className="flex items-center gap-2 text-body">
          <HeartHandshake aria-hidden className="size-4" />
          {t("none")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {viewers.map((v) => (
            <li key={v.linkId} className="rounded-lg border border-border bg-surface p-4 shadow-card">
              <p className="font-medium text-foreground">{v.name || t("parentFallback")}</p>
              <p className="text-small text-body">
                {t("since", { date: format.dateTime(dateOnly(v.linkedOn), { dateStyle: "medium" }) })}
              </p>
            </li>
          ))}
        </ul>
      )}
      <Card className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-small font-semibold text-foreground">
            <Eye aria-hidden className="size-4" />
            {t("seesTitle")}
          </h3>
          <ul className="list-disc pl-5 text-small text-body">
            <li>{t("sees1")}</li>
            <li>{t("sees2")}</li>
            <li>{t("sees3")}</li>
            <li>{t("sees4")}</li>
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-small font-semibold text-foreground">
            <EyeOff aria-hidden className="size-4" />
            {t("notSeesTitle")}
          </h3>
          <ul className="list-disc pl-5 text-small text-body">
            <li>{t("not1")}</li>
            <li>{t("not2")}</li>
            <li>{t("not3")}</li>
            <li>{t("not4")}</li>
          </ul>
        </div>
      </Card>
      <p className="text-small text-body">{t("help")}</p>
    </section>
  );
}
