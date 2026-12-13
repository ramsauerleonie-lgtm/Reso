import { getFormatter, getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { LinkTabs } from "@/features/growth/components/link-tabs";
import type { ChildOverview, ChildProgram } from "../queries";
import { dateOnly, percent } from "../schemas";

/** Auswahl des Kindes (nur bei mehreren verknüpften Kindern), als Links mit `?child=`. */
export async function ChildPicker({
  items,
  active,
  basePath,
  extra = "",
}: {
  items: ChildOverview[];
  active: string;
  basePath: string;
  extra?: string;
}) {
  if (items.length < 2) return null;
  const t = await getTranslations("family");
  return (
    <LinkTabs
      label={t("pickChild")}
      active={active}
      tabs={items.map((c) => ({ key: c.childId, href: `${basePath}?child=${c.childId}${extra}`, label: c.name }))}
    />
  );
}

/** Programm mit Modulfortschritt (nur abgeschlossene Module, keine Antworten). */
export async function ProgramProgress({ program }: { program: ChildProgram }) {
  const t = await getTranslations("family");
  const format = await getFormatter();
  const title = program.title ?? t("programFallback");
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        {program.accessSince ? (
          <p className="text-small text-body">
            {t("accessSince", { date: format.dateTime(dateOnly(program.accessSince), { dateStyle: "medium" }) })}
          </p>
        ) : null}
      </div>
      <Progress
        value={percent(program.modulesCompleted, program.modulesTotal)}
        label={t("modulesLabel", { title })}
        showLabel
        valueText={t("modulesValue", { done: program.modulesCompleted, total: program.modulesTotal })}
      />
    </Card>
  );
}
