"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { MountainScene } from "@/components/illustrations/scenes";
import { Switch } from "@/components/ui/switch";
import { formatTime, PLAYBACK_RATES, resumePosition } from "../media-utils";
import { useMediaProgress } from "./use-media-progress";
import { CompleteRow } from "./video-player";

type AudioPlayerProps = {
  contentId: string;
  src: string;
  title: string;
  programTitle: string;
  durationSeconds: number | null;
  initialPosition: number;
  completed: boolean;
  track: boolean;
};

const SKIP_SECONDS = 15;

/**
 * Audioplayer (Tafel 05 #3): runde Bergillustration mit Logo, goldene Fortschrittsleiste,
 * −15/+15 s, Geschwindigkeit, Lautstärke, „Bildschirm dimmen“. Die Wiedergabe läuft im
 * Hintergrund weiter, soweit Browser/Betriebssystem das erlauben (Media Session API).
 */
export function AudioPlayer(props: AudioPlayerProps) {
  const t = useTranslations("programs.player");
  const te = useTranslations("authErrors");
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(props.initialPosition);
  const [duration, setDuration] = useState(props.durationSeconds ?? 0);
  const [rate, setRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [dimmed, setDimmed] = useState(false);
  const [failed, setFailed] = useState(false);
  const progress = useMediaProgress(props.contentId, props.track, props.completed);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setFailed(true));
    else a.pause();
  };
  const skip = (delta: number) => {
    const a = audio.current;
    if (a) a.currentTime = Math.min(Math.max(a.currentTime + delta, 0), a.duration || a.currentTime + delta);
  };

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: props.title, artist: props.programTitle });
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => void audio.current?.play()],
      ["pause", () => audio.current?.pause()],
      ["seekbackward", () => skip(-SKIP_SECONDS)],
      ["seekforward", () => skip(SKIP_SECONDS)],
    ];
    for (const [action, handler] of handlers) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Aktion wird vom Browser nicht unterstützt.
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          // ignorieren
        }
      }
    };
  }, [props.title, props.programTitle]);

  useEffect(() => {
    if (!dimmed) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDimmed(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dimmed]);

  const percent = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative size-56 overflow-hidden rounded-full shadow-card sm:size-64">
        <MountainScene className="absolute inset-0" withSun sunPosition="center" />
        <LogoMark className="absolute top-1/2 left-1/2 size-16 -translate-x-1/2 -translate-y-1/2" />
      </div>

      <audio
        ref={audio}
        preload="metadata"
        src={props.src}
        onLoadedMetadata={(e) => {
          const a = e.currentTarget;
          setDuration(a.duration);
          a.currentTime = resumePosition(props.initialPosition, a.duration);
        }}
        onTimeUpdate={(e) => {
          setTime(e.currentTarget.currentTime);
          void progress.save(e.currentTarget.currentTime);
        }}
        onPlay={() => setPlaying(true)}
        onPause={(e) => {
          setPlaying(false);
          void progress.save(e.currentTarget.currentTime, true);
        }}
        onEnded={() => {
          setPlaying(false);
          if (!progress.completed) void progress.complete();
        }}
        onError={() => setFailed(true)}
      />

      {failed ? (
        <p
          role="status"
          className="rounded-md border border-border bg-surface-muted p-3 text-center text-small text-body"
        >
          {t("unavailable")}
        </p>
      ) : null}

      <div className="flex w-full flex-col gap-1.5">
        <div className="relative h-2 w-full rounded-full bg-track">
          <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${percent}%` }} />
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={1}
            value={Math.min(time, duration || time)}
            onChange={(e) => {
              const a = audio.current;
              if (a) a.currentTime = Number(e.target.value);
            }}
            aria-label={t("seek")}
            aria-valuetext={t("timeOf", { current: formatTime(time), total: formatTime(duration) })}
            disabled={failed}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
        <div className="tabular flex justify-between text-small text-body">
          <span>{formatTime(time)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="flex w-full items-center justify-between gap-2">
        <label className="sr-only" htmlFor={`arate-${props.contentId}`}>
          {t("speed")}
        </label>
        <select
          id={`arate-${props.contentId}`}
          value={rate}
          onChange={(e) => {
            const next = Number(e.target.value);
            setRate(next);
            if (audio.current) audio.current.playbackRate = next;
          }}
          className="h-11 w-16 rounded-md border border-border-input bg-surface px-2 text-small text-foreground"
        >
          {PLAYBACK_RATES.map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => skip(-SKIP_SECONDS)}
          disabled={failed}
          aria-label={t("back15")}
          className="grid size-12 place-items-center rounded-full text-foreground hover:bg-surface-muted disabled:opacity-50"
        >
          <RotateCcw aria-hidden className="size-6" />
        </button>
        <button
          type="button"
          onClick={toggle}
          disabled={failed}
          aria-label={playing ? t("pause") : t("play")}
          className="grid size-18 place-items-center rounded-full bg-accent text-accent-foreground shadow-card hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
        >
          {playing ? <Pause aria-hidden className="size-8" /> : <Play aria-hidden className="size-8 translate-x-0.5" />}
        </button>
        <button
          type="button"
          onClick={() => skip(SKIP_SECONDS)}
          disabled={failed}
          aria-label={t("forward15")}
          className="grid size-12 place-items-center rounded-full text-foreground hover:bg-surface-muted disabled:opacity-50"
        >
          <RotateCw aria-hidden className="size-6" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (audio.current) audio.current.muted = !muted;
            setMuted(!muted);
          }}
          aria-label={muted ? t("unmute") : t("mute")}
          className="grid size-11 place-items-center rounded-full text-foreground hover:bg-surface-muted"
        >
          {muted ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}
        </button>
      </div>

      <Switch label={t("dimScreen")} checked={dimmed} onCheckedChange={setDimmed} className="w-full" />

      <div className="w-full">
        <CompleteRow
          track={props.track}
          completed={progress.completed}
          pending={progress.pending}
          error={progress.error ? te(progress.error as never) : null}
          onComplete={() => void progress.complete()}
          label={t("markComplete")}
        />
      </div>

      {dimmed ? (
        <button
          type="button"
          onClick={() => setDimmed(false)}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/85 p-8 text-small text-white/80"
          aria-label={t("undim")}
        >
          {t("undimHint")}
        </button>
      ) : null}
    </div>
  );
}
