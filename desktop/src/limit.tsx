import React, { useEffect, useRef, useState } from "react";
import { LIVE } from "./api";
import { Button, Icon, Switch, useApp } from "./ui";

/* arena.ai sometimes pauses an account that has sent a lot. That is its limit to set, and nothing here gets round it:
   the app says how long is left, keeps the message, and offers models that don't go through arena.ai. */
export const clock = (s: number) =>
  s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export function useLeft(until: number) {
  const left = () => Math.max(0, Math.ceil((until - Date.now()) / 1000)),
    [n, setN] = useState(left);
  useEffect(() => {
    setN(left());
    if (left() <= 0) return;
    const t = setInterval(() => setN(left()), 1000);
    return () => clearInterval(t);
  }, [until]);
  return n;
}
export function Limited({ q, onSend }: any) {
  const { s, set, go } = useApp(),
    left = useLeft(s.limit),
    whole = useRef(Math.max(left, 1)),
    [auto, setAuto] = useState(true);
  useEffect(() => {
    if (left > 0) return;
    if (s.limit) set({ limit: 0 });
    if (auto) onSend();
  }, [left]);
  /* The two sides never mix, so this starts a new chat there with the same question. */
  const elsewhere = (source: string) => {
    go({ name: "home" });
    set({ source, mode: "direct", draft: q });
  };
  const share = left / whole.current;
  return (
    <div role="status" className="@container rounded-xl border border-ochre-line bg-ochre-subtle p-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <span className="relative grid size-[76px] shrink-0 place-items-center">
          <svg aria-hidden="true" viewBox="0 0 76 76" className="absolute inset-0 -rotate-90">
            <circle cx="38" cy="38" r="34" fill="none" stroke="var(--ochre-line)" strokeWidth="4" />
            <circle
              cx="38"
              cy="38"
              r="34"
              fill="none"
              stroke="var(--ochre)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${share * 213.6} 214`}
              className="transition-[stroke-dasharray] duration-1000 ease-linear"
            />
          </svg>
          <span className="font-display text-[20px] tabular-nums" aria-hidden="true">
            {left ? clock(left) : "Now"}
          </span>
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-[15px] font-semibold">{left ? "arena.ai has paused this account" : "You can send again"}</p>
          <p className="text-pretty text-soft">
            {left
              ? `A lot was sent in a short time. It opens again in about ${Math.max(1, Math.ceil(left / 60))} min, and trying sooner won't work. Your message is safe here.`
              : "The wait is over."}
          </p>
        </div>
      </div>
      <label className="mt-3 flex cursor-pointer items-center gap-3 border-t border-ochre-line pt-3">
        <span className="flex-1">Send it by itself when the wait is over</span>
        <Switch on={auto} label="Send it by itself when the wait is over" onChange={setAuto} />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!left && (
          <Button size="sm" kind="primary" onClick={onSend}>
            Send now
          </Button>
        )}
        <Button size="sm" icon="key" onClick={() => elsewhere("keys")}>
          Ask with your own key
        </Button>
        <Button size="sm" icon="cpu" onClick={() => elsewhere("local")}>
          Ask a model on this PC
        </Button>
        {left > 0 && !LIVE && (
          <Button size="sm" kind="quiet" className="ml-auto" onClick={() => set({ limit: Date.now() + 3000 })}>
            Skip ahead (preview only)
          </Button>
        )}
      </div>
    </div>
  );
}
/* A quiet line over the message box in every other arena.ai chat, so nobody keeps sending into a closed door. */
export function LimitLine() {
  const { s, E } = useApp(),
    left = useLeft(s.limit),
    net = (E && s.source !== "local" && s.net) || {},
    down = s.source === "arena" && (net.trouble || /major|critical/.test(net.state?.indicator));
  if (net.offline || (!left && down))
    return (
      <p role="status" className="mb-1.5 flex items-center gap-2 px-3 text-[12px] text-ochre">
        <Icon name="alert" size={13} />
        <span className="min-w-0 truncate">
          {net.offline ? "You're offline. Models on this PC still work." : "arena.ai has trouble right now, so sending may fail."}
        </span>
        {!net.offline && (
          <a href="https://status.arena.ai" target="_blank" rel="noreferrer" className="shrink-0 underline underline-offset-2">
            Its status page
          </a>
        )}
      </p>
    );
  if (!left) return null;
  return (
    <p className="mb-1.5 flex items-center gap-2 px-3 text-[12px] text-ochre">
      <Icon name="clock" size={13} />
      <span className="min-w-0 truncate">
        arena.ai is paused for <span className="tabular-nums">{clock(left)}</span>. What you send now waits its turn.
      </span>
    </p>
  );
}
