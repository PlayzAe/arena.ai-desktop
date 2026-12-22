import React, { useEffect, useRef, useState } from "react";
import { LIVE } from "./api";
import { RealPanel } from "./panel";
import { RealTerminal } from "./terminal";
import { AnimatePresence, motion } from "motion/react";
import { Bar, Brand, Button, cn, EASE, Icon, IconButton, Item, Kbd, Mark, Menu, MenuLabel, Rule, Segmented, Switch, useApp } from "./ui";
import { CONNECTORS, DIFF, SOURCES, TREES } from "./data";
import { FileTree } from "./files";
import { LaneTag } from "./composer";
import { StateDot } from "./sidebar";
import { Grip } from "./dock";
import { SlidingNumber } from "./vendor/motion-primitives/sliding-number";
import AITodo from "./vendor/kokonut/ai-todo";

/* ---------- What this PC is doing ---------- */
/* The real numbers, read every 2.5 seconds while something on screen shows them. */
const useRealMachine = () => {
  const [m, setM] = useState<any>({
    now: null,
    cpu: Array(40).fill(0),
    gpu: Array(40).fill(0),
    ram: Array(40).fill(0),
    vram: Array(40).fill(0),
  });
  useEffect(() => {
    const go = async () => {
      const now = document.hidden ? null : await (window as any).desktop?.machine?.();
      if (!now) return;
      const v: any = {
        cpu: now.cpu,
        ram: (100 * now.got) / now.all,
        gpu: now.card?.use || 0,
        vram: now.card ? (100 * now.card.got) / now.card.all : 0,
      };
      setM((o: any) => ({ now, ...Object.fromEntries(Object.entries(v).map(([k, x]: any) => [k, [...o[k].slice(1), x]])) }));
    };
    go();
    const t = setInterval(go, 2500);
    return () => clearInterval(t);
  }, []);
  return m;
};
export const useMachine: () => any = () => (LIVE ? useRealMachine() : useSampleMachine());
function useSampleMachine() {
  const [m, setM] = useState<any>(() => {
    const mk = (b: number, n: number) => Array.from({ length: 40 }, (_, i) => b + Math.sin(i / 3) * n + ((i * 37) % 9));
    return { cpu: mk(16, 6), gpu: mk(34, 12), ram: mk(58, 1), vram: mk(38, 1) };
  });
  const { s } = useApp(),
    busy = s.chats.some((c: any) => c.state === "running"),
    local = s.source === "local";
  useEffect(() => {
    const go: any = { cpu: busy ? 46 : 17, gpu: busy && local ? 88 : local ? 36 : 6, ram: 61, vram: local ? 41 : 9 };
    const t = setInterval(
      () =>
        setM((o: any) =>
          Object.fromEntries(
            Object.entries(o).map(([k, l]: any) => {
              const p = l[l.length - 1],
                j = k === "ram" || k === "vram" ? 1.2 : 9;
              return [k, [...l.slice(1), Math.max(1, Math.min(99, p + (go[k] - p) * 0.35 + (Math.random() - 0.5) * j))]];
            }),
          ),
        ),
      1200,
    );
    return () => clearInterval(t);
  }, [busy, local]);
  return m;
}
const last = (l: number[]) => Math.round(l[l.length - 1]);
const Spark = ({ data, tone }: any) => {
  const pts = data.map((v: number, i: number) => `${(i / (data.length - 1)) * 120},${30 - v * 0.28}`).join(" ");
  return (
    <svg viewBox="0 0 120 32" preserveAspectRatio="none" className="h-8 w-full" aria-hidden="true">
      <polygon points={`0,32 ${pts} 120,32`} fill={tone} opacity=".14" />
      <polyline points={pts} fill="none" stroke={tone} strokeWidth="1.500" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};
function MachineMeter() {
  const m = useMachine(),
    { s, go } = useApp();
  const n = m.now,
    rows: any[] = n
      ? [
          ["cpu", "Processor", "var(--sky)", `${n.threads} threads`],
          ...(n.card ? [["gpu", "Graphics", "var(--lane-b)", n.card.name.replace(/NVIDIA |GeForce /g, "")]] : []),
          ["ram", "Memory", "var(--ochre)", `${n.got.toFixed(1)} of ${Math.round(n.all)} GB`],
          ...(n.card ? [["vram", "Video memory", "var(--laurel)", `${n.card.got.toFixed(1)} of ${n.card.all.toFixed(0)} GB`]] : []),
        ]
      : [
          ["cpu", "Processor", "var(--sky)", "6 cores"],
          ["gpu", "Graphics", "var(--lane-b)", "4 GB card"],
          ["ram", "Memory", "var(--ochre)", `${(last(m.ram) * 0.16).toFixed(1)} of 16 GB`],
          ["vram", "Video memory", "var(--laurel)", `${(last(m.vram) * 0.04).toFixed(1)} of 4 GB`],
        ];
  return (
    <Menu
      label="This PC"
      role="dialog"
      align="end"
      width={330}
      trigger={({ open, props }: any) => (
        <button
          type="button"
          {...props}
          aria-label={`This PC: processor ${last(m.cpu)}%, graphics ${last(m.gpu)}%`}
          title="What this PC is doing"
          className={cn(
            "flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 text-[12px] tabular-nums text-mute hover:bg-s3 hover:text-ink",
            open && "bg-s3 text-ink",
            "@max-[760px]/app:hidden",
          )}
        >
          {rows.slice(0, 3).map(([k, , tone]: any, i) => (
            <span key={k} className={cn("flex items-center gap-1.5", i > 0 && "@max-[1000px]/app:hidden")}>
              <span className="flex h-3.5 w-1 items-end overflow-hidden rounded-full bg-s4">
                <span
                  className="w-full rounded-full transition-[height] duration-700"
                  style={{ height: `${last(m[k])}%`, background: tone }}
                />
              </span>
              <span className="@max-[1240px]/app:hidden">{k.toUpperCase()}</span>
              <span className="w-7">{last(m[k])}%</span>
            </span>
          ))}
        </button>
      )}
    >
      {(close: any) => (
        <div className="p-3">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="font-semibold">This PC, right now</span>
            <span className="text-[12px] text-mute">{n ? "" : s.source === "local" ? "Llama 3.2 1B loaded" : "No local model loaded"}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {rows.map(([k, n, tone, sub]: any) => (
              <div key={k} className="overflow-hidden rounded-md bg-s1">
                <div className="flex items-baseline justify-between px-2.5 pt-2">
                  <span className="text-[12px] text-soft">{n}</span>
                  <span className="flex font-display text-[18px] leading-6">
                    <SlidingNumber value={last(m[k])} />%
                  </span>
                </div>
                <div className="truncate px-2.5 text-[11px] text-mute">{sub}</div>
                <Spark data={m[k]} tone={tone} />
              </div>
            ))}
          </div>
          <Button
            size="sm"
            className="mt-3 w-full"
            onClick={() => {
              close();
              go({ name: "settings", page: "usage" });
            }}
          >
            Open usage
          </Button>
        </div>
      )}
    </Menu>
  );
}

/* ---------- What this chat has used ---------- */
const Ring = ({ value }: any) => (
  <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
    <circle cx="8" cy="8" r="6" fill="none" stroke="var(--s4)" strokeWidth="2.200" />
    <circle
      cx="8"
      cy="8"
      r="6"
      fill="none"
      stroke="var(--accent)"
      strokeWidth="2.200"
      strokeLinecap="round"
      strokeDasharray={`${value * 37.7} 40`}
      transform="rotate(-90 8 8)"
    />
  </svg>
);
export const CONTEXT = [
  ["Messages", 27400, "bg-lane-a"],
  ["Connector tools", 22600, "bg-lane-b"],
  ["Built-in tools", 19800, "bg-sky"],
  ["Memory and persona", 14900, "bg-ochre"],
] as any[];
export function ContextBlock({ compact }: any) {
  const { s, set, toast } = useApp();
  const parts = s.compacted ? CONTEXT.map(([a, b, c]) => [a, a === "Messages" ? 3100 : b, c]) : CONTEXT,
    total = parts.reduce((n: number, p: any) => n + p[1], 0),
    pct = Math.round((total / 1e6) * 1000) / 10;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <span className="flex items-baseline font-display text-[28px] font-[350] leading-8">
          <SlidingNumber value={pct} />%
        </span>
        <span className="pb-1 text-[12px] tabular-nums text-mute">{Math.round(total / 1000)}k of 1M tokens</span>
      </div>
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-s4">
        {parts.map(([n, v, c]: any) => (
          <span key={n} className={cn("h-full transition-[flex-grow] duration-500", c)} style={{ flexGrow: v }} />
        ))}
        <span style={{ flexGrow: total * 1.6 }} />
      </div>
      <ul className="flex flex-col gap-1.5">
        {parts.map(([n, v, c]: any) => (
          <li key={n} className="flex items-center gap-2 text-[12px]">
            <span className={cn("size-2 rounded-[2px]", c)} />
            <span className="flex-1 text-soft">{n}</span>
            <span className="tabular-nums text-mute">{(v / 1000).toFixed(1)}k</span>
          </li>
        ))}
      </ul>
      {!compact && (
        <Button
          size="sm"
          className="self-start"
          disabled={s.compacted}
          onClick={() => {
            set({ compacted: true });
            toast("Older messages summarised.");
          }}
        >
          {s.compacted ? "Compacted" : "Compact now"}
        </Button>
      )}
    </div>
  );
}
function TokenMeter() {
  const { s, go } = useApp();
  return (
    <Menu
      label="Tokens"
      role="dialog"
      align="end"
      width={300}
      trigger={({ open, props }: any) => (
        <button
          type="button"
          aria-label="Tokens in this chat"
          title="Tokens in this chat"
          {...props}
          className={cn(
            "flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] tabular-nums text-mute hover:bg-s3 hover:text-ink",
            open && "bg-s3 text-ink",
          )}
        >
          <Ring value={s.compacted ? 0.12 : 0.19} />
          <span className="@max-[700px]/app:hidden">
            {s.compacted ? "60k" : "85k"}
            <span className="@max-[1240px]/app:hidden"> tokens</span>
          </span>
        </button>
      )}
    >
      {(close: any) => (
        <div className="flex flex-col gap-4 p-3">
          <div>
            <div className="mb-1 font-semibold">In this chat</div>
            <ContextBlock />
          </div>
          {s.source !== "local" && (
            <div className="border-t border-line-subtle pt-3">
              {s.source === "arena" ? (
                <>
                  <div className="mb-2 flex justify-between">
                    <span className="font-semibold">arena.ai credits</span>
                    <span className="tabular-nums text-soft">19% used</span>
                  </div>
                  <Bar value={0.19} tone="bg-ink" />
                  <p className="mt-2 text-[12px] text-mute">Refills 24 hours after your first message. A battle counts twice.</p>
                </>
              ) : (
                <>
                  <div className="mb-2 flex justify-between">
                    <span className="font-semibold">Spent this month</span>
                    <span className="tabular-nums text-soft">$4.12 of ${s.budget}</span>
                  </div>
                  <Bar value={4.12 / s.budget} tone="bg-ink" />
                </>
              )}
            </div>
          )}
          <Button
            size="sm"
            onClick={() => {
              close();
              go({ name: "settings", page: "usage" });
            }}
          >
            Open usage
          </Button>
        </div>
      )}
    </Menu>
  );
}

