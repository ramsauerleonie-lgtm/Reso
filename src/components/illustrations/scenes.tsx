import { useId } from "react";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo";

type SceneProps = { className?: string };

const svgBase = "block h-full w-full";

/** Layered blue mountains (School of Joy – Deutsch, hero cards, audio player). */
export function MountainScene({
  className,
  withSun = false,
  sunPosition = "center",
}: SceneProps & { withSun?: boolean; sunPosition?: "center" | "right" }) {
  const id = useId();
  return (
    <div className={cn("relative overflow-hidden", className)} aria-hidden>
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={svgBase}>
        <defs>
          <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--scene-sky)" />
            <stop offset="1" stopColor="var(--scene-1)" />
          </linearGradient>
          <linearGradient id={`${id}r4`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--scene-4)" />
            <stop offset="1" stopColor="var(--scene-3)" stopOpacity=".7" />
          </linearGradient>
          <linearGradient id={`${id}mist`} x1="0" y1="0" x2="0" y2="1">
            <stop offset=".35" stopColor="#fff" stopOpacity="0" />
            <stop offset=".62" stopColor="#fff" stopOpacity=".18" />
            <stop offset=".8" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}r5`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--scene-5)" />
            <stop offset="1" stopColor="var(--scene-4)" />
          </linearGradient>
        </defs>
        <rect width="400" height="240" fill={`url(#${id}sky)`} />
        <path
          d="M0 118 C22 104 34 96 48 98 C66 100 78 112 96 106 C116 98 124 74 142 72 C160 70 170 96 190 98 C214 100 222 80 244 82 C268 84 276 104 298 98 C320 92 330 76 352 78 C372 80 386 92 400 90 V240 H0Z"
          fill="var(--scene-1)"
        />
        <path
          d="M0 150 C24 134 40 118 60 120 C82 122 92 140 114 134 C138 128 148 104 170 106 C194 108 204 138 228 136 C252 134 262 112 286 114 C310 116 318 138 342 132 C364 126 382 116 400 118 V240 H0Z"
          fill="var(--scene-2)"
          opacity=".9"
        />
        <path
          d="M0 178 C26 162 46 144 70 148 C94 152 104 170 128 164 C150 158 160 136 184 140 C210 144 218 172 244 170 C270 168 280 146 306 150 C332 154 340 176 364 170 C380 166 392 158 400 156 V240 H0Z"
          fill={`url(#${id}r4)`}
          opacity=".85"
        />
        <path
          d="M0 214 C30 196 52 178 80 182 C106 186 118 204 146 198 C170 192 182 176 206 184 C226 190 236 204 262 196 C290 188 300 172 328 178 C356 184 372 200 400 192 V240 H0Z"
          fill={`url(#${id}r5)`}
        />
        <path d="M150 240 C176 220 196 214 208 200 C220 214 240 222 266 240Z" fill="var(--scene-sky)" opacity=".5" />
        <rect width="400" height="240" fill={`url(#${id}mist)`} />
      </svg>
      {withSun ? (
        <LogoMark
          className={cn(
            "absolute w-auto drop-shadow-[0_6px_18px_rgb(252_188_40/0.45)]",
            sunPosition === "right"
              ? "top-[16%] right-[6%] h-[min(46%,4.5rem)]"
              : "top-[12%] left-1/2 h-[min(42%,9rem)] -translate-x-1/2",
          )}
        />
      ) : null}
    </div>
  );
}

/** Soft light-blue waves for the start page background (board 01 #1). */
export function WavesBackground({ className }: SceneProps) {
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="none" className={cn(svgBase, className)} aria-hidden>
      <path d="M0 80 C70 40 140 120 210 82 C280 44 330 70 400 52 V260 H0Z" fill="var(--rv-sky)" opacity=".35" />
      <path d="M0 130 C80 96 150 160 230 122 C300 90 350 116 400 100 V260 H0Z" fill="var(--rv-sky)" opacity=".45" />
      <path d="M0 180 C90 150 170 200 250 170 C320 146 360 166 400 156 V260 H0Z" fill="var(--rv-ice)" opacity=".9" />
    </svg>
  );
}

