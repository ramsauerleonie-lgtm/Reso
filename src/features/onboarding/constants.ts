/** Ziele aus der Onboarding-Vorlage (Tafel 05): max. 4 von 6. */
export const GOAL_KEYS = ["inner_calm", "energy", "connection", "confidence", "self_trust", "learning"] as const;
export type GoalKey = (typeof GOAL_KEYS)[number];
export const MAX_GOALS = 4;

/** Teilen-Modi. Automatisches Teilen ist bewusst nicht vorgesehen (freigegebene Entscheidung). */
export const SHARING_MODES = ["ask_each_time", "always_private"] as const;
export type SharingMode = (typeof SHARING_MODES)[number];

/**
 * Version des Datenschutzhinweises, der im Onboarding bestätigt wird.
 * [PLATZHALTER] – der verbindliche Text muss rechtlich geprüft werden.
 */
export const PRIVACY_NOTICE_VERSION = "entwurf-1";
export const ONBOARDING_STEPS = ["privacy", "sharing", "goals", "ready"] as const;
