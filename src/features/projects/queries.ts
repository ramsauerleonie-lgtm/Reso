import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProjectStatus, ResultKind, Section, TaskStatus, Theme, Visibility } from "./schemas";

/**
 * Projektbereich: alle Abfragen laufen über geprüfte RPCs mit der Sitzung der Person.
 * Projekttabellen sind nicht direkt lesbar (Namen von Teilnehmenden anderer Schulen
 * sollen nur im Projektkontext sichtbar sein).
 */

export type ProjectListItem = {
  id: string;
  title: string;
  theme: Theme;
  status: ProjectStatus;
  className: string | null;
  schoolName: string;
  role: "lead" | "member";
  isOwnerSchool: boolean;
  partnerCount: number;
  tasksTotal: number;
  tasksDone: number;
  myOpenTasks: number;
  endsOn: string | null;
};

export type ProjectMember = {
  userId: string;
  name: string | null;
  role: "lead" | "member";
  schoolId: string;
  schoolName: string;
  teamId: string | null;
  isMe: boolean;
  manageable: boolean;
};

export type ProjectTask = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  teamId: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  milestoneId: string | null;
  dueOn: string | null;
  doneAt: string | null;
  canEdit: boolean;
  canSetStatus: boolean;
  comments: number;
};

export type Milestone = {
  id: string;
  title: string;
  dueOn: string | null;
  doneAt: string | null;
  tasksTotal: number;
  tasksDone: number;
};

export type Material = { id: string; title: string; url: string | null; note: string | null; createdAt: string };
export type ProjectSchool = {
  id: string;
  name: string;
  owner: boolean;
  status: "pending" | "active";
  partnershipId: string | null;
};
export type Team = { id: string; name: string };

export type ProjectDetail = {
  id: string;
  title: string;
  description: string | null;
  goals: string | null;
  theme: Theme;
  status: ProjectStatus;
  startsOn: string | null;
  endsOn: string | null;
  isDemo: boolean;
  classId: string | null;
  className: string | null;
  role: "lead" | "member";
  isOwnerLead: boolean;
  myTeamId: string | null;
  partnered: boolean;
  schools: ProjectSchool[];
  teams: Team[];
  members: ProjectMember[];
  milestones: Milestone[];
  tasks: ProjectTask[];
  materials: Material[];
  pendingComments: number;
};

export type ProjectComment = {
  id: string;
  taskId: string | null;
  authorName: string | null;
  authorSchool: string | null;
  isMe: boolean;
  isUpdate: boolean;
  status: "published" | "pending" | "hidden";
  body: string;
  createdAt: string;
  canModerate: boolean;
  canDelete: boolean;
};

export type ProjectResult = {
  id: string;
  kind: ResultKind;
  title: string;
  summary: string | null;
  sections: Section[];
  status: "draft" | "final";
  visibility: Visibility;
  teamId: string | null;
  teamName: string | null;
  updatedAt: string;
  canEdit: boolean;
};

export type ResultDetail = {
  id: string;
  projectId: string;
  projectTitle: string;
  theme: Theme;
  kind: ResultKind;
  title: string;
  summary: string | null;
  sections: Section[];
  status: "draft" | "final";
  visibility: Visibility;
  teamName: string | null;
  teamId: string | null;
  updatedAt: string;
  isMember: boolean;
  canEdit: boolean;
  isLead: boolean;
  hasClass: boolean;
};

export type SharedResult = {
  id: string;
  projectTitle: string;
  theme: Theme;
  kind: ResultKind;
  title: string;
  summary: string | null;
  teamName: string | null;
  visibility: Visibility;
  sharedAt: string | null;
};

export type Idea = {
  id: string;
  className: string;
  title: string;
  description: string | null;
  status: "open" | "accepted" | "declined";
  note: string | null;
  projectId: string | null;
  createdAt: string;
};

export type ClassIdea = Idea & { classId: string; authorName: string | null };

export type Candidate = { userId: string; name: string | null; kind: "student" | "teacher"; className: string | null };

export type PendingPartnership = {
  id: string;
  side: "owner" | "partner";
  projectId: string;
  projectTitle: string;
  projectDescription: string | null;
  projectGoals: string | null;
  ownerSchool: string;
  partnerSchool: string;
  partnerSchoolId: string;
  ownerApproved: boolean;
  createdAt: string;
};

export type ProjectContexts = {
  schools: { id: string; name: string }[];
  classes: { id: string; name: string; schoolId: string }[];
};

export async function getMyProjects(): Promise<ProjectListItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_projects");
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    title: p.title,
    theme: p.theme as Theme,
    status: p.status as ProjectStatus,
    className: p.class_name,
    schoolName: p.school_name,
    role: p.role as "lead" | "member",
    isOwnerSchool: p.is_owner_school,
    partnerCount: p.partner_count,
    tasksTotal: p.tasks_total,
    tasksDone: p.tasks_done,
    myOpenTasks: p.my_open_tasks,
    endsOn: p.ends_on,
  }));
}

