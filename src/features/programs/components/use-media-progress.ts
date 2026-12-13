"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recordProgressAction } from "../actions";

const SAVE_EVERY_MS = 15_000;

/**
 * Speichert die Wiedergabeposition gedrosselt (alle 15 s während der Wiedergabe, bei Pause,
 * beim Verlassen der Seite) und markiert den Inhalt als abgeschlossen.
 * `track = false` (z. B. Vorschau für Lehrkräfte) speichert nichts.
 */
export function useMediaProgress(contentId: string, track: boolean, initiallyCompleted: boolean) {
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const lastSaved = useRef(0);
  const position = useRef(0);

  const save = useCallback(
    async (seconds: number, force = false) => {
      position.current = seconds;
      if (!track) return;
      const now = Date.now();
      if (!force && now - lastSaved.current < SAVE_EVERY_MS) return;
      lastSaved.current = now;
      const result = await recordProgressAction({ contentId, positionSeconds: Math.floor(seconds), completed: false });
      if (!result.ok) setError(result.error);
    },
    [contentId, track],
  );

  const complete = useCallback(async () => {
    if (!track) return;
    setPending(true);
    const result = await recordProgressAction({
      contentId,
      positionSeconds: Math.floor(position.current),
      completed: true,
    });
    setPending(false);
    if (result.ok) {
      setCompleted(true);
      setError(null);
    } else setError(result.error);
  }, [contentId, track]);

  useEffect(() => {
    if (!track) return;
    const flush = () => {
      if (document.visibilityState === "hidden" && position.current > 0) void save(position.current, true);
    };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [save, track]);

  return { completed, error, pending, save, complete };
}
