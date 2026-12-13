"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Captions, Maximize, Minimize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { MountainScene } from "@/components/illustrations/scenes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatTime, PLAYBACK_RATES, resumePosition } from "../media-utils";
import { useMediaProgress } from "./use-media-progress";

type VideoPlayerProps = {
  contentId: string;
  src: string;
  captionsSrc?: string;
  captionsLang: string;
  title: string;
  durationSeconds: number | null;
  initialPosition: number;
  completed: boolean;
  /** false = Vorschau (z. B. Lehrkraft): kein Fortschritt */
  track: boolean;
};

const controlButton =
  "grid size-11 shrink-0 place-items-center rounded-full text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white [&_svg]:size-5";

/** Videoplayer (Tafel 05 #2) mit eigenen, tastaturbedienbaren Steuerelementen. */
export function VideoPlayer(props: VideoPlayerProps) {
  const t = useTranslations("programs.player");
  const te = useTranslations("authErrors");
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(props.initialPosition);
  const [duration, setDuration] = useState(props.durationSeconds ?? 0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [failed, setFailed] = useState(false);
  const progress = useMediaProgress(props.contentId, props.track, props.completed);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const el = () => video.current;
  const toggle = () => {
    const v = el();
    if (!v) return;
    if (v.paused) void v.play().catch(() => setFailed(true));
    else v.pause();
  };
  const seek = (seconds: number) => {
    const v = el();
    if (v) v.currentTime = Math.min(Math.max(seconds, 0), v.duration || seconds);
  };
  const toggleCaptions = () => {
    const track = el()?.textTracks[0];
    if (!track) return;
    const next = !captionsOn;
    track.mode = next ? "showing" : "hidden";
    setCaptionsOn(next);
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frame.current?.requestFullscreen?.();
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={frame}
        className={cn("relative overflow-hidden rounded-lg bg-[#0b1d33] shadow-card", fullscreen && "rounded-none")}
      >
        {failed ? (
          <div className="relative aspect-video">
            <MountainScene className="absolute inset-0 opacity-60" />
            <p
              role="status"
              className="absolute inset-x-4 bottom-4 rounded-md bg-surface/95 p-3 text-small text-foreground"
            >
              {t("unavailable")}
            </p>
          </div>
        ) : (
          <video
            ref={video}
            className="aspect-video w-full bg-black"
            preload="metadata"
            playsInline
            crossOrigin="anonymous"
            aria-label={props.title}
            onClick={toggle}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(v.duration);
              v.currentTime = resumePosition(props.initialPosition, v.duration);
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
          >
            <source src={props.src} />
            {props.captionsSrc ? (
              <track kind="captions" src={props.captionsSrc} srcLang={props.captionsLang} label={t("captions")} />
            ) : null}
          </video>
        )}

        {!failed ? (
          <div className="flex flex-col gap-1 bg-linear-to-t from-black/80 to-black/40 px-2 pt-2 pb-1.5 text-white">
            <input
              type="range"
              min={0}
              max={Math.max(duration, 1)}
              step={1}
              value={Math.min(time, duration || time)}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label={t("seek")}
              aria-valuetext={t("timeOf", { current: formatTime(time), total: formatTime(duration) })}
              className="media-range h-6 w-full cursor-pointer accent-[var(--rv-gold)]"
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={controlButton}
                onClick={toggle}
                aria-label={playing ? t("pause") : t("play")}
              >
                {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
              </button>
              <span className="tabular px-1 text-small">
                {formatTime(time)} / {formatTime(duration)}
              </span>
              <span className="flex-1" />
              <button
                type="button"
                className={controlButton}
                onClick={() => {
                  const v = el();
                  if (v) v.muted = !muted;
                  setMuted(!muted);
                }}
                aria-label={muted ? t("unmute") : t("mute")}
              >
                {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = el();
                  const next = Number(e.target.value);
                  setVolume(next);
                  setMuted(next === 0);
                  if (v) {
                    v.volume = next;
                    v.muted = next === 0;
                  }
                }}
                aria-label={t("volume")}
                className="hidden w-20 accent-white sm:block"
              />
              <label className="sr-only" htmlFor={`rate-${props.contentId}`}>
                {t("speed")}
              </label>
              <select
                id={`rate-${props.contentId}`}
                value={rate}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setRate(next);
                  const v = el();
                  if (v) v.playbackRate = next;
                }}
                className="h-11 rounded-md bg-transparent px-1 text-small text-white focus-visible:outline-2 focus-visible:outline-white [&>option]:text-black"
              >
                {PLAYBACK_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
              {props.captionsSrc ? (
                <button
                  type="button"
                  className={cn(controlButton, captionsOn && "bg-white/20")}
                  onClick={toggleCaptions}
                  aria-pressed={captionsOn}
                  aria-label={t("captions")}
                >
                  <Captions aria-hidden />
                </button>
              ) : null}
              <button
                type="button"
                className={controlButton}
                onClick={toggleFullscreen}
                aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}
              >
                {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <CompleteRow
        track={props.track}
        completed={progress.completed}
        pending={progress.pending}
        error={progress.error ? te(progress.error as never) : null}
        onComplete={() => void progress.complete()}
        label={t("completeVideo")}
        variant="secondary"
      />
    </div>
  );
}

/** „Als abgeschlossen markieren“ bzw. Hinweis „Abgeschlossen“ / „Vorschau“. */
export function CompleteRow({
  track,
  completed,
  pending,
  error,
  onComplete,
  label,
  variant = "accent",
}: {
  track: boolean;
  completed: boolean;
  pending: boolean;
  error: string | null;
  onComplete: () => void;
  label: string;
  variant?: "accent" | "secondary";
}) {
  const t = useTranslations("programs.player");
  if (!track) return <p className="text-small text-muted">{t("previewHint")}</p>;
  return (
    <div className="flex flex-col gap-2">
      {completed ? (
        <p role="status" className="inline-flex items-center gap-2 text-base font-medium text-success">
          <CheckCircle2 aria-hidden className="size-5" />
          {t("completed")}
        </p>
      ) : (
        <Button type="button" variant={variant} block onClick={onComplete} disabled={pending}>
          <CheckCircle2 aria-hidden className={variant === "secondary" ? "text-success" : undefined} />
          {label}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
