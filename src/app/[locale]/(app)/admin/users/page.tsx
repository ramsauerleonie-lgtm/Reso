import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/features/app/components/page-header";
import { CreateInvitationForm } from "@/features/admin/components/admin-forms";
import { appUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminUsersPage() {
  const t = await getTranslations("nav");
  await appUser();
  const supabase = await createSupabaseServerClient();
  const { data: schools } = await supabase.from("schools").select("id, name").is("archived_at", null).order("name");
  return (
    <>
      <PageHeader title={t("users")} />
      <div className="max-w-xl">
        <CreateInvitationForm schools={schools ?? []} />
      </div>
    </>
  );
}
