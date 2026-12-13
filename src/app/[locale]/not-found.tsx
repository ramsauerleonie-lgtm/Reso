import { useTranslations } from "next-intl";
import { Compass } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";
import { PublicLayout } from "@/components/public/public-layout";

export default function NotFound() {
  const t = useTranslations("errors");
  return (
    <PublicLayout className="items-center justify-center gap-4 text-center">
      <IconTile size="lg" round>
        <Compass />
      </IconTile>
      <h1 className="text-h1">{t("notFoundTitle")}</h1>
      <p className="text-body">{t("notFoundText")}</p>
      <Button asChild size="lg" className="mt-4">
        <Link href="/">{t("toStart")}</Link>
      </Button>
    </PublicLayout>
  );
}
