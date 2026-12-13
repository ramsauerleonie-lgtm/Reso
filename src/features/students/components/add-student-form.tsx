"use client";

import { useActionState, useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { initialActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { LocaleField } from "@/features/classes/components/class-forms";
import { addStudentAction } from "../actions";
import { CodesResult } from "./codes-result";

export function AddStudentForm({ classId }: { classId: string }) {
  const [round, setRound] = useState(0);
  return <AddStudentFormInner key={round} classId={classId} onAnother={() => setRound((r) => r + 1)} />;
}

function AddStudentFormInner({ classId, onAnother }: { classId: string; onAnother: () => void }) {
  const [state, action, pending] = useActionState(addStudentAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  if (state.status === "success" && state.data) {
    const d = state.data;
    return (
      <CodesResult
        codes={[
          { displayName: d.displayName!, username: d.username!, code: d.code || null, expiresAt: d.expiresAt || null },
        ]}
        onClose={onAnother}
      />
    );
  }
  return (
    <Card>
      <h2 className="text-h3">{t("teach.students.addTitle")}</h2>
      <p className="mt-1 mb-4 text-small text-body">{t("teach.students.addText")}</p>
      <form action={action} noValidate className="flex flex-col gap-4">
        <LocaleField />
        <input type="hidden" name="classId" value={classId} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <TextField
          name="displayName"
          label={t("teach.students.displayNameLabel")}
          hint={t("teach.students.displayNameHint")}
          defaultValue={state.values?.displayName}
          error={fieldError("displayName")}
          maxLength={60}
          autoComplete="off"
          required
        />
        <TextField
          name="username"
          label={t("teach.students.usernameLabel")}
          hint={t("teach.students.usernameHint")}
          optionalLabel={t("common.optional")}
          defaultValue={state.values?.username}
          error={fieldError("username")}
          maxLength={24}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <Button type="submit" variant="primary" size="md" loading={pending}>
          <UserPlus aria-hidden />
          {t("teach.students.add")}
        </Button>
      </form>
    </Card>
  );
}
