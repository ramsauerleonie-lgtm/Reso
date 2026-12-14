import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Administration – Lesezugriffe über geprüfte Funktionen (nur Stammdaten, keine privaten Inhalte). */

export async function getMyPermissions() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_permissions");
  return new Set<string>(data ?? []);
}

export type UserRow = {
  id: string;
  displayName: string | null;
  username: string | null;
  accountKind: string;
  isDemo: boolean;
  accessDisabled: boolean;
  roles: string[];
  schools: string[];
  createdAt: string;
};

export async function searchUsers(query: string | null, role: string | null): Promise<UserRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("admin_search_users", {
    p_query: query ?? undefined,
    p_role: role ?? undefined,
    p_limit: 100,
  });
  return (data ?? []).map((u) => ({
    id: u.id,
    displayName: u.display_name,
    username: u.username,
    accountKind: u.account_kind,
    isDemo: u.is_demo,
    accessDisabled: u.access_disabled,
    roles: u.roles ?? [],
    schools: u.schools ?? [],
    createdAt: u.created_at,
  }));
}

export type UserDetail = {
  id: string;
  display_name: string | null;
  username: string | null;
  account_kind: "adult" | "student";
  locale: string | null;
  is_demo: boolean;
  created_at: string;
  access_disabled_at: string | null;
  is_self: boolean;
  email: string | null;
  roles: { id: string; role: string; school: string | null; granted_at: string; expires_at: string | null }[];
  schools: { name: string; role: string; status: string }[];
  classes: { name: string; school: string; status: string }[];
  parent_links: number;
  licenses: number;
};

export async function getUserDetail(userId: string): Promise<UserDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_user_detail", { p_user: userId });
  if (error || !data) return null;
  return data as unknown as UserDetail;
}

export type AdminStats = Record<
  | "users"
  | "students"
  | "teachers"
  | "parents"
  | "private"
  | "schools"
  | "classes"
  | "programs_published"
  | "contents_draft"
  | "tickets_open"
  | "reports_open"
  | "active_learners_7d",
  number
>;

export async function getAdminStats(): Promise<AdminStats | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_stats");
  if (error || !data) return null;
  return data as unknown as AdminStats;
}

export async function getSettings() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("admin_settings");
  const map = new Map((data ?? []).map((s) => [s.key, s.value as unknown]));
  const goal = Number(map.get("learning.weekly_goal") ?? 5);
  const points = (map.get("growth.points") ?? {}) as Record<string, number>;
  const chatbot = (map.get("ai.chatbot") ?? {}) as { enabled?: boolean; roles?: string[] };
  const moderation = (map.get("ai.moderation") ?? {}) as { enabled?: boolean };
  return {
    weeklyGoal: Number.isFinite(goal) ? goal : 5,
    points,
    ai: {
      chatbotEnabled: Boolean(chatbot.enabled),
      chatbotRoles: Array.isArray(chatbot.roles) ? chatbot.roles.map(String) : [],
      moderationEnabled: Boolean(moderation.enabled),
    },
  };
}
