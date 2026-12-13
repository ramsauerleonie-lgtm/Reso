/** mm:ss bzw. h:mm:ss für Medienzeiten. */
export function formatTime(totalSeconds: number) {
  const s = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${String(m).padStart(2, "0")}:${sec}`;
}

/** Startposition beim Fortsetzen: nicht kurz vor dem Ende neu beginnen. */
export function resumePosition(saved: number, duration: number) {
  if (!Number.isFinite(duration) || duration <= 0) return Math.max(0, saved);
  return saved > 0 && saved < duration - 5 ? saved : 0;
}

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

export function mediaUrl(contentId: string, options: { captions?: boolean; download?: boolean } = {}) {
  const params = new URLSearchParams();
  if (options.captions) params.set("variant", "captions");
  if (options.download) params.set("download", "1");
  const query = params.toString();
  return `/api/media/${contentId}${query ? `?${query}` : ""}`;
}