/** London skyline (School of Joy – English). */
export function LondonScene({ className }: SceneProps) {
  const id = useId();
  const spokes = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={cn(svgBase, className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dbe8f6" />
          <stop offset="1" stopColor="#f6efe4" />
        </linearGradient>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fa3c9" />
          <stop offset="1" stopColor="#3f6ea6" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${id}sky)`} />
      <g stroke="#5a7fab" strokeWidth="1.6" fill="none" opacity=".9">
        <circle cx="285" cy="112" r="62" />
        <circle cx="285" cy="112" r="6" fill="#5a7fab" />
        {spokes.map((a, i) => (
          <line key={i} x1="285" y1="112" x2={285 + 62 * Math.cos(a)} y2={112 + 62 * Math.sin(a)} strokeWidth=".8" />
        ))}
        <path d="M262 176 L285 112 L308 176" strokeWidth="2.2" />
      </g>
      <g fill="#6d8fb8">
        <path d="M70 186 V92 L78 72 L86 92 V186Z" />
        <rect x="66" y="92" width="24" height="16" fill="#587aa4" />
        <circle cx="78" cy="100" r="5" fill="#e9eef5" />
        <path d="M20 186 V140 H40 V128 H50 V140 H96 V118 H104 V140 H140 V132 H150 V186Z" />
        <path d="M150 186 V150 L158 140 L166 150 V186Z" />
        <path d="M330 186 V136 H346 V122 H352 V136 H372 V186Z" opacity=".85" />
      </g>
      <rect y="184" width="400" height="56" fill={`url(#${id}w)`} />
      <path
        d="M0 200 C60 196 120 204 200 199 C280 194 340 204 400 200"
        stroke="#dbe8f6"
        strokeWidth="1.4"
        fill="none"
        opacity=".6"
      />
      <path d="M118 184 C150 168 190 168 222 184" stroke="#4a6f9c" strokeWidth="5" fill="none" />
    </svg>
  );
}

/** Beach at sunset with palm (Mentaler Urlaub). */
export function BeachScene({ className }: SceneProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={cn(svgBase, className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fb3d6" />
          <stop offset=".45" stopColor="#f3c9a6" />
          <stop offset=".7" stopColor="#f6a86f" />
        </linearGradient>
        <linearGradient id={`${id}sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6e93b8" />
          <stop offset="1" stopColor="#3b6690" />
        </linearGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${id}sky)`} />
      <circle cx="210" cy="138" r="20" fill="#ffd9a0" opacity=".95" />
      <rect y="140" width="400" height="60" fill={`url(#${id}sea)`} />
      <path d="M150 150 H270 M170 160 H250 M190 170 H232" stroke="#ffd9a0" strokeWidth="2" opacity=".7" />
      <path d="M0 196 C80 184 170 188 250 198 C320 206 360 204 400 198 V240 H0Z" fill="#e8c9a0" />
      <path d="M0 214 C90 204 200 210 400 214 V240 H0Z" fill="#d9b285" />
      <g fill="#2e4a3e">
        <path d="M352 236 C348 196 338 150 322 112 L327 110 C344 148 356 194 360 236Z" />
        <path d="M324 112 C300 96 276 100 258 114 C282 104 302 106 324 114Z" />
        <path d="M324 112 C306 86 286 80 266 86 C290 88 306 98 322 114Z" />
        <path d="M324 112 C330 86 350 74 372 76 C352 84 338 96 326 114Z" />
        <path d="M324 112 C348 100 372 104 392 118 C368 110 348 110 326 116Z" />
        <path d="M324 112 C322 92 312 76 296 68 C312 82 318 96 322 114Z" />
      </g>
    </svg>
  );
}

/** Abstract teal/green waves (Mentale Fitness für Jugendliche). */
export function TealWavesScene({ className }: SceneProps) {
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={cn(svgBase, className)} aria-hidden>
      <rect width="400" height="240" fill="#e3f1ec" />
      <path d="M0 70 C80 30 160 110 240 70 C310 36 360 60 400 46 V240 H0Z" fill="#b9dcd2" />
      <path d="M0 110 C90 70 170 150 250 110 C320 76 360 100 400 90 V240 H0Z" fill="#86c2b4" />
      <path d="M0 150 C80 120 170 190 260 150 C330 120 370 140 400 132 V240 H0Z" fill="#4f9f92" />
      <path d="M0 192 C90 166 180 222 270 190 C330 170 370 182 400 176 V240 H0Z" fill="#2f7f75" />
    </svg>
  );
}

export type SceneKey = "mountains" | "london" | "beach" | "teal";

/** Programme cover by theme key (CMS stores `color_theme`). */
export function ProgramScene({
  scene,
  className,
  withSun,
  sunPosition,
}: {
  scene: SceneKey;
  className?: string;
  withSun?: boolean;
  sunPosition?: "center" | "right";
}) {
  switch (scene) {
    case "london":
      return <LondonScene className={className} />;
    case "beach":
      return <BeachScene className={className} />;
    case "teal":
      return <TealWavesScene className={className} />;
    default:
      return <MountainScene className={className} withSun={withSun} sunPosition={sunPosition} />;
  }
}