function Extensions() {
  const { s, set, go } = useApp();
  const mine = CONNECTORS.filter((c) => s.servers[c.id] !== undefined);
  return (
    <Menu
      label="Plugins"
      align="end"
      width={280}
      trigger={({ open, props }: any) => <IconButton icon="plug" label="Plugins" active={open} {...props} />}
    >
      {(close: any) => (
        <>
          <MenuLabel>Connectors</MenuLabel>
          {mine.map((c) => (
            <div key={c.id} className="flex h-9 items-center gap-2.5 px-2">
              <Brand name={"c:" + c.name} size={22} />
              <span className={cn("flex-1 truncate", !s.servers[c.id] && "text-mute")}>{c.name}</span>
              <Switch
                on={s.servers[c.id]}
                label={c.name}
                onChange={(v: any) => set((x: any) => ({ servers: { ...x.servers, [c.id]: v } }))}
              />
            </div>
          ))}
          <Rule />
          <MenuLabel>Skills</MenuLabel>
          {Object.keys(s.skills).map((k) => (
            <div key={k} className="flex h-9 items-center gap-2.5 px-2">
              <span className="flex-1 truncate font-mono text-[12px]">/{k}</span>
              <Switch on={s.skills[k]} label={k} onChange={(v: any) => set((x: any) => ({ skills: { ...x.skills, [k]: v } }))} />
            </div>
          ))}
          <Rule />
          <Item
            icon="plus"
            title="Browse plugins"
            onClick={() => {
              close();
              go({ name: "plugins" });
            }}
          />
        </>
      )}
    </Menu>
  );
}

