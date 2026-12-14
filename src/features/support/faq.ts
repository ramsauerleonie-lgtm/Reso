import type { Role } from "@/lib/roles";

/**
 * Hilfe-Themen je Rolle. Nur sachliche Bedienhinweise zur App – keine Inhalte der
 * Resonanzmethode, keine rechtlichen Zusagen. Texte in `help.faq.<id>`.
 */
type Section = { key: string; items: string[]; roles?: readonly Role[] };

const SECTIONS: Section[] = [
  { key: "access", items: ["studentLogin", "studentForgotPin", "joinClass"], roles: ["student"] },
  { key: "access", items: ["adultForgotPassword", "multipleRoles"], roles: ["teacher", "parent", "private", "admin"] },
  { key: "learning", items: ["programs", "progressRings", "offline"], roles: ["student", "private"] },
  {
    key: "teaching",
    items: ["classCode", "confirmJoin", "studentCodes", "parentCode", "licenses"],
    roles: ["teacher"],
  },
  { key: "family", items: ["linkChild", "parentView"], roles: ["parent"] },
  { key: "licenses", items: ["activationCode"], roles: ["private", "parent", "teacher"] },
  { key: "administration", items: ["adminContent", "adminSupport"], roles: ["admin"] },
  { key: "privacy", items: ["whoSeesCheckins", "sharing", "supportData"] },
];

export function faqFor(roles: readonly Role[]) {
  const merged = new Map<string, string[]>();
  for (const s of SECTIONS) {
    if (s.roles && !s.roles.some((r) => roles.includes(r))) continue;
    const list = merged.get(s.key) ?? [];
    for (const item of s.items) if (!list.includes(item)) list.push(item);
    merged.set(s.key, list);
  }
  return Array.from(merged, ([key, items]) => ({ key, items }));
}
