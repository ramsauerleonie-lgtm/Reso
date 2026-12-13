"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CodeInput } from "@/components/ui/code-input";
import { SecretField, TextField } from "@/components/ui/field";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { SIGNUP_ROLES, type SignupRole } from "@/lib/validation/auth";
import { initialActionState } from "../action-state";
import {
  activateRoleAction,
  forgotPasswordAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
} from "../actions";
import { FormAlert } from "./form-alert";
import { useFormMessages } from "./use-form-messages";

function LocaleField() {
  return <input type="hidden" name="locale" value={useLocale()} />;
}

export function LoginForm({ next, disabled }: { next?: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(signInAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <TextField
        name="email"
        type="email"
        autoComplete="email"
        label={t("auth.emailLabel")}
        defaultValue={state.values?.email}
        error={fieldError("email")}
        required
        disabled={disabled}
      />
      <SecretField
        name="password"
        autoComplete="current-password"
        label={t("auth.passwordLabel")}
        showLabel={t("common.showSecret")}
        hideLabel={t("common.hideSecret")}
        error={fieldError("password")}
        required
        disabled={disabled}
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending} disabled={disabled}>
        {t("auth.login.submit")}
      </Button>
    </form>
  );
}

export function RegisterForm({ initialRole, disabled }: { initialRole?: SignupRole; disabled?: boolean }) {
  const [state, action, pending] = useActionState(signUpAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [role, setRole] = useState<string>(state.values?.signupRole || initialRole || "parent");
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-small font-medium text-foreground">{t("auth.register.roleLegend")}</legend>
        <RadioCardGroup
          name="signupRole"
          label={t("auth.register.roleLegend")}
          value={role}
          onValueChange={setRole}
          disabled={disabled}
          options={SIGNUP_ROLES.map((key) => ({
            value: key,
            title: t(`auth.register.roles.${key}.title`),
            description: t(`auth.register.roles.${key}.description`),
          }))}
        />
      </fieldset>
      <TextField
        name="displayName"
        autoComplete="name"
        label={t("auth.register.nameLabel")}
        placeholder={t("auth.register.namePlaceholder")}
        defaultValue={state.values?.displayName}
        error={fieldError("displayName")}
        maxLength={60}
        required
        disabled={disabled}
      />
      <TextField
        name="email"
        type="email"
        autoComplete="email"
        label={t("auth.emailLabel")}
        defaultValue={state.values?.email}
        error={fieldError("email")}
        required
        disabled={disabled}
      />
      <SecretField
        name="password"
        autoComplete="new-password"
        label={t("auth.passwordLabel")}
        hint={t("auth.passwordHint")}
        showLabel={t("common.showSecret")}
        hideLabel={t("common.hideSecret")}
        error={fieldError("password")}
        required
        disabled={disabled}
      />
      <SecretField
        name="passwordConfirm"
        autoComplete="new-password"
        label={t("auth.passwordConfirmLabel")}
        showLabel={t("common.showSecret")}
        hideLabel={t("common.hideSecret")}
        error={fieldError("passwordConfirm")}
        required
        disabled={disabled}
      />
      <div className="flex flex-col gap-1.5">
        <Checkbox name="acceptTerms" label={t("auth.register.terms")} disabled={disabled} />
        {fieldError("acceptTerms") ? (
          <p role="alert" className="text-small text-danger">
            {fieldError("acceptTerms")}
          </p>
        ) : null}
      </div>
      <Button type="submit" variant="accent" size="lg" block loading={pending} disabled={disabled}>
        {t("auth.register.submit")}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState(forgotPasswordAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  if (state.status === "success") return <FormAlert tone="success">{t("auth.forgot.sent")}</FormAlert>;
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <TextField
        name="email"
        type="email"
        autoComplete="email"
        label={t("auth.emailLabel")}
        defaultValue={state.values?.email}
        error={fieldError("email")}
        required
        disabled={disabled}
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending} disabled={disabled}>
        {t("auth.forgot.submit")}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(resetPasswordAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <SecretField
        name="password"
        autoComplete="new-password"
        label={t("auth.passwordLabel")}
        hint={t("auth.passwordHint")}
        showLabel={t("common.showSecret")}
        hideLabel={t("common.hideSecret")}
        error={fieldError("password")}
        required
      />
      <SecretField
        name="passwordConfirm"
        autoComplete="new-password"
        label={t("auth.passwordConfirmLabel")}
        showLabel={t("common.showSecret")}
        hideLabel={t("common.hideSecret")}
        error={fieldError("passwordConfirm")}
        required
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending}>
        {t("auth.reset.submit")}
      </Button>
    </form>
  );
}

export function ActivateRoleForm() {
  const [state, action, pending] = useActionState(activateRoleAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [code, setCode] = useState(state.values?.code ?? "");
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <LocaleField />
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <CodeInput
        name="code"
        label={t("auth.activate.codeLabel")}
        groups={[4, 4, 4]}
        value={code}
        onChange={setCode}
        error={fieldError("code")}
      />
      <Button type="submit" variant="accent" size="lg" block loading={pending}>
        {t("auth.activate.submit")}
      </Button>
    </form>
  );
}
