"use client";

import { useState, useTransition } from "react";
import { Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextAreaField, TextField } from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { saveEventAction } from "../actions";
import { EVENT_CATEGORIES, eventSchema, isMeetingUrl, type EventCategory } from "../schemas";
import { initialScope, ScopePicker, type ScopeOptions, type ScopeValue } from "./scope-picker";

/** ISO-Zeitpunkt → Wert für `<input type="datetime-local">` in der Zeitzone des Geräts. */
export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Wert aus `datetime-local` → ISO (UTC) oder null. */
export function fromLocalInput(value: string) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export type EventFormValue = {
  id: string | null;
  scope: ScopeValue;
  category: EventCategory;
  title: string;
  description: string;
  location: string;
  meetingUrl: string;
  startsAt: string | null;
  endsAt: string | null;
  registration: "none" | "open";
  capacity: number | null;
  registrationClosesAt: string | null;
};

export function EventForm({ initial, options }: { initial: EventFormValue | null; options: ScopeOptions }) {
  const t = useTranslations("events.form");
  const tc = useTranslations("events.categories");
  const tErr = useTranslations("events.errors");
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [scope, setScope] = useState<ScopeValue>(initial?.scope ?? initialScope(options, ["student"]));
  const [category, setCategory] = useState<EventCategory>(initial?.category ?? "workshop");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [meetingUrl, setMeetingUrl] = useState(initial?.meetingUrl ?? "");
  const [starts, setStarts] = useState(toLocalInput(initial?.startsAt ?? null));
  const [ends, setEnds] = useState(toLocalInput(initial?.endsAt ?? null));
  const [registration, setRegistration] = useState(initial ? initial.registration === "open" : true);
  const [capacity, setCapacity] = useState(initial?.capacity ? String(initial.capacity) : "");
  const [closes, setCloses] = useState(toLocalInput(initial?.registrationClosesAt ?? null));
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const input = {
      id: initial?.id ?? null,
      scope: scope.scope,
      schoolId: scope.scope === "school" ? scope.schoolId : null,
      classId: scope.scope === "class" ? scope.classId : null,
      audience: scope.audience,
      category,
      title,
      description,
      location,
      meetingUrl,
      startsAt: fromLocalInput(starts) ?? "",
      endsAt: fromLocalInput(ends) ?? "",
      registration: registration ? ("open" as const) : ("none" as const),
      capacity: registration && capacity ? Number(capacity) : null,
      registrationClosesAt: registration ? fromLocalInput(closes) : null,
    };
    const v = eventSchema.safeParse(input);
    if (!v.success) {
      const issue = v.error.issues[0];
      const field = String(issue?.path[0] ?? "");
      setError(
        field === "meetingUrl"
          ? t("httpsOnly")
          : field === "audience"
            ? t("audienceRequired")
            : field === "endsAt" || field === "startsAt"
              ? t("timeInvalid")
              : field === "registrationClosesAt"
                ? t("closesInvalid")
                : t("required"),
      );
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await saveEventAction(input);
      if (!r.ok) return toast({ title: tErr(r.error), tone: "error" });
      toast({ title: t("saved"), tone: "success" });
      router.push(`/events/${r.data ?? initial?.id}`);
    });
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card className="flex flex-col gap-4">
        <SelectField
          label={t("category")}
          value={category}
          onChange={(v) => setCategory(v as EventCategory)}
          options={EVENT_CATEGORIES.map((c) => ({ value: c, label: tc(c) }))}
        />
        <TextField label={t("title")} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
        <TextAreaField
          label={t("description")}
          optionalLabel={t("optional")}
          value={description}
          maxLength={4000}
          counter
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("starts")}
            type="datetime-local"
            value={starts}
            onChange={(e) => setStarts(e.target.value)}
          />
          <TextField label={t("ends")} type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} />
        </div>
        <TextField
          label={t("location")}
          optionalLabel={t("optional")}
          value={location}
          maxLength={200}
          onChange={(e) => setLocation(e.target.value)}
        />
        <TextField
          label={t("meetingUrl")}
          optionalLabel={t("optional")}
          hint={t("meetingUrlHint")}
          type="url"
          inputMode="url"
          value={meetingUrl}
          maxLength={500}
          error={meetingUrl && !isMeetingUrl(meetingUrl.trim()) ? t("httpsOnly") : undefined}
          onChange={(e) => setMeetingUrl(e.target.value)}
        />
      </Card>
      <Card>
        <ScopePicker value={scope} onChange={setScope} options={options} locked={!!initial} />
      </Card>
      <Card className="flex flex-col gap-4">
        <Switch
          label={t("registration")}
          description={t("registrationHint")}
          checked={registration}
          onCheckedChange={setRegistration}
        />
        {registration ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t("capacity")}
              optionalLabel={t("optional")}
              type="number"
              inputMode="numeric"
              min={1}
              max={10000}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))}
            />
            <TextField
              label={t("closes")}
              optionalLabel={t("optional")}
              type="datetime-local"
              value={closes}
              onChange={(e) => setCloses(e.target.value)}
            />
          </div>
        ) : null}
      </Card>
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" loading={pending} className="self-start">
        <Save aria-hidden />
        {t("save")}
      </Button>
    </form>
  );
}
