import React, { useEffect, useId, useState } from "react";
import { motion } from "motion/react";
import { cn } from "./lib/utils";
import { accentOf, iconURL, modeOf, SWATCHES, themeVars } from "./themes";

/* Logos on a 32 unit grid. Each has two parts: a fixed one in ink, and one that acts, in the accent colour.
   In the default A the crossbar is a plain bar that sits behind the legs, so it can ride up and down and still look joined. */
export const MARKS: any = {
  a: {
    name: "Letter A",
    why: "A for Arena. The crossbar does the talking.",
    a: "M3 28 10.980 9C14.340 1 17.660 1 21.020 9L29 28H23.400L16 10.400 8.600 28z",
    b: "M9 17.400h14v5.200H9z",
    under: true,
    // The space between the legs, plus a hair under them. The crossbar only ever shows in here.
    inside: "M16 8.200 24.500 28.300H7.500z",
    from: ["0,0", "0,-12px"],
    pen: "M5.800 29 13.800 9.700Q16 4.200 18.200 9.700L26.200 29",
  },
  peak: {
    name: "Peak",
    why: "A sharp A with the light coming from inside.",
    a: "M16 3 29 28H22.400L16 15.300 9.600 28H3z",
    b: "M16 19.200 20.400 28H11.600z",
    from: ["0,-6px", "0,10px"],
  },
  stencil: {
    name: "Split",
    why: "An A cut in two, one half for each answer.",
    a: "M15 3.500V11.800L12.700 18.200H15V22.800H11L9.100 28H3L12.200 3.500z",
    b: "M17 3.500H19.800L29 28H22.900L21 22.800H17V18.200H19.300L17 11.800z",
    from: ["-8px,0", "8px,0"],
  },
  gate: {
    name: "Gate",
    why: "The way into an arena. The doorway stays open.",
    a: "M3.500 28V15.500a12.500 12.500 0 0 1 25 0V28H22V15.500a6 6 0 0 0-12 0V28z",
    b: "M13.200 28V17a2.800 2.800 0 0 1 5.600 0v11z",
    from: ["0,6px", "0,14px"],
  },
  overlap: {
    name: "Overlap",
    why: "Two answers. The part they share is the part you keep.",
    a: "M8 3h9a5 5 0 0 1 5 5v2h-7a5 5 0 0 0-5 5v7H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z",
    b: "M24.500 12.200A5 5 0 0 1 29 17v7a5 5 0 0 1-5 5h-7a5 5 0 0 1-4.800-4.500H17a7.500 7.500 0 0 0 7.500-7.500z",
    from: ["-6px,-6px", "6px,6px"],
  },
  ring: {
    name: "Ring",
    why: "The arena from above, with a gate on each side.",
    a: "M14.700 3.100a13 13 0 0 0-8.600 21.300l4.200-3.800a7.300 7.300 0 0 1 4.400-11.700z",
    b: "M17.300 28.900a13 13 0 0 0 8.600-21.300l-4.200 3.800a7.300 7.300 0 0 1-4.400 11.700z",
    from: ["-6px,6px", "6px,-6px"],
  },
};
export const markOf = (k?: string) => (k && MARKS[k] ? k : "a");
export const dirOf = (m: any) => m.from.map((f: string) => f.split(",").map((x: string) => Math.sign(parseFloat(x)) || 0));
/* The logo acts out what the app is doing: idle, thinking, ask, done or error. */
export function AMark({ kind, size = 20, play, state, tone = "var(--accent, currentColor)", mono, className }: any) {
  const k = markOf(kind),
    m = MARKS[k],
    st = state || "idle",
    side = dirOf(m),
    clip = useId(),
    v = (i: number) => ({ "--f": m.from[i], "--dx": side[i][0], "--dy": side[i][1] }) as any;
  const A = <path key="a" className="mk-l" style={v(0)} fill="currentColor" fillRule={m.rule} d={m.a} />,
    B = (
      <path
        key="b"
        className="mk-r"
        style={v(1)}
        fill={mono ? "currentColor" : tone}
        fillOpacity={mono ? 0.55 : undefined}
        fillRule={m.rule}
        d={m.b}
      />
    );
  const bar = m.inside ? (
    <g key="b" className="mk-in" clipPath={`url(#${clip})`}>
      <clipPath id={clip}>
        <path className="mk-clip" d={m.inside} />
      </clipPath>
      {B}
    </g>
  ) : (
    B
  );
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={cn("mk shrink-0", k === "a" ? "mk-letter" : "mk-pair overflow-visible", play && "mk-play", "mk-" + st, className)}
    >
      {m.under ? [bar, A] : [A, bar]}
      {st === "ask" && k !== "a" && <circle className="mk-dot" cx="16" cy="16" r="2.6" />}
    </svg>
  );
}
export const STATES = [
  ["idle", "Resting"],
  ["thinking", "Working"],
  ["ask", "Needs you"],
  ["done", "Finished"],
  ["error", "Went wrong"],
];
export function MarkBoard({ theme = "dark" }: any) {
  const [n, setN] = useState(0),
    [on, setOn] = useState("a"),
    [own, setOwn] = useState(""),
    m = MARKS[on],
    acc = accentOf(theme, own),
    ground = theme === "light" ? "#f4f1ea" : "#1a1a18",
    ink = theme === "light" ? "#1a1a18" : "#f4f1ea";
  return (
    <div
      data-theme={modeOf(theme)}
      style={{ ...themeVars(theme), "--accent": acc, background: "var(--s0)" } as any}
      className="arena @container min-h-screen px-5 py-12 text-ink sm:px-8"
    >
      <div className="mx-auto max-w-[1180px]">
        <div className="grid items-center gap-12 @min-[900px]:grid-cols-[1fr_340px]">
          <div className="grid h-[380px] place-items-center rounded-[10px] bg-s1">
            <button type="button" aria-label="Play the logo" title="Play it again" onClick={() => setN(n + 1)} className="cursor-pointer">
              <AMark key={on + n} kind={on} size={210} play />
            </button>
          </div>
          <div className="flex flex-col gap-7">
            <div>
              <h1 className="font-display text-[34px] font-[350] leading-10">{m.name}</h1>
              <p className="mt-1 text-pretty text-soft">{m.why}</p>
            </div>
            <div className="flex items-center gap-3">
              <AMark kind={on} size={30} />
              <span className="font-display text-[26px] font-semibold leading-8">
                Arena <span className="font-light text-soft">Desktop</span>
              </span>
            </div>
            <div className="flex items-end gap-4">
              {[64, 40, 24, 16].map((x) => (
                <img key={x} alt={`App icon at ${x} pixels`} width={x} height={x} src={iconURL(m, acc, ground, ink)} />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["", ...SWATCHES].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c ? `Accent ${c}` : "Accent from the theme"}
                  aria-pressed={own === c}
                  onClick={() => setOwn(c)}
                  className={cn(
                    "grid size-8 cursor-pointer place-items-center rounded-md border-2",
                    own === c ? "border-ink" : "border-transparent",
                  )}
                >
                  <span className="size-5 rounded-[5px]" style={{ background: accentOf(theme, c) }} />
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-1.5 @min-[640px]:grid-cols-5">
          {STATES.map(([st, name]) => (
            <div key={st} className="flex flex-col items-center gap-4 rounded-[10px] bg-s1 py-8">
              <AMark key={on + st + n} kind={on} size={56} state={st} />
              <span className="flex items-center gap-2 text-soft">
                <AMark kind={on} size={16} state={st} />
                {name}
              </span>
            </div>
          ))}
        </div>
        <h2 className="mb-3 mt-10 text-[15px] font-semibold">Or pick another one</h2>
        <div className="grid grid-cols-2 gap-2 @min-[640px]:grid-cols-3 @min-[1000px]:grid-cols-6">
          {Object.entries(MARKS).map(([k, x]: any) => (
            <button
              key={k}
              type="button"
              aria-pressed={on === k}
              onClick={() => {
                setOn(k);
                setN(n + 1);
              }}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-4 text-left font-semibold",
                on === k ? "border-ink" : "border-line hover:border-line-strong",
              )}
            >
              <AMark kind={k} size={30} />
              {x.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
