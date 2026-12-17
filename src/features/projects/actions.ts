"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  PROJECT_STATUSES,
  TASK_STATUSES,
  VISIBILITIES,
  commentSchema,
  ideaDecisionSchema,
  ideaSchema,
  materialSchema,
  milestoneSchema,
  partnershipDecisionSchema,
  projectCreateSchema,
  projectSchema,
  resultSchema,
  taskSchema,
  teamSchema,
  type MaterialInput,
  type ProjectCreateInput,
  type ProjectInput,
  type ResultInput,
  type TaskInput,
} from "./schemas";

/**
 * Projektbereich – Schreibwege. Jede Aktion: Sitzung, Zod-Validierung, dann eine
 * geprüfte Datenbankfunktion (Rolle im Projekt, Schule, Grenzen, Audit).
 */

export type ProjectError =
  "notAllowed" | "invalidInput" | "restricted" | "limitReached" | "confirmMismatch" | "demoReadOnly" | "generic";
export type ProjectResultState<T = undefined> = { ok: true; data?: T } | { ok: false; error: ProjectError };

type DbError = { code?: string; message?: string } | null;

function dbError(error: DbError): ProjectError {
  switch (error?.code) {
    case "42501":
      return "notAllowed";
    case "RS423":
      return "restricted";
    case "RS429":
      return "limitReached";
    case "22023":
      return error.message?.includes("confirmation") ? "confirmMismatch" : "invalidInput";
    case "23514":
    case "23505":
    case "22007":
    case "22008":
      return "invalidInput";
    case "RS451":
      return "demoReadOnly";
    default:
      return "generic";
  }
}

const id = z.uuid();

async function client() {
  const user = await getCurrentUser();
  if (!user) return null;
  return await createSupabaseServerClient();
}

async function call<T>(
  fn: (s: Awaited<ReturnType<typeof createSupabaseServerClient>>) => PromiseLike<{ data: T | null; error: DbError }>,
): Promise<ProjectResultState<T>> {
  const supabase = await client();
  if (!supabase) return { ok: false, error: "notAllowed" };
  const { data, error } = await fn(supabase);
  if (error) return { ok: false, error: dbError(error) };
  refresh();
  return { ok: true, data: data ?? undefined };
}

function invalid(): { ok: false; error: ProjectError } {
  return { ok: false, error: "invalidInput" };
}

// --- Projekte ---------------------------------------------------------------------------

export async function createProjectAction(input: ProjectCreateInput): Promise<ProjectResultState<{ id: string }>> {
  const v = projectCreateSchema.safeParse(input);
  if (!v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("create_project", {
      p_school: d.schoolId,
      p_class: d.classId as string,
      p_title: d.title,
      p_description: d.description,
      p_goals: d.goals,
      p_theme: d.theme,
      p_starts: d.startsOn as string,
      p_ends: d.endsOn as string,
      p_add_class: d.classId ? d.addClass : false,
    }),
  );
  return r.ok ? { ok: true, data: { id: r.data as string } } : r;
}

export async function updateProjectAction(projectId: string, input: ProjectInput): Promise<ProjectResultState> {
  const v = projectSchema.safeParse(input);
  if (!id.safeParse(projectId).success || !v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("update_project", {
      p_project: projectId,
      p_title: d.title,
      p_description: d.description,
      p_goals: d.goals,
      p_theme: d.theme,
      p_starts: d.startsOn as string,
      p_ends: d.endsOn as string,
    }),
  );
  return r.ok ? { ok: true } : r;
}

export async function setProjectStatusAction(projectId: string, status: string): Promise<ProjectResultState> {
  const v = z.enum(PROJECT_STATUSES).safeParse(status);
  if (!id.safeParse(projectId).success || !v.success) return invalid();
  const r = await call((s) => s.rpc("set_project_status", { p_project: projectId, p_status: v.data }));
  return r.ok ? { ok: true } : r;
}

export async function deleteProjectAction(projectId: string, confirmTitle: string): Promise<ProjectResultState> {
  if (!id.safeParse(projectId).success || typeof confirmTitle !== "string" || confirmTitle.length > 200)
    return invalid();
  const r = await call((s) => s.rpc("delete_project", { p_project: projectId, p_confirm_title: confirmTitle }));
  return r.ok ? { ok: true } : r;
}

// --- Mitglieder & Gruppen --------------------------------------------------------------

export async function addMembersAction(
  projectId: string,
  userIds: string[],
  role: "lead" | "member",
): Promise<ProjectResultState> {
  const v = z
    .object({ projectId: id, userIds: z.array(id).min(1).max(100), role: z.enum(["lead", "member"]) })
    .safeParse({ projectId, userIds, role });
  if (!v.success) return invalid();
  const r = await call((s) =>
    s.rpc("add_project_members", { p_project: projectId, p_users: v.data.userIds, p_role: v.data.role }),
  );
  return r.ok ? { ok: true } : r;
}

