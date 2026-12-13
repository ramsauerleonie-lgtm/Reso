import { MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon-tile";
import { AuthFrame } from "@/features/auth/components/auth-frame";

export default function CheckEmailPage() {
  const t = useTranslations("auth.checkEmail");
  return (
    <AuthFrame title={t("title")}>
      <IconTile size="lg" round tone="sky">
        <MailCheck />
      </IconTile>
      <p className="mt-6 text-body">{t("text")}</p>
      <Button asChild variant="secondary" size="lg" block className="mt-8">
        <Link href="/login">{t("back")}</Link>
      </Button>
    </AuthFrame>
  );
}