/* In the built app the bar drags the window, so everything you can press opts out of that (see app.css). */
const win = (what: string) => (window as any).desktop?.[what]?.();
export function TitleBar() {
  const { s, set, go, step, chat, toast, fit, E } = useApp(),
    tabs = s.prefs.layout === "tabs" && !fit.small,
    pane = s.route.name === "chat" || s.route.name === "home",
    built = !!(window as any).desktop,
    mac = (window as any).desktop?.platform === "darwin";
  const name = ({ plugins: "Plugins", automations: "Automations", models: "Models", settings: "Settings" } as any)[s.route.name],
    count = (k: string[]) => s.chats.filter((c: any) => k.includes(c.state)).length,
    busy = count(["running"]),
    waiting = count(["ask", "vote"]);
  const copy = (x: any) => ({
    ...x,
    id: "f" + Date.now(),
    title: x.title + " (fork)",
    state: null,
    cut: null,
    filesBack: 0,
    pr: undefined,
  });
  return (
    <header className={cn("titlebar relative z-40 flex h-11 shrink-0 items-center gap-0.5 text-ink", mac ? "pl-[78px]" : "pl-2")}>
      <button
        type="button"
        aria-label="Home"
        title={busy ? "A model is working" : waiting ? `${waiting} waiting for you` : "Home"}
        onClick={() => go({ name: "home" })}
        className="mr-1 grid size-9 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-s3"
      >
        <Mark size={22} state={busy ? "thinking" : "idle"} play />
      </button>
      <IconButton icon={fit.small ? "menu" : "layout"} label="Show or hide chats (Ctrl+B)" onClick={() => set({ sidebar: !s.sidebar })} />
      <IconButton
        icon="back"
        label="Back"
        disabled={s.hi <= 0}
        className="disabled:opacity-35 @max-[760px]/app:hidden"
        onClick={() => step(-1)}
      />
      <IconButton
        icon="chevron-right"
        label="Forward"
        disabled={s.hi >= s.hist.length - 1}
        className="disabled:opacity-35 @max-[760px]/app:hidden"
        onClick={() => step(1)}
      />
      <div className="ml-1 flex min-w-0 flex-1 items-center gap-1 self-stretch">
        {tabs ? (
          <div role="tablist" aria-label="Open chats" className="flex min-w-0 flex-1 items-end self-end overflow-hidden">
            {s.chats
              .filter((c: any) => c.source === s.source)
              .slice(0, fit.W < 1000 ? 3 : 5)
              .map((c: any) => {
                const on = chat?.id === c.id;
                return (
                  <button
                    key={c.id}
                    role="tab"
                    aria-selected={on}
                    type="button"
                    onClick={() => go({ name: "chat", id: c.id })}
                    className={cn(
                      "flex h-9 min-w-0 max-w-[190px] flex-1 cursor-pointer items-center gap-2 rounded-t-lg px-3 text-[12px]",
                      on ? "bg-s1 text-ink" : "text-mute hover:text-ink",
                    )}
                  >
                    <StateDot c={c} size={15} />
                    <span className="fade-end flex-1 text-left">{c.title}</span>
                  </button>
                );
              })}
            <IconButton icon="plus" label="New chat" className="mb-0.5 ml-0.5" onClick={() => go({ name: "home" })} />
          </div>
        ) : chat ? (
          <Menu
            label="Chat actions"
            width={210}
            className="min-w-0"
            trigger={({ props }: any) => (
              <button
                type="button"
                {...props}
                className="flex h-8 min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-md px-2 text-[13px] font-semibold hover:bg-s3"
              >
                <span className="truncate">{chat.title}</span>
                <Icon name="chevron-down" size={14} className="text-mute" />
              </button>
            )}
          >
            {(close: any) => (
              <>
                <Item
                  icon="git-branch"
                  title="Fork this chat"
                  onClick={() => {
                    set((x: any) => ({ chats: [copy(chat), ...x.chats] }));
                    toast("Chat forked.");
                    close();
                  }}
                />
                <Item
                  icon="download"
                  title="Export as Markdown"
                  onClick={() => {
                    toast("Chat exported.");
                    close();
                  }}
                />
                <Item
                  icon="ask"
                  title="Ask on the side"
                  onClick={() => {
                    set({ panel: "ask" });
                    close();
                  }}
                />
              </>
            )}
          </Menu>
        ) : (
          <span className="truncate px-2 text-[13px] font-semibold">{name}</span>
        )}
        {!tabs && chat?.folder && (
          <span className="truncate text-[12px] text-mute @max-[900px]/app:hidden">{chat.agentOn === "cloud" ? s.repo : chat.folder}</span>
        )}
      </div>
      {!E && <TokenMeter />}
      {s.prefs.meter && <MachineMeter />}
      <span className="mx-1 h-4 w-px shrink-0 bg-line @max-[560px]/app:hidden" />
      <span className="@max-[560px]/app:hidden">
        <Extensions />
      </span>
      {pane && (
        <>
          <IconButton
            icon="terminal"
            label="Terminal (Ctrl+`)"
            active={s.terminal}
            className="@max-[460px]/app:hidden"
            onClick={() => set({ terminal: !s.terminal })}
          />
          <IconButton icon="panel-right" label="Side panel" active={!!s.panel} onClick={() => set({ panel: s.panel ? null : "context" })} />
        </>
      )}
      {!mac && (
        <div className={cn("ml-1.5 flex self-stretch", !built && "@max-[700px]/app:hidden")}>
          {[
            ["minus", "Minimise", "minimise"],
            ["square", "Maximise", "maximise"],
            ["x", "Close", "close"],
          ].map(([i, l, w]) => (
            <button
              key={l}
              type="button"
              aria-label={l}
              title={l}
              onClick={() => (built ? win(w) : toast("Window buttons work in the built app."))}
              className={cn(
                "grid w-11 cursor-pointer place-items-center text-mute transition-colors hover:text-ink",
                l === "Close" ? "hover:bg-ember hover:text-on-ember" : "hover:bg-s3",
              )}
            >
              <Icon name={i} size={i === "square" ? 13 : 15} />
            </button>
          ))}
        </div>
      )}
    </header>
  );
}