export async function removeMemberAction(projectId: string, userId: string): Promise<ProjectResultState> {
  if (!id.safeParse(projectId).success || !id.safeParse(userId).success) return invalid();
  const r = await call((s) => s.rpc("remove_project_member", { p_project: projectId, p_user: userId }));
  return r.ok ? { ok: true } : r;
}

export async function saveTeamAction(input: { projectId: string; teamId: string | null; name: string }) {
  const v = teamSchema.safeParse(input);
  if (!v.success) return invalid();
  const r = await call((s) =>
    s.rpc("save_project_team", { p_project: v.data.projectId, p_team: v.data.teamId as string, p_name: v.data.name }),
  );
  return r.ok ? ({ ok: true } as const) : r;
}

export async function deleteTeamAction(teamId: string): Promise<ProjectResultState> {
  if (!id.safeParse(teamId).success) return invalid();
  const r = await call((s) => s.rpc("delete_project_team", { p_team: teamId }));
  return r.ok ? { ok: true } : r;
}

export async function setMemberTeamAction(
  projectId: string,
  userId: string,
  teamId: string | null,
): Promise<ProjectResultState> {
  if (!id.safeParse(projectId).success || !id.safeParse(userId).success) return invalid();
  if (teamId !== null && !id.safeParse(teamId).success) return invalid();
  const r = await call((s) =>
    s.rpc("set_member_team", { p_project: projectId, p_user: userId, p_team: teamId as string }),
  );
  return r.ok ? { ok: true } : r;
}

// --- Meilensteine & Aufgaben -----------------------------------------------------------

export async function saveMilestoneAction(input: {
  projectId: string;
  milestoneId: string | null;
  title: string;
  dueOn: string | null;
}): Promise<ProjectResultState> {
  const v = milestoneSchema.safeParse(input);
  if (!v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("save_milestone", {
      p_project: d.projectId,
      p_milestone: d.milestoneId as string,
      p_title: d.title,
      p_due: d.dueOn as string,
    }),
  );
  return r.ok ? { ok: true } : r;
}

export async function setMilestoneDoneAction(milestoneId: string, done: boolean): Promise<ProjectResultState> {
  if (!id.safeParse(milestoneId).success) return invalid();
  const r = await call((s) => s.rpc("set_milestone_done", { p_milestone: milestoneId, p_done: done === true }));
  return r.ok ? { ok: true } : r;
}

export async function deleteMilestoneAction(milestoneId: string): Promise<ProjectResultState> {
  if (!id.safeParse(milestoneId).success) return invalid();
  const r = await call((s) => s.rpc("delete_milestone", { p_milestone: milestoneId }));
  return r.ok ? { ok: true } : r;
}

export async function saveTaskAction(input: TaskInput): Promise<ProjectResultState> {
  const v = taskSchema.safeParse(input);
  if (!v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("save_project_task", {
      p_project: d.projectId,
      p_task: d.taskId as string,
      p_title: d.title,
      p_description: d.description,
      p_team: d.teamId as string,
      p_assignee: d.assigneeId as string,
      p_milestone: d.milestoneId as string,
      p_due: d.dueOn as string,
    }),
  );
  return r.ok ? { ok: true } : r;
}

export async function setTaskStatusAction(taskId: string, status: string): Promise<ProjectResultState> {
  const v = z.enum(TASK_STATUSES).safeParse(status);
  if (!id.safeParse(taskId).success || !v.success) return invalid();
  const r = await call((s) => s.rpc("set_task_status", { p_task: taskId, p_status: v.data }));
  return r.ok ? { ok: true } : r;
}

export async function deleteTaskAction(taskId: string): Promise<ProjectResultState> {
  if (!id.safeParse(taskId).success) return invalid();
  const r = await call((s) => s.rpc("delete_project_task", { p_task: taskId }));
  return r.ok ? { ok: true } : r;
}

// --- Materialien -------------------------------------------------------------------------

export async function saveMaterialAction(input: MaterialInput): Promise<ProjectResultState> {
  const v = materialSchema.safeParse(input);
  if (!v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("save_project_material", {
      p_project: d.projectId,
      p_material: d.materialId as string,
      p_title: d.title,
      p_url: d.url,
      p_note: d.note,
    }),
  );
  return r.ok ? { ok: true } : r;
}

export async function deleteMaterialAction(materialId: string): Promise<ProjectResultState> {
  if (!id.safeParse(materialId).success) return invalid();
  const r = await call((s) => s.rpc("delete_project_material", { p_material: materialId }));
  return r.ok ? { ok: true } : r;
}

// --- Austausch ------------------------------------------------------------------------------

export async function addCommentAction(input: {
  projectId: string;
  taskId: string | null;
  body: string;
  isUpdate: boolean;
}): Promise<ProjectResultState<{ status: "published" | "pending" }>> {
  const v = commentSchema.safeParse(input);
  if (!v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("add_project_comment", {
      p_project: d.projectId,
      p_task: d.taskId as string,
      p_body: d.body,
      p_update: d.isUpdate,
    }),
  );
  if (!r.ok) return r;
  const status = (r.data as { status?: string } | undefined)?.status === "pending" ? "pending" : "published";
  return { ok: true, data: { status } };
}

