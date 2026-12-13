import { HeartHandshake } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { LinkChildForm } from "@/features/family/components/link-child-form";
import { getMyChildren } from "@/features/family/queries";
import { appUser } from "@/lib/auth/session";

export default async function FamilyChildrenPage() {
  const t = await getTranslations("family");
  const user = await appUser();
  const children = await getMyChildren(user.id);
  return (
    <>
      <PageHeader title={t("childrenTitle")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        {children.length === 0 ? (
          <EmptyState icon={<HeartHandshake />} title={t("noChildrenTitle")} description={t("noChildrenText")} />
        ) : (
          <ul className="flex flex-col gap-3">
            {children.map((c) => (
              <li key={c.linkId}>
                <Card className="flex items-center gap-4">
                  <Avatar name={c.name} />
                  <p className="font-semibold text-foreground">{c.name}</p>
                </Card>
              </li>
            ))}
          </ul>
        )}
        <LinkChildForm />
      </div>
    </>
  );
}
