"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { saveAiSettingsAction } from "../actions";
import { AI_CHAT_ROLES, type AiChatRole } from "../schemas";

type AiSettings = { chatbotEnabled: boolean; chatbotRoles: string[]; moderationEnabled: boolean };

/** KI-Schalter (standardmäßig aus). Wirkung nur, wenn zusätzlich ein Anbieter serverseitig eingerichtet ist. */
export function AiSettingsForm({ initial, providerConfigured }: { initial: AiSettings; providerConfigured: boolean }) {
  const t = useTranslations("integrations.ai");
  const tErr = useTranslations("integrations.errors");
  const { toast } = useToast();
  const [chatbot, setChatbot] = useState(initial.chatbotEnabled);
  const [roles, setRoles] = useState<string[]>(initial.chatbotRoles.filter((r) => r !== "student"));
  const [moderation, setModeration] = useState(initial.moderationEnabled);
  const [pending, startTransition] = useTransition();
  return (
    <Card className="flex max-w-2xl flex-col gap-4">
      <h2 className="flex items-center gap-2 text-h3">
        <Bot aria-hidden className="size-5" />
        {t("title")}
      </h2>
      <p className="text-small text-body">{t("intro")}</p>
      <p role="status" className="text-small font-medium text-foreground">
        {providerConfigured ? t("providerConfigured") : t("providerMissing")}
      </p>
      <Switch label={t("chatbot")} description={t("chatbotText")} checked={chatbot} onCheckedChange={setChatbot} />
      <fieldset className="flex flex-col gap-2" disabled={!chatbot}>
        <legend className="mb-1 text-small font-medium text-foreground">{t("roles")}</legend>
        {AI_CHAT_ROLES.map((role) => (
          <Checkbox
            key={role}
            label={t(`role.${role}`)}
            checked={roles.includes(role)}
            onCheckedChange={(v) => setRoles((prev) => (v === true ? [...prev, role] : prev.filter((r) => r !== role)))}
          />
        ))}
        <p className="text-caption text-muted">{t("studentsLocked")}</p>
      </fieldset>
      <Switch
        label={t("moderation")}
        description={t("moderationText")}
        checked={moderation}
        onCheckedChange={setModeration}
      />
      <div>
        <Button
          variant="accent"
          loading={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await saveAiSettingsAction({
                chatbotEnabled: chatbot,
                chatbotRoles: roles as AiChatRole[],
                moderationEnabled: moderation,
              });
              toast(r.ok ? { title: t("saved"), tone: "success" } : { title: tErr(r.error), tone: "error" });
            })
          }
        >
          {t("save")}
        </Button>
      </div>
    </Card>
  );
}
