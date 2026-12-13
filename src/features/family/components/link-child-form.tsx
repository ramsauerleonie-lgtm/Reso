"use client";

import { useActionState, useState } from "react";
import { useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CodeInput } from "@/components/ui/code-input";
import { initialActionState } from "@/features/auth/action-state";
import { FormAlert } from "@/features/auth/components/form-alert";
import { useFormMessages } from "@/features/auth/components/use-form-messages";
import { redeemParentCodeAction } from "../actions";

export function LinkChildForm() {
  const [state, action, pending] = useActionState(redeemParentCodeAction, initialActionState);
  const { t, fieldError, formError } = useFormMessages(state);
  const [code, setCode] = useState(state.values?.code ?? "");
  return (
    <Card>
      <h2 className="mb-4 text-h3">{t("family.linkTitle")}</h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <input type="hidden" name="locale" value={useLocale()} />
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        {state.status === "success" ? <FormAlert tone="success">{t("family.linked")}</FormAlert> : null}
        <CodeInput
          name="code"
          label={t("family.codeLabel")}
          groups={[5, 5]}
          value={code}
          onChange={setCode}
          error={fieldError("code")}
        />
        <p className="text-small text-muted">{t("family.privacyNote")}</p>
        <Button type="submit" variant="accent" size="lg" block loading={pending}>
          {t("family.submit")}
        </Button>
      </form>
    </Card>
  );
}
