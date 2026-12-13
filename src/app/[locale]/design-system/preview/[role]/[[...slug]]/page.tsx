import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { designSystemEnabled } from "@/components/design-system/enabled";
import { PreviewShell } from "@/components/design-system/preview-shell";
import { PreviewScreen } from "@/components/design-system/preview-screens";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/components/layout/nav-config";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { routing } from "@/i18n/routing";
import { ROLES, isRole } from "@/lib/roles";

export const metadata = { robots: { index: false, follow: false } };

type Props = PageProps<"/[locale]/design-system/preview/[role]/[[...slug]]">;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    ROLES.flatMap((role) => [
      { locale, role, slug: [] as string[] },
      ...[...PRIMARY_NAV[role], ...SECONDARY_NAV].map((i) => ({ locale, role, slug: i.href.slice(1).split("/") })),
    ]),
  );
}

export default async function PreviewPage({ params }: Props) {
  if (!designSystemEnabled()) notFound();
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <PreviewContent params={params} />
    </Suspense>
  );
}

async function PreviewContent({ params }: { params: Props["params"] }) {
  const { role, slug } = await params;
  if (!isRole(role)) notFound();
  const path = (slug ?? []).join("/");
  const item = [...PRIMARY_NAV[role], ...SECONDARY_NAV].find((i) => i.href === "/" + path);
  if (path !== "" && !item) notFound();
  const t = await getTranslations("nav");
  return (
    <PreviewShell role={role}>
      <PreviewScreen role={role} path={path} title={item ? t(item.key) : ""} />
    </PreviewShell>
  );
}
