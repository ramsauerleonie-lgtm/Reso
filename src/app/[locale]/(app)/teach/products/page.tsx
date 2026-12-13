import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Package } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/features/app/components/page-header";
import { getClassProducts, getMyClasses } from "@/features/classes/queries";
import { ClassProductToggles, RedeemLicenseForm } from "@/features/licenses/components/license-ui";
import { appUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/teach/products">;

/** Produktfreischaltung: Klasse wählen, Produkte per Schalter aktivieren. */
export default async function ProductsPage({ searchParams }: Props) {
  const t = await getTranslations("common");
  return (
    <Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <Products searchParams={searchParams} />
    </Suspense>
  );
}

async function Products({ searchParams }: Pick<Props, "searchParams">) {
  const t = await getTranslations("licenses");
  const user = await appUser();
  const classes = await getMyClasses(user.id);
  const { class: requested } = await searchParams;
  const selected = classes.find((c) => c.id === requested) ?? classes[0];
  const products = selected ? await getClassProducts(selected.id) : [];
  return (
    <>
      <PageHeader title={t("productsTitle")} description={t("productsSubtitle")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="flex flex-col gap-4">
          {classes.length === 0 ? (
            <EmptyState icon={<Package />} title={t("noClassesTitle")} description={t("noClassesText")} />
          ) : (
            <>
              <nav aria-label={t("chooseClass")}>
                <p className="mb-2 text-small font-medium text-foreground">{t("chooseClass")}</p>
                <ul className="flex flex-wrap gap-2">
                  {classes.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/teach/products?class=${c.id}`}
                        aria-current={c.id === selected?.id ? "page" : undefined}
                        className={cn(
                          "inline-flex h-11 items-center rounded-full border px-4 text-small font-medium",
                          c.id === selected?.id
                            ? "border-accent bg-accent text-accent-foreground"
                            : "border-border bg-surface text-foreground hover:border-border-strong",
                        )}
                      >
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              {selected ? <ClassProductToggles classId={selected.id} products={products} /> : null}
            </>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <RedeemLicenseForm />
          <Link href="/licenses" className="text-small font-medium text-foreground underline underline-offset-4">
            {t("toMyLicenses")}
          </Link>
        </div>
      </div>
    </>
  );
}
