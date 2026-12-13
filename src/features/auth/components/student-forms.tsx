"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CodeInput } from "@/components/ui/code-input";
import { SecretField, TextField } from "@/components/ui/field";
import { normalizeCode } from "@/lib/validation/auth";
import { initialActionState } from "../action-state";
import {
  checkClassCodeAction,
  createStudentAccountAction,
  studentResetPinAction,
  studentSignInAction,
} from "../student-actions";
import { FormAlert } from "./form-alert";
import { useFormMessages } from "./use-form-messages";

function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

/** PIN-Feld: nur Ziffern, Zahlentastatur. */
function PinField(props: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  autoComplete: string;
  disabled?: boolean;
}) {
  const { t } = useFormMessages(initialActionState);
  return (
    <SecretField
      {...props}
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={6}
      showLabel={t("common.showSecret")}
      hideLabel={t("common.hideSecret")}
      required
    />
  );
}

/** Klassencode aus dem QR-Link (?code=…) übernehmen – nur zur Vorbefüllung. */
export function ClassCodeFormFromUrl({ disabled }: { disabled?: boolean }) {
  const raw = useSearchParams().get("code") ?? "";
  const initialCode = normalizeCode(raw).slice(0, 8);
  return <ClassCodeForm disabled={disabled} initialCode={initialCode} />;
}

export function ClassCodeForm({ disabled, initialCode = "" }: { disabled?: boolean; initialCode?: string }) {
  const [state, action, pending] = useActionState(checkClassCodeAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [code, setCode] = useState(state.values?.code ?? initialCode);
  return (
    <form action={action} noValidate className="flex flex-col gap-6">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <CodeInput
        name="code"
        label={t("join.code.label")}
        groups={[4, 4]}
        value={code}
        onChange={setCode}
        error={fieldError("code")}
        disabled={disabled}
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending} disabled={disabled}>
        {t("join.code.submit")}
      </Button>
    </form>
  );
}

export function StudentProfileForm() {
  const [state, action, pending] = useActionState(createStudentAccountAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <TextField
        name="alias"
        autoComplete="nickname"
        label={t("join.profile.aliasLabel")}
        placeholder={t("join.profile.aliasPlaceholder")}
        defaultValue={state.values?.alias}
        error={fieldError("alias")}
        maxLength={60}
        required
      />
      <TextField
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        label={t("join.profile.usernameLabel")}
        hint={t("join.profile.usernameHint")}
        defaultValue={state.values?.username}
        error={fieldError("username")}
        maxLength={24}
        required
      />
      <PinField
        name="pin"
        autoComplete="new-password"
        label={t("join.profile.pinLabel")}
        hint={t("join.profile.pinHint")}
        error={fieldError("pin")}
      />
      <PinField
        name="pinConfirm"
        autoComplete="new-password"
        label={t("join.profile.pinConfirmLabel")}
        error={fieldError("pinConfirm")}
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending}>
        {t("join.profile.submit")}
      </Button>
    </form>
  );
}

export function StudentLoginForm({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState(studentSignInAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <TextField
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        label={t("studentLogin.usernameLabel")}
        defaultValue={state.values?.username}
        error={fieldError("username")}
        required
        disabled={disabled}
      />
      <PinField
        name="pin"
        autoComplete="current-password"
        label={t("studentLogin.pinLabel")}
        error={fieldError("pin")}
        disabled={disabled}
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending} disabled={disabled}>
        {t("studentLogin.submit")}
      </Button>
    </form>
  );
}

export function StudentResetPinForm({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState(studentResetPinAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [code, setCode] = useState(state.values?.code ?? "");
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <CodeInput
        name="code"
        label={t("studentLogin.reset.codeLabel")}
        groups={[5, 5]}
        value={code}
        onChange={setCode}
        error={fieldError("code")}
        disabled={disabled}
      />
      <PinField
        name="pin"
        autoComplete="new-password"
        label={t("join.profile.pinLabel")}
        hint={t("join.profile.pinHint")}
        error={fieldError("pin")}
        disabled={disabled}
      />
      <PinField
        name="pinConfirm"
        autoComplete="new-password"
        label={t("join.profile.pinConfirmLabel")}
        error={fieldError("pinConfirm")}
        disabled={disabled}
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending} disabled={disabled}>
        {t("studentLogin.reset.submit")}
      </Button>
    </form>
  );
}