export async function moderateCommentAction(
  commentId: string,
  action: "approve" | "hide" | "restore",
): Promise<ProjectResultState> {
  const v = z.enum(["approve", "hide", "restore"]).safeParse(action);
  if (!id.safeParse(commentId).success || !v.success) return invalid();
  const r = await call((s) => s.rpc("moderate_project_comment", { p_comment: commentId, p_action: v.data }));
  return r.ok ? { ok: true } : r;
}

export async function deleteCommentAction(commentId: string): Promise<ProjectResultState> {
  if (!id.safeParse(commentId).success) return invalid();
  const r = await call((s) => s.rpc("delete_project_comment", { p_comment: commentId }));
  return r.ok ? { ok: true } : r;
}

// --- Ergebnisse ------------------------------------------------------------------------------

export async function saveResultAction(input: ResultInput): Promise<ProjectResultState<{ id: string }>> {
  const v = resultSchema.safeParse(input);
  if (!v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("save_project_result", {
      p_project: d.projectId,
      p_result: d.resultId as string,
      p_kind: d.kind,
      p_title: d.title,
      p_summary: d.summary,
      p_sections: d.sections,
      p_team: d.teamId as string,
    }),
  );
  return r.ok ? { ok: true, data: { id: r.data as string } } : r;
}

export async function setResultStatusAction(resultId: string, status: "draft" | "final"): Promise<ProjectResultState> {
  const v = z.enum(["draft", "final"]).safeParse(status);
  if (!id.safeParse(resultId).success || !v.success) return invalid();
  const r = await call((s) => s.rpc("set_result_status", { p_result: resultId, p_status: v.data }));
  return r.ok ? { ok: true } : r;
}

export async function shareResultAction(resultId: string, visibility: string): Promise<ProjectResultState> {
  const v = z.enum(VISIBILITIES).safeParse(visibility);
  if (!id.safeParse(resultId).success || !v.success) return invalid();
  const r = await call((s) => s.rpc("share_project_result", { p_result: resultId, p_visibility: v.data }));
  return r.ok ? { ok: true } : r;
}

export async function deleteResultAction(resultId: string): Promise<ProjectResultState> {
  if (!id.safeParse(resultId).success) return invalid();
  const r = await call((s) => s.rpc("delete_project_result", { p_result: resultId }));
  return r.ok ? { ok: true } : r;
}

// --- Ideen ---------------------------------------------------------------------------------------

export async function submitIdeaAction(input: {
  classId: string;
  title: string;
  description: string;
}): Promise<ProjectResultState> {
  const v = ideaSchema.safeParse(input);
  if (!v.success) return invalid();
  const r = await call((s) =>
    s.rpc("submit_project_idea", {
      p_class: v.data.classId,
      p_title: v.data.title,
      p_description: v.data.description,
    }),
  );
  return r.ok ? { ok: true } : r;
}

export async function withdrawIdeaAction(ideaId: string): Promise<ProjectResultState> {
  if (!id.safeParse(ideaId).success) return invalid();
  const r = await call((s) => s.rpc("withdraw_project_idea", { p_idea: ideaId }));
  return r.ok ? { ok: true } : r;
}

export async function decideIdeaAction(input: {
  ideaId: string;
  accept: boolean;
  note: string;
}): Promise<ProjectResultState<{ projectId: string | null }>> {
  const v = ideaDecisionSchema.safeParse(input);
  if (!v.success) return invalid();
  const r = await call((s) =>
    s.rpc("decide_project_idea", { p_idea: v.data.ideaId, p_accept: v.data.accept, p_note: v.data.note }),
  );
  return r.ok ? { ok: true, data: { projectId: (r.data as string | undefined) ?? null } } : r;
}

// --- Partnerschulen -------------------------------------------------------------------------

export async function invitePartnerAction(projectId: string, schoolId: string): Promise<ProjectResultState> {
  if (!id.safeParse(projectId).success || !id.safeParse(schoolId).success) return invalid();
  const r = await call((s) => s.rpc("invite_partner_school", { p_project: projectId, p_school: schoolId }));
  return r.ok ? { ok: true } : r;
}

export async function decidePartnershipAction(input: {
  partnershipId: string;
  side: "owner" | "partner";
  approve: boolean;
  leadId: string | null;
}): Promise<ProjectResultState<{ status: string }>> {
  const v = partnershipDecisionSchema.safeParse(input);
  if (!v.success) return invalid();
  const d = v.data;
  const r = await call((s) =>
    s.rpc("decide_project_partnership", {
      p_partnership: d.partnershipId,
      p_side: d.side,
      p_approve: d.approve,
      ...(d.leadId ? { p_lead: d.leadId } : {}),
    }),
  );
  return r.ok ? { ok: true, data: { status: String(r.data ?? "") } } : r;
}

export async function endPartnershipAction(partnershipId: string): Promise<ProjectResultState> {
  if (!id.safeParse(partnershipId).success) return invalid();
  const r = await call((s) => s.rpc("end_project_partnership", { p_partnership: partnershipId }));
  return r.ok ? { ok: true } : r;
}
