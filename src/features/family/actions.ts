"use server";

import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fail, type ActionState } from "@/features/auth/action-state";
import { readLocale, readString } from "@/features/auth/server-utils";
import { parentCodeSchema } from "@/lib/validation/auth";

export async function redeemParentCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const locale = readLocale(formData);
  await requireRole(locale, ["parent"]);
  const values = { code: readString(formData, "code") };
  const parsed = parentCodeSchema.safeParse(values.code);
  if (!parsed.success) return { status: "error", fieldErrors: { code: parsed.error.issues[0]!.message }, values };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("redeem_parent_link_code", { p_code: parsed.data });
  if (error) return fail("generic", values);
  const result = data as { ok: boolean; reason?: string };
  if (!result.ok) {
    const reason =
      result.reason === "rate_limited"
        ? "rateLimited"
        : result.reason === "already_linked"
          ? "alreadyLinked"
          : "codeInvalid";
    return fail(reason, values);
  }
  refresh();
  return { status: "success", message: "childLinked" };
}
