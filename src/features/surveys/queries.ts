import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AudienceRole, Scope } from "@/features/events/schemas";
import type { Recurrence, SurveyQuestion, SurveyResults, SurveyStatus } from "./schemas";

/** Umfragen – Lesezugriffe nur über geprüfte Datenbankfunktionen. */

export type MySurvey = {
  id: string;
  title: string;
  description: string | null;
  isAnonymous: boolean;
  recurrence: Recurrence;
  closesAt: string | null;
  answered: boolean;
  questionCount: number;
};

export async function getMySurveys(): Promise<MySurvey[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_surveys");
  return (data ?? []).map((s) => ({
    id: s.id,
    title: s.title,
    description: s.description ?? null,
    isAnonymous: s.is_anonymous,
    recurrence: s.recurrence as Recurrence,
    closesAt: s.closes_at ?? null,
    answered: s.answered,
    questionCount: s.question_count,
  }));
}

export type SurveyForm = {
  id: string;
  title: string;
  description: string | null;
  is_anonymous: boolean;
  recurrence: Recurrence;
  closes_at: string | null;
  status: SurveyStatus;
  is_open: boolean;
  can_manage: boolean;
  answered: boolean;
  questions: SurveyQuestion[];
};

export async function getSurveyForm(id: string): Promise<SurveyForm | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("survey_form", { p_id: id });
  if (error || !data) return null;
  return data as unknown as SurveyForm;
}

export type ManagedSurvey = {
  id: string;
  title: string;
  scope: Scope;
  schoolName: string | null;
  className: string | null;
  audience: AudienceRole[];
  isAnonymous: boolean;
  status: SurveyStatus;
  recurrence: Recurrence;
  opensAt: string | null;
  closesAt: string | null;
  responsesCurrent: number;
  responsesTotal: number;
  isMine: boolean;
  createdAt: string;
};

export async function getManagedSurveys(): Promise<ManagedSurvey[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("managed_surveys");
  return (data ?? []).map((s) => ({
    id: s.id,
    title: s.title,
    scope: s.scope as Scope,
    schoolName: s.school_name ?? null,
    className: s.class_name ?? null,
    audience: s.audience as AudienceRole[],
    isAnonymous: s.is_anonymous,
    status: s.status as SurveyStatus,
    recurrence: s.recurrence as Recurrence,
    opensAt: s.opens_at ?? null,
    closesAt: s.closes_at ?? null,
    responsesCurrent: s.responses_current,
    responsesTotal: s.responses_total,
    isMine: s.is_mine,
    createdAt: s.created_at,
  }));
}

export async function getSurveyResults(id: string, round?: string): Promise<SurveyResults | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("survey_results", { p_id: id, ...(round ? { p_round: round } : {}) });
  if (error || !data) return null;
  return data as unknown as SurveyResults;
}
