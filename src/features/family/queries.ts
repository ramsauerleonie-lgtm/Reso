import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getMyChildren(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("parent_student_links")
    .select("id, student:profiles!parent_student_links_student_id_fkey(id, display_name, username)")
    .eq("parent_id", userId)
    .eq("status", "active");
  return (data ?? []).flatMap((row) =>
    row.student
      ? [{ linkId: row.id, id: row.student.id, name: row.student.display_name ?? row.student.username ?? "" }]
      : [],
  );
}
