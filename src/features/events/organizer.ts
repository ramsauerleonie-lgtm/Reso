import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Wo darf die Person Umfragen bzw. Veranstaltungen anlegen? (`public.my_organizer_scopes`) */
export type OrganizerScopes = {
  global: boolean;
  schools: { id: string; name: string }[];
  classes: { id: string; name: string; school: string }[];
};

export async function getOrganizerScopes(kind: "surveys" | "events"): Promise<OrganizerScopes> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_organizer_scopes", { p_kind: kind });
  const raw = (data ?? {}) as Partial<OrganizerScopes>;
  return { global: !!raw.global, schools: raw.schools ?? [], classes: raw.classes ?? [] };
}

export function canOrganize(scopes: OrganizerScopes) {
  return scopes.global || scopes.schools.length > 0 || scopes.classes.length > 0;
}