export async function getProjectContexts(): Promise<ProjectContexts> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_project_contexts");
  if (error) throw error;
  return (data as ProjectContexts | null) ?? { schools: [], classes: [] };
}

export async function getProject(projectId: string): Promise<ProjectDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("project_detail", { p_project: projectId });
  if (error) throw error;
  return (data as ProjectDetail | null) ?? null;
}

export async function getMemberCandidates(projectId: string): Promise<Candidate[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("project_member_candidates", { p_project: projectId });
  if (error) return [];
  return (data ?? []).map((c) => ({
    userId: c.user_id,
    name: c.name,
    kind: c.kind as "student" | "teacher",
    className: c.class_name,
  }));
}

export async function getProjectComments(projectId: string, taskId?: string | null): Promise<ProjectComment[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("project_comments", {
    p_project: projectId,
    ...(taskId ? { p_task: taskId } : {}),
  });
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    taskId: c.task_id,
    authorName: c.author_name,
    authorSchool: c.author_school,
    isMe: c.is_me,
    isUpdate: c.is_update,
    status: c.status as ProjectComment["status"],
    body: c.body,
    createdAt: c.created_at,
    canModerate: c.can_moderate,
    canDelete: c.can_delete,
  }));
}

export async function getProjectResults(projectId: string): Promise<ProjectResult[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("project_results", { p_project: projectId });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind as ResultKind,
    title: r.title,
    summary: r.summary,
    sections: (r.sections as Section[] | null) ?? [],
    status: r.status as "draft" | "final",
    visibility: r.visibility as Visibility,
    teamId: r.team_id,
    teamName: r.team_name,
    updatedAt: r.updated_at,
    canEdit: r.can_edit,
  }));
}

export async function getResult(resultId: string): Promise<ResultDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("result_detail", { p_result: resultId });
  if (error) throw error;
  return (data as ResultDetail | null) ?? null;
}

export async function getSharedResults(): Promise<SharedResult[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("shared_results");
  if (error) return [];
  return (data ?? []).map((r) => ({
    id: r.id,
    projectTitle: r.project_title,
    theme: r.theme as Theme,
    kind: r.kind as ResultKind,
    title: r.title,
    summary: r.summary,
    teamName: r.team_name,
    visibility: r.visibility as Visibility,
    sharedAt: r.shared_at,
  }));
}

export async function getMyIdeas(): Promise<Idea[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_project_ideas");
  if (error) throw error;
  return (data ?? []).map((i) => ({
    id: i.id,
    className: i.class_name,
    title: i.title,
    description: i.description,
    status: i.status as Idea["status"],
    note: i.note,
    projectId: i.project_id,
    createdAt: i.created_at,
  }));
}

export async function getClassIdeas(classId?: string): Promise<ClassIdea[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("class_project_ideas", classId ? { p_class: classId } : {});
  if (error) throw error;
  return (data ?? []).map((i) => ({
    id: i.id,
    classId: i.class_id,
    className: i.class_name,
    authorName: i.author_name,
    title: i.title,
    description: i.description,
    status: i.status as Idea["status"],
    note: i.note,
    projectId: i.project_id,
    createdAt: i.created_at,
  }));
}

/** Aktive Klassen der angemeldeten Schüler:in (für Ideen-Vorschläge). */
export async function getMyActiveClasses(): Promise<{ id: string; name: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return [];
  const { data } = await supabase
    .from("class_memberships")
    .select("class_id, classes!inner(name, archived_at)")
    .eq("student_id", userId)
    .eq("status", "active")
    .is("classes.archived_at", null);
  return (data ?? []).map((m) => ({ id: m.class_id, name: m.classes.name }));
}

export async function getPartnerOptions(projectId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("partner_school_options", { p_project: projectId });
  if (error) return [];
  return data ?? [];
}

export async function getPendingPartnerships(): Promise<PendingPartnership[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("pending_project_partnerships");
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    side: p.side as "owner" | "partner",
    projectId: p.project_id,
    projectTitle: p.project_title,
    projectDescription: p.project_description,
    projectGoals: p.project_goals,
    ownerSchool: p.owner_school,
    partnerSchool: p.partner_school,
    partnerSchoolId: p.partner_school_id,
    ownerApproved: p.owner_approved,
    createdAt: p.created_at,
  }));
}

export async function getPartnerLeadCandidates(
  partnershipId: string,
): Promise<{ userId: string; name: string | null }[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("partner_lead_candidates", { p_partnership: partnershipId });
  if (error) return [];
  return (data ?? []).map((c) => ({ userId: c.user_id, name: c.name }));
}
