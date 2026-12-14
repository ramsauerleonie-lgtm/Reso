/** Zielgruppen des Assistenten – Schüler:innen bewusst nicht wählbar (erneute Freigabe nötig). */
export const AI_CHAT_ROLES = ["teacher", "parent", "private_participant", "admin"] as const;
export type AiChatRole = (typeof AI_CHAT_ROLES)[number];

export const PURCHASE_STATUSES = ["received", "processed", "awaiting_account", "failed", "ignored"] as const;

export const NOTICE_ROLES = ["student", "teacher", "parent", "private_participant"] as const;
export type NoticeRole = (typeof NOTICE_ROLES)[number];