/* ---------- One place for anything that waits on you ---------- */
export function Dock({ children, id }: any) {
  return (
    <AnimatePresence initial={false}>
      {children && (
        <motion.div
          key={id}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.26, ease: EASE }}
          className="mx-auto mb-2 w-full max-w-[760px]"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
export function VoteDock({ onVote }: any) {
  const [lean, setLean] = useState(0),
    [picked, setPicked] = useState<string | null>(null),
    [w, setW] = useState(110);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = () => setW((box.current?.clientWidth || 260) / 2 - 22);
    f();
    const o = new ResizeObserver(f);
    box.current && o.observe(box.current);
    return () => o.disconnect();
  }, []);
  const pick = (v: string) => {
    if (picked) return;
    setPicked(v);
    setTimeout(() => onVote(v), 520);
  };
  useEffect(() => {
    const k = (e: any) => {
      if (/TEXTAREA|INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return;
      const v = ({ 1: "a", 2: "b", 3: "tie", 4: "bad" } as any)[e.key];
      if (v) pick(v);
    };
    const r = box.current?.closest(".arena");
    r?.addEventListener("keydown", k);
    return () => r?.removeEventListener("keydown", k);
  }, [picked]);
  const x = picked === "a" ? -w : picked === "b" ? w : picked ? 0 : lean * w * 0.35;
  const side = (v: "a" | "b") => {
    const A = v === "a";
    return (
      <button
        type="button"
        onClick={() => pick(v)}
        onMouseEnter={() => setLean(A ? -1 : 1)}
        onMouseLeave={() => setLean(0)}
        onFocus={() => setLean(A ? -1 : 1)}
        onBlur={() => setLean(0)}
        className={cn(
          "flex h-10 cursor-pointer items-center gap-2 rounded-md px-3 font-semibold transition-colors",
          A ? "text-lane-a hover:bg-lane-a-subtle" : "flex-row-reverse text-lane-b hover:bg-lane-b-subtle",
        )}
      >
        <LaneTag lane={A ? "A" : "B"} />
        <span className="whitespace-nowrap">{A ? "A is better" : "B is better"}</span>
      </button>
    );
  };
  return (
    <div className="rounded-xl border border-line bg-s2 p-2" role="group" aria-label="Which answer is better?">
      <div className="@container flex items-center gap-1">
        {side("a")}
        <div ref={box} className="relative mx-1 h-10 min-w-16 flex-1">
          <div className="absolute inset-x-2 top-1/2 h-px bg-line" />
          <div className="absolute left-1/2 top-1/2 h-2.5 w-px -translate-y-1/2 bg-line-strong" />
          <motion.button
            type="button"
            aria-label="Slide toward the better answer, or press 1 to 4"
            drag={picked ? false : "x"}
            dragConstraints={{ left: -w, right: w }}
            dragElastic={0.04}
            dragMomentum={false}
            onDragEnd={(_: any, i: any) => (Math.abs(i.offset.x) > w * 0.45 ? pick(i.offset.x < 0 ? "a" : "b") : 0)}
            animate={{ x }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            whileDrag={{ scale: 1.12 }}
            className={cn(
              "absolute left-1/2 top-1/2 -ml-[17px] -mt-[17px] grid size-[34px] cursor-grab place-items-center rounded-lg border active:cursor-grabbing",
              picked ? "border-laurel-line bg-laurel-subtle" : "border-line bg-s3",
            )}
          >
            <Mark size={18} state={picked ? "done" : "idle"} />
          </motion.button>
        </div>
        {side("b")}
      </div>
      <div className="flex items-center justify-center gap-1 text-[12px]">
        <Button kind="quiet" size="sm" onClick={() => pick("tie")}>
          Both good
        </Button>
        <Button kind="quiet" size="sm" onClick={() => pick("bad")}>
          Both bad
        </Button>
        <span className="px-2 text-mute @max-[560px]/app:hidden">
          or press <Kbd>1</Kbd> to <Kbd>4</Kbd>
        </span>
      </div>
    </div>
  );
}
export function AskDock({ onRespond }: any) {
  const [always, setAlways] = useState(false);
  return (
    <div className="rounded-xl border border-ochre-line bg-s2 p-4">
      <div className="flex items-start gap-3.5">
        <Mark size={26} state="ask" className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-[22px]">Can I run the sign-in tests?</p>
          <p className="text-soft">To check the saved session is read back correctly.</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-s0 px-3 py-2.5 font-mono text-[12px]">
            <span className="text-mute">&gt; </span>pytest tests/test_login_flow.py -q
          </pre>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 @min-[560px]/app:pl-10">
        <label className="flex cursor-pointer items-center gap-2 text-[12px] text-mute hover:text-ink">
          <Switch on={always} onChange={setAlways} label="Always allow pytest here" />
          Always allow pytest here
        </label>
        <span className="flex-1" />
        <Button kind="quiet" onClick={() => onRespond(false)}>
          Not now
        </Button>
        <Button kind="primary" onClick={() => onRespond(true)}>
          Run it
        </Button>
      </div>
    </div>
  );
}
export function KeepDock({ vote, onKeep }: any) {
  const { chat } = useApp();
  const W = vote === "b" ? "B" : "A",
    o = W === "A" ? "B" : "A";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-s2 p-3.5">
      <LaneTag lane={W} className="size-7 text-[15px]" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">Keep {W}'s version?</p>
        <p className="text-[12px] text-soft">
          Its files move into {chat?.folder || "your project"}. {o}'s go to the Recycle Bin, so you can still get them back.
        </p>
      </div>
      <Button size="sm" kind="quiet" onClick={() => onKeep("both")}>
        Keep both folders
      </Button>
      <Button size="sm" kind="primary" onClick={() => onKeep(W)}>
        Keep {W}
      </Button>
    </div>
  );
}

/* arena.ai asks this when its agent stops. The answer goes into its public rankings, so it's a choice, never automatic. */
export function TaskDock({ onRate }: any) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-s2 py-2 pl-3.5 pr-2">
      <Mark size={22} state="done" className="text-laurel" />
      <p className="min-w-0 flex-1 basis-40 font-semibold">Did it do the job?</p>
      <div className="flex items-center gap-1">
        <Button size="sm" onClick={() => onRate("yes")}>
          Yes
        </Button>
        <Button size="sm" onClick={() => onRate("no")}>
          No
        </Button>
        <Button size="sm" kind="quiet" onClick={() => onRate("later")}>
          Keep working
        </Button>
      </div>
    </div>
  );
}

