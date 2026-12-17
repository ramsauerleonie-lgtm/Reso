"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { answersSchema, SURVEY_STATUSES, surveySchema, type Answers, type SurveyInput } from "./schemas";

/**
 * Umfragen – Schreibwege. Zielgruppe, Anonymität, Mindestzahlen und „einmal je Runde“ erzwingt die
 * Datenbank; hier Sitzung + Zod.
 */

export type SurveyError =
  | "notAllowed"
  | "invalidInput"
  | "alreadyAnswered"
  | "hasAnswers"
  | "limitReached"
  | "notFound"
  | "demoReadOnly"
  | "generic";
export type SurveyResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: SurveyError };

function dbError(error: { code?: string } | null): SurveyError {
  switch (error?.code) {
    case "42501":
      return "notAllowed";
    case "22023":
      return "invalidInput";
    case "RS410":
      return "alreadyAnswered";
    case "RS424":
      return "hasAnswers";
    case "RS429":
      return "limitReached";
    case "P0002":
      return "notFound";
    case "RS451":
      return "demoReadOnly";
    default:
      return "generic";
  }
}

async function call<T>(fn: string, args: Record<string, unknown>, doRefresh = true): Promise<SurveyResult<T>> {
  if (!(await getCurrentUser())) return { ok: false, error: "notAllowed" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await (
    supabase.rpc as unknown as (
      f: string,
      a: Record<string, unknown>,
    ) => Promise<{ data: T; error: { code?: string } | null }>
  )(fn, args);
  if (error) return { ok: false, error: dbError(error) };
  if (doRefresh) refresh();
  return { ok: true, data };
}

export async function saveSurveyAction(input: SurveyInput): Promise<SurveyResult<string>> {
  const v = surveySchema.safeParse(input);
  if (!v.success) return { ok: false, error: "invalidInput" };
  const s = v.data;
  return call<string>("save_survey", {
    p_id: s.id,
    p_scope: s.scope,
    p_school: s.scope === "school" ? s.schoolId : null,
    p_class: s.scope === "class" ? s.classId : null,
    p_audience: s.audience,
    p_anonymous: s.anonymous,
    p_title: s.title,
    p_description: s.description,
    p_opens: s.opensAt,
    p_closes: s.closesAt,
    p_recurrence: s.recurrence,
    p_questions: s.questions,
  });
}

export async function setSurveyStatusAction(surveyId: string, status: string): Promise<SurveyResult> {
  const v = z.object({ id: z.uuid(), status: z.enum(SURVEY_STATUSES) }).safeParse({ id: surveyId, status });
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("set_survey_status", { p_id: v.data.id, p_status: v.data.status });
}

export async function deleteSurveyAction(surveyId: string): Promise<SurveyResult> {
  const v = z.uuid().safeParse(surveyId);
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("delete_survey", { p_id: v.data });
}

export async function submitSurveyAction(surveyId: string, answers: Answers): Promise<SurveyResult> {
  const v = z.object({ id: z.uuid(), answers: answersSchema }).safeParse({ id: surveyId, answers });
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call("submit_survey", { p_id: v.data.id, p_answers: v.data.answers });
}

export type ExportRow = {
  respondent: string;
  submitted_on: string | null;
  question_position: number;
  question: string;
  answer: string;
};

/** Rohdaten nur für namentliche Umfragen (Erwachsene); die Datenbank lehnt anonyme ab und protokolliert. */
export async function exportSurveyAction(surveyId: string, round: string): Promise<SurveyResult<ExportRow[]>> {
  const v = z
    .object({ id: z.uuid(), round: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
    .safeParse({ id: surveyId, round });
  if (!v.success) return { ok: false, error: "invalidInput" };
  return call<ExportRow[]>("survey_export", { p_id: v.data.id, p_round: v.data.round }, false);
}