/* ---------- Changes ---------- */
/* On this PC every edit can be kept or put back. In arena.ai's cloud the edits live on a branch, so the choice is the pull request. */
export function Changes({ files, cloud }: any) {
  const { s, set, toast, chat } = useApp(),
    key = chat?.id || "",
    d = s.review[key] || {},
    setD = (v: any) => set((o: any) => ({ review: { ...o.review, [key]: v } })),
    [shut, setShut] = useState<any>({});
  const open = files.filter((f: any) => !d[f.path]),
    n = (f: any, t: string) => f.hunks.reduce((k: number, h: any) => k + h.lines.filter((l: any) => l.type === t).length, 0),
    sum = (t: string) => files.reduce((k: number, f: any) => k + n(f, t), 0);
  const all = (v: string) => {
    const old = d;
    setD(Object.fromEntries(files.map((f: any) => [f.path, v])));
    toast(v === "keep" ? "All changes kept." : "All files put back.", "Undo", () => setD(old));
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{files.length} files changed</span>
        <span className="font-mono text-[12px]">
          <span className="text-laurel">+{sum("add")}</span> <span className="text-ember">−{sum("remove")}</span>
        </span>
        <span className="flex-1" />
        {
          <IconButton
            icon="columns"
            label="Make this panel wider"
            className="size-7"
            onClick={() => set((o: any) => ({ dock: { ...o.dock, panel: { ...o.dock.panel, w: o.dock.panel.w > 600 ? 380 : 760 } } }))}
          />
        }
        {cloud ? (
          <Button size="sm" kind="quiet" icon="download" onClick={() => toast("The patch file downloads in the built app.")}>
            Patch file
          </Button>
        ) : open.length > 0 ? (
          <>
            <Button size="sm" kind="quiet" icon="undo" onClick={() => all("back")}>
              Put all back
            </Button>
            <Button size="sm" kind="primary" onClick={() => all("keep")}>
              Keep all
            </Button>
          </>
        ) : (
          <span className="text-[12px] text-mute">All reviewed</span>
        )}
      </div>
      {cloud && (
        <p className="text-[12px] text-mute">
          These edits are on a branch in arena.ai's copy. Ask for changes in the chat, or leave the pull request unmerged to drop them.
        </p>
      )}
      {files.map((f: any) => {
        const st = d[f.path],
          o = !shut[f.path] && !st;
        return (
          <section
            key={f.path}
            aria-label={f.path}
            className={cn("overflow-hidden rounded-lg border border-line-subtle bg-s2 transition-opacity", st === "back" && "opacity-60")}
          >
            <header className="flex h-10 items-center gap-2 pl-1.5 pr-1.5">
              <button
                type="button"
                aria-expanded={o}
                onClick={() => setShut({ ...shut, [f.path]: !shut[f.path] })}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md py-1 text-left"
              >
                <Icon name="chevron-right" size={14} className={cn("text-mute transition-transform", o && "rotate-90")} />
                <span className="truncate font-mono text-[12px]" dir="rtl">
                  <bdi>{f.path}</bdi>
                </span>
              </button>
              <span className="shrink-0 font-mono text-[12px]">
                <span className="text-laurel">+{n(f, "add")}</span> <span className="text-ember">−{n(f, "remove")}</span>
              </span>
              {cloud ? null : st ? (
                <button
                  type="button"
                  onClick={() => setD({ ...d, [f.path]: null })}
                  className="cursor-pointer rounded-md px-2 py-1 text-[12px] font-medium text-mute hover:bg-s3 hover:text-ink"
                >
                  {st === "keep" ? "Kept" : "Put back"}, undo
                </button>
              ) : (
                <>
                  <IconButton
                    icon="undo"
                    danger
                    size={14}
                    label={`Put ${f.path} back`}
                    className="size-7"
                    onClick={() => setD({ ...d, [f.path]: "back" })}
                  />
                  <IconButton
                    icon="check"
                    size={14}
                    label={`Keep ${f.path}`}
                    className="size-7 hover:text-laurel"
                    onClick={() => setD({ ...d, [f.path]: "keep" })}
                  />
                </>
              )}
            </header>
            <AnimatePresence initial={false}>
              {o && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: "auto" }}
                  exit={{ height: 0 }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className="border-t border-line-subtle bg-s0 py-1.5 font-mono text-[12px] leading-[19px]">
                    {f.hunks.map((h: any, i: number) => {
                      let ln = h.start - 1;
                      return h.lines.map((l: any, j: number) => {
                        if (l.type !== "remove") ln++;
                        return (
                          <div
                            key={i + "-" + j}
                            className={cn(
                              "grid grid-cols-[40px_16px_minmax(0,1fr)] pr-3",
                              l.type === "add" ? "bg-laurel-subtle" : l.type === "remove" ? "bg-ember-subtle" : "",
                            )}
                          >
                            <span className="select-none pr-2 text-right text-mute">{l.type === "remove" ? "" : ln}</span>
                            <span className={cn("select-none", l.type === "add" ? "text-laurel" : "text-ember")}>
                              {l.type === "add" ? "+" : l.type === "remove" ? "−" : ""}
                            </span>
                            <span className={cn("whitespace-pre-wrap [overflow-wrap:anywhere]", l.type === "context" && "text-mute")}>
                              {l.text.replace(/^ {8}/, "")}
                            </span>
                          </div>
                        );
                      });
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Side panel ---------- */
function AskPanel() {
  const { s, set, chat } = useApp(),
    key = chat?.id || "",
    log: any[] = s.asks[key] || [],
    setLog = (f: any) => set((o: any) => ({ asks: { ...o.asks, [key]: f(o.asks[key] || []) } })),
    [v, setV] = useState("");
  const go = () => {
    if (!v.trim()) return;
    const q = v.trim();
    setV("");
    setLog((l: any) => [...l, { me: true, t: q }]);
    setTimeout(
      () =>
        setLog((l: any) => [
          ...l,
          {
            t: "This is the design preview, so no model read that. In the app, the answer appears here and your main chat stays exactly as it is.",
          },
        ]),
      900,
    );
  };
  return (
    <div className="flex h-full flex-col gap-3">
      {s.quote ? (
        <blockquote className="relative rounded-lg bg-s2 p-3 pr-9 text-[12px] leading-[18px] text-soft">
          <span className="line-clamp-4">{s.quote}</span>
          <IconButton
            icon="x"
            size={12}
            label="Remove the quote"
            className="absolute right-1 top-1 size-7"
            onClick={() => set({ quote: null })}
          />
        </blockquote>
      ) : (
        <p className="text-soft">Ask a side question about this chat. It won't change or interrupt the main one.</p>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {log.map((m, i) => (
          <p key={i} className={cn("text-pretty", m.me ? "ml-auto max-w-[85%] rounded-[10px] bg-s3 px-3 py-2" : "")}>
            {m.t}
          </p>
        ))}
      </div>
      <div className="flex items-end gap-1 rounded-lg border border-line bg-s2 p-1.5 focus-within:border-line-strong">
        <textarea
          aria-label="Side question"
          rows={1}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              go();
            }
          }}
          placeholder="Ask about this"
          className="bare max-h-28 flex-1 resize-none bg-transparent px-1.5 py-1 outline-none [field-sizing:content] placeholder:text-mute"
        />
        <IconButton
          icon="arrow-up"
          label="Ask"
          disabled={!v.trim()}
          className="size-7 bg-inverse text-on-inverse hover:bg-inverse-hover hover:text-on-inverse disabled:opacity-30"
          onClick={go}
        />
      </div>
    </div>
  );
}
export function Pomodoro() {
  const [left, setLeft] = useState(1500),
    [run, setRun] = useState(false),
    [brk, setBrk] = useState(false);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [run]);
  return (
    <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-6 rounded-lg bg-[#f3efe6] p-6 text-[#2b2620]">
      <span className="text-[13px]">{brk ? "Break" : "Focus"}</span>
      <span className="font-display text-[84px] font-[350] tabular-nums leading-none">
        {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setRun(!run)}
          className="h-10 cursor-pointer rounded-md bg-[#2b2620] px-6 font-semibold text-[#f3efe6]"
        >
          {run ? "Pause" : "Start"}
        </button>
        <button
          type="button"
          onClick={() => {
            setRun(false);
            setBrk(!brk);
            setLeft(brk ? 1500 : 300);
          }}
          className="h-10 cursor-pointer rounded-md px-4 font-semibold hover:bg-[#e6dfd1]"
        >
          {brk ? "Back to focus" : "Take a break"}
        </button>
      </div>
    </div>
  );
}
const Row = ({ icon, k, v }: any) => (
  <div className="flex h-8 items-center gap-2.5">
    <Icon name={icon} className="text-mute" />
    <span className="shrink-0">{k}</span>
    <span className="ml-auto truncate pl-3 text-[12px] text-mute">{v}</span>
  </div>
);
export const Panel = () => (useApp().E ? <RealPanel /> : <SamplePanel />);
function SamplePanel() {
  const { s, set, chat, toast } = useApp(),
    sc = chat?.turns
      .map((t: any) => t.script)
      .filter(Boolean)
      .pop(),
    diff = sc === "auth" || sc === "repo",
    timer = sc === "timer",
    cloud = chat?.agentOn === "cloud",
    { go } = useApp();
  const files = TREES[diff ? "repo" : timer ? "timer" : chat?.type === "code" ? "code" : ""];
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-[10px] bg-s1">
      <div className="flex h-11 shrink-0 items-center gap-1 pl-1.5 pr-2">
        <Grip id="panel" />
        <Segmented
          small
          tight
          value={s.panel}
          label="Side panel"
          onChange={(v: string) => set({ panel: v })}
          options={[
            ["context", "Info"],
            ["changes", "Changes"],
            ["files", "Files"],
            ["preview", "Preview"],
            ["ask", "Ask"],
          ]}
          className="min-w-0 flex-1"
        />
        <IconButton icon="x" label="Close the side panel" onClick={() => set({ panel: null })} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 pt-1">
        {s.panel === "context" && (
          <div className="flex flex-col gap-6 px-1">
            <section>
              <Row
                icon="cpu"
                k="Runs on"
                v={
                  chat?.agentOn === "cloud"
                    ? "arena.ai's cloud"
                    : s.source === "local" || s.mode === "agent"
                      ? "This PC"
                      : SOURCES[s.source].name
                }
              />
              <Row
                icon="folder"
                k={chat?.agentOn === "cloud" ? "Repository" : "Folder"}
                v={chat?.agentOn === "cloud" ? s.repo : s.folder || "None"}
              />
              <Row icon="git-branch" k="Branch" v={chat?.agentOn === "cloud" ? "arena/saved-sign-in" : s.folder ? "main" : "None"} />
              <Row icon="mask" k="Persona" v={s.persona} />
              <Row icon="archive" k="Memory" v="6 notes" />
            </section>
            {(sc === "auth" || sc === "repo") && (
              <section>
                <p className="mb-2 text-[12px] text-mute">
                  The model's own checklist. It ticks things off as it goes, so you can see how far it is.
                </p>
                <div className="kk">
                  <AITodo
                    title="Plan"
                    todos={[
                      { id: "1", content: "Find where the session is read", status: "completed" },
                      { id: "2", content: "Decrypt it before importing", status: "completed" },
                      {
                        id: "3",
                        content: sc === "repo" ? "Push the branch" : "Run the sign-in tests",
                        activeForm: "Running the sign-in tests",
                        status: chat.turns.some((t: any) => t.step === 2) ? "completed" : "in_progress",
                      },
                    ]}
                  />
                </div>
              </section>
            )}
            {cloud && (
              <section>
                <h3 className="mb-1 font-semibold">Checks</h3>
                {[
                  ["Unit testing, Windows", "2 min 11 s"],
                  ["Unit testing, Linux", "1 min 48 s"],
                  ["JS bundle", "22 s"],
                ].map(([n, v]) => (
                  <div key={n} className="flex h-8 items-center gap-2.5">
                    <Icon name="check" size={14} className="text-laurel" />
                    <span className="flex-1">{n}</span>
                    <span className="text-[12px] tabular-nums text-mute">{v}</span>
                  </div>
                ))}
              </section>
            )}
            <section>
              <div className="mb-1 flex items-center">
                <h3 className="flex-1 font-semibold">Connectors in this chat</h3>
                <IconButton icon="plus" size={14} label="Add a connector" className="size-7" onClick={() => go({ name: "plugins" })} />
              </div>
              {CONNECTORS.filter((c) => s.servers[c.id] !== undefined && (!cloud || c.name === "GitHub")).map((c) => (
                <div key={c.id} className="flex h-9 items-center gap-2.5">
                  <Brand name={"c:" + c.name} size={20} bare />
                  <span className={cn("flex-1 truncate", !s.servers[c.id] && "text-mute")}>{c.name}</span>
                  <Switch
                    on={s.servers[c.id]}
                    label={c.name}
                    onChange={(v: any) => set((x: any) => ({ servers: { ...x.servers, [c.id]: v } }))}
                  />
                </div>
              ))}
            </section>
            <section>
              <h3 className="mb-2 font-semibold">Room left in this chat</h3>
              <ContextBlock />
            </section>
          </div>
        )}
        {s.panel === "changes" &&
          (diff ? (
            <Changes files={DIFF} cloud={cloud} />
          ) : (
            <p className="px-1 pt-2 text-pretty text-mute">
              No changes in this chat yet. When a model edits files, you review them here one by one.
            </p>
          ))}
        {s.panel === "files" &&
          (files ? (
            <FileTree key={chat?.id} files={files} onOpen={() => diff && set({ panel: "changes" })} />
          ) : (
            <p className="px-1 pt-2 text-mute">Files the model touches show up here.</p>
          ))}
        {s.panel === "preview" &&
          (timer ? (
            <div className="flex h-full flex-col gap-2">
              <div className="flex h-8 shrink-0 items-center gap-2 rounded-md bg-s2 px-2.5 font-mono text-[12px] text-mute">
                <Icon name="globe" size={13} />
                localhost:5173
                <IconButton
                  icon="external"
                  size={13}
                  label="Open in your browser"
                  className="ml-auto size-6"
                  onClick={() => toast("Opened in your browser.")}
                />
              </div>
              <Pomodoro />
            </div>
          ) : (
            <p className="px-1 pt-2 text-mute">Pages and apps the model builds run here.</p>
          ))}
        {s.panel === "ask" && <AskPanel />}
      </div>
    </div>
  );
}

/* ---------- Terminal: the shells this PC really has ---------- */
const SHELLS: any = {
  ps: ["PowerShell", "PS C:\\arena.ai-desktop> ", "5.1"],
  cmd: ["Command Prompt", "C:\\arena.ai-desktop>", "Windows"],
  bash: ["Git Bash", "~/arena.ai-desktop $ ", "MINGW64"],
  wsl: ["Ubuntu", "you@ubuntu:~/arena.ai-desktop$ ", "WSL 2"],
};
export const Terminal = () => (useApp().E ? <RealTerminal /> : <SampleTerminal />);
function SampleTerminal() {
  const { s, set } = useApp(),
    { tabs, on } = s.shells,
    setTabs = (f: any) => set((o: any) => ({ shells: { ...o.shells, tabs: typeof f === "function" ? f(o.shells.tabs) : f } })),
    setOn = (id: any) => set((o: any) => ({ shells: { ...o.shells, on: id } })),
    [v, setV] = useState(""),
    end = useRef<HTMLDivElement>(null),
    inp = useRef<HTMLInputElement>(null),
    cur = tabs.find((t: any) => t.id === on);
  const add = (k: string) => {
    const id = Date.now();
    setTabs((t: any) => [...t, { id, k, lines: [] }]);
    setOn(id);
    setTimeout(() => inp.current?.focus({ preventScroll: true }), 60);
  };
  const run = () => {
    const c = v.trim();
    setV("");
    if (!cur) return;
    const say: any = {
      "git status": "On branch main\nnothing to commit, working tree clean",
      "git --version": "git version 2.52.0",
      "node --version": "v26.14.0",
      "npm --version": "11.21.3",
      ls: "arena  assets  design  docs  installer  scripts  tests  README.md",
      dir: "arena  assets  design  docs  installer  scripts  tests  README.md",
    };
    setTabs((t: any) =>
      t.map((x: any) =>
        x.id !== on
          ? x
          : {
              ...x,
              lines: /^(clear|cls)$/.test(c)
                ? []
                : [
                    ...x.lines,
                    [1, c],
                    ...(c
                      ? [[0, say[c] || "Design preview: the real app runs this in your own shell, with everything you have installed."]]
                      : []),
                  ],
            },
      ),
    );
  };
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [tabs]);
  return (
    <section aria-label="Terminal" className="flex h-full min-w-0 flex-col overflow-hidden rounded-[10px] bg-s1">
      <div className="flex h-9 shrink-0 items-center gap-0.5 pl-1.5 pr-1 text-[12px]">
        <Grip id="term" />
        <div role="tablist" className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          {tabs.map((t: any) => (
            <span
              key={t.id}
              className={cn("flex h-7 shrink-0 items-center rounded-md pl-2.5", on === t.id ? "bg-s3" : "text-mute hover:text-ink")}
            >
              <button
                role="tab"
                aria-selected={on === t.id}
                type="button"
                onClick={() => setOn(t.id)}
                className="cursor-pointer font-medium"
              >
                {SHELLS[t.k][0]}
              </button>
              <button
                type="button"
                aria-label={`Close ${SHELLS[t.k][0]}`}
                onClick={() => {
                  const r = tabs.filter((x: any) => x.id !== t.id);
                  setTabs(r);
                  setOn(r[r.length - 1]?.id || null);
                }}
                className="grid size-7 cursor-pointer place-items-center text-mute hover:text-ink"
              >
                <Icon name="x" size={11} />
              </button>
            </span>
          ))}
          {tabs.length > 0 && (
            <button
              type="button"
              aria-label="New terminal"
              title="New terminal"
              onClick={() => setOn(null)}
              className={cn(
                "grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-mute hover:bg-s3 hover:text-ink",
                !cur && "bg-s3 text-ink",
              )}
            >
              <Icon name="plus" size={14} />
            </button>
          )}
          {!tabs.length && <span className="px-1.5 font-semibold">Terminal</span>}
        </div>
        <IconButton icon="x" size={14} label="Close the terminal" className="size-7" onClick={() => set({ terminal: false })} />
      </div>
      {!cur ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3 pt-1">
          <p className="text-mute">Found on this PC. Whatever you have installed, like git or npm, works in here too.</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
            {Object.entries(SHELLS).map(([k, [n, , sub]]: any) => (
              <button
                key={k}
                type="button"
                onClick={() => add(k)}
                className="flex cursor-pointer items-center gap-3 rounded-lg bg-s2 p-3 text-left transition-colors hover:bg-s3"
              >
                <Icon name="terminal" className="text-mute" />
                <span>
                  <span className="block font-semibold">{n}</span>
                  <span className="block text-[12px] text-mute">{sub}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          className="min-h-0 flex-1 cursor-text overflow-y-auto px-3 pb-2 font-term text-[12px] leading-[19px]"
          onClick={() => inp.current?.focus({ preventScroll: true })}
        >
          {cur.lines.map(([me, t]: any, i: number) => (
            <div key={i} className={cn("whitespace-pre-wrap", me ? "" : "text-soft")}>
              {me ? <span className="text-mute">{SHELLS[cur.k][1]}</span> : null}
              {t}
            </div>
          ))}
          <div className="flex">
            <span className="shrink-0 whitespace-pre text-mute">{SHELLS[cur.k][1]}</span>
            <input
              ref={inp}
              aria-label="Command"
              spellCheck={false}
              value={v}
              onChange={(e) => setV(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && run()}
              className="bare min-w-0 flex-1 bg-transparent outline-none"
            />
          </div>
          <div ref={end} />
        </div>
      )}
    </section>
  );
}
