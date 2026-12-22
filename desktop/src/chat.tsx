import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Brand, Button, cn, Dialog, EASE, Icon, IconButton, Mark, Rich, Segmented, useApp, useStream } from "./ui";
import { MAKERS, MODES, TEXT } from "./data";
import { AskDock, Dock, KeepDock, TaskDock, VoteDock } from "./shell";
import { Attachment, Composer, LaneTag, ModelIcon } from "./composer";
import { SAYS, StateDot } from "./sidebar";
import { Limited } from "./limit";
import { Project } from "./history";
import { Approve, Question, RealTurn } from "./real";
import { filesOf, textOf } from "./turns";
import { PullCard, pullOf } from "./github";
import { TextShimmer } from "./vendor/motion-primitives/text-shimmer";
import { Disclosure, DisclosureContent, DisclosureTrigger } from "./vendor/motion-primitives/disclosure";
import { ImageComparison, ImageComparisonImage, ImageComparisonSlider } from "./vendor/motion-primitives/image-comparison";
import ScrambleIn from "./vendor/fancy/scramble-in";
import VerticalCutReveal from "./vendor/fancy/vertical-cut-reveal";
import AIAgentLanes from "./vendor/kokonut/ai-agent-lanes";
import AITestResults from "./vendor/kokonut/ai-test-results";

const Idea = ({ glyph, t, d, onClick }: any) => (
  <button
    type="button"
    onClick={onClick}
    className="group flex h-11 w-full cursor-pointer items-center gap-3 border-b border-line-subtle px-2 text-left transition-colors last:border-0 hover:border-line"
  >
    <span className="grid w-5 shrink-0 place-items-center text-mute transition-colors group-hover:text-ink">{glyph}</span>
    <span className="shrink-0 font-medium">{t}</span>
    <span className="min-w-0 truncate text-mute">{d}</span>
  </button>
);
export function Home() {
  const { s, set, go } = useApp(),
    [more, setMore] = useState(false),
    mode = MODES.find((m) => m.id === s.mode)!,
    cloud = s.mode === "agent" && s.agentOn === "cloud";
  const recent = s.chats
    .filter((c: any) => c.source === s.source)
    .sort((a: any, b: any) => (a.state ? 0 : 1) - (b.state ? 0 : 1))
    .slice(0, 3);
  const apps = [
      ["github", "Suggest improvements to my repo"],
      ["c:Google Drive", "Organise my Drive files"],
      ["c:Gmail", "Find this week's important emails"],
    ],
    ideas = s.source === "arena" ? MAKERS : MAKERS.filter((m) => m[4] !== "search");
  return (
    <div className="@container h-full overflow-y-auto rounded-[10px] bg-s1">
      <div className="mx-auto flex min-h-full w-full max-w-[760px] flex-col justify-center px-3.5 py-8 @min-[560px]:px-5">
        <h1 className="mb-5 px-1 font-display text-[clamp(26px,6cqw,36px)] font-[350] leading-[1.2]" aria-label={mode.head}>
          {s.prefs.reduceMotion ? (
            mode.head
          ) : (
            <VerticalCutReveal
              key={mode.id}
              splitBy="words"
              staggerDuration={0.045}
              transition={{ type: "spring", stiffness: 260, damping: 28 } as any}
            >
              {mode.head}
            </VerticalCutReveal>
          )}
        </h1>
        <Composer home />
        {cloud ? (
          <div className="mt-5">
            {apps.map(([b, t]) => (
              <Idea key={t} glyph={<Brand name={b} size={16} bare />} t={t} onClick={() => set({ draft: t })} />
            ))}
            <Idea glyph={<Icon name="plug" />} t="Connect more apps" onClick={() => go({ name: "plugins" })} />
          </div>
        ) : (
          s.prefs.starters && (
            <div className="mt-5">
              {ideas.slice(0, more ? undefined : 3).map(([i, t, d, q, type]) => (
                <Idea
                  key={t}
                  glyph={<Icon name={i} />}
                  t={t}
                  d={d}
                  onClick={() => set({ draft: q, ...(s.source === "arena" && s.mode !== "agent" && { type }) })}
                />
              ))}
              <button
                type="button"
                aria-expanded={more}
                onClick={() => setMore(!more)}
                className="flex h-10 cursor-pointer items-center gap-3 rounded-md px-2 text-mute hover:text-ink"
              >
                <span className="grid w-5 place-items-center">
                  <Icon name="chevron-down" size={14} className={cn("transition-transform", more && "rotate-180")} />
                </span>
                {more ? "Show fewer" : "More ideas"}
              </button>
            </div>
          )
        )}
        {recent.length > 0 && (
          <section className="mt-6">
            <h2 className="px-2 pb-1 text-[12px] text-mute">Pick up where you left off</h2>
            {recent.map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => go({ name: "chat", id: c.id })}
                className="group flex h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-2 text-left hover:bg-s2"
              >
                <span className="grid w-5 shrink-0 place-items-center">
                  <StateDot c={c} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px]">{c.title}</span>
                <span className={cn("shrink-0 text-[12px]", SAYS[c.state]?.[1] || "text-mute")}>
                  {(
                    {
                      ask: "Waiting for your approval",
                      vote: "Waiting for your vote",
                      unread: "New answer",
                      error: "Didn't finish",
                      limited: "Waiting for arena.ai",
                      running: "Working",
                    } as any
                  )[c.state] || c.when}
                </span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------- Under every message ---------- */
function Acts({ i, me, text, last }: any) {
  const { s, set, chat, toast, patchTurn, E, go } = useApp();
  const [ok, setOk] = useState(false),
    pins = chat.pins || [],
    pin = pins.includes(i);
  const put = (p: any) => set((o: any) => ({ chats: o.chats.map((c: any) => (c.id === chat.id ? { ...c, ...p } : c)) }));
  const B = (p: any) => <IconButton size={15} {...p} className={cn("size-7", p.className)} />;
  return (
    <div
      className={cn(
        "flex items-center gap-0.5 transition-opacity duration-150 focus-within:opacity-100 group-hover/turn:opacity-100 [@media(hover:none)]:opacity-100",
        me ? "justify-end" : "-ml-1.5",
        !last && "opacity-0",
      )}
    >
      {me && (
        <>
          <span className="pr-1.5 text-[12px] text-mute">{chat.when === "now" ? "Just now" : chat.when}</span>
          <B icon="rewind" label="Rewind to here" onClick={() => set({ dialog: { kind: "rewind", i } })} />
        </>
      )}
      <B
        icon={ok ? "check" : "copy"}
        label="Copy"
        onClick={() => {
          navigator.clipboard?.writeText(text || "").catch(() => {});
          setOk(true);
          setTimeout(() => setOk(false), 1300);
        }}
      />
      <B
        icon="git-branch"
        label="Fork from here"
        onClick={() => {
          if (E)
            return void E.fork(chat.id, chat.turns[i].end).then(
              (id: string) => (go({ name: "chat", id }), toast("Forked. The new chat starts from this point.")),
              (e: any) => toast(e.message),
            );
          set((o: any) => ({
            chats: [
              {
                ...chat,
                id: "f" + Date.now(),
                title: chat.title + " (fork)",
                state: null,
                cut: null,
                filesBack: 0,
                pr: undefined,
                turns: chat.turns.slice(0, i + 1),
              },
              ...o.chats,
            ],
          }));
          toast("Forked. The new chat starts from this point.");
        }}
      />
      {!me && (
        <>
          {last && (
            <B
              icon="refresh"
              label="Try again"
              onClick={() =>
                E
                  ? E.again(chat)
                  : patchTurn(chat.id, { live: true, vote: undefined, error: undefined, fresh: true, take: Date.now() }, "running")
              }
            />
          )}
          <B
            icon="pin"
            label={pin ? "Remove the bookmark" : "Bookmark this answer"}
            active={pin}
            onClick={() => put({ pins: pin ? pins.filter((x: number) => x !== i) : [...pins, i] })}
          />
          <B
            icon="ask"
            label="Ask about this"
            onMouseDown={(e: any) => e.preventDefault()}
            onClick={() => {
              // What you selected in the answer, or its first lines.
              const marked = String(window.getSelection() || "").trim(),
                quote = (
                  marked ||
                  (text || chat.title)
                    .replace(/[*`#]|^---$/gm, "")
                    .replace(/\n{2,}/g, "\n")
                    .trim()
                ).slice(0, marked ? 1200 : 260);
              set(E ? { quote } : { quote, panel: "ask" });
              if (E) document.querySelector<HTMLTextAreaElement>("main textarea, textarea")?.focus();
            }}
          />
        </>
      )}
    </div>
  );
}
const Choice = ({ on, t, d, off, onClick }: any) => (
  <button
    type="button"
    role="radio"
    aria-checked={on}
    disabled={off}
    onClick={onClick}
    className={cn(
      "flex w-full cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-left transition-colors disabled:cursor-default disabled:opacity-45",
      on ? "border-ink bg-s3" : "border-line hover:border-line-strong",
    )}
  >
    <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border", on ? "border-ink" : "border-line-strong")}>
      {on && <span className="size-2 rounded-full bg-ink" />}
    </span>
    <span>
      <span className="block font-semibold">{t}</span>
      <span className="block text-[12px] text-soft">{d}</span>
    </span>
  </button>
);
export function Rewind({ i, onClose }: any) {
  const { chat: now, set, E, toast } = useApp(),
    [chat] = useState(now),
    later = chat.turns.slice(i),
    files = E
      ? later.some((t: any) => Object.keys(t.checkpoints || {}).length)
        ? filesOf(later).length
        : 0
      : later.reduce((n: number, t: any) => n + (t.files || 0), 0),
    cloud = chat.agentOn === "cloud",
    synced = chat.source === "arena" && !cloud;
  const [what, setWhat] = useState(files && !cloud ? "both" : "chat");
  const go = () => {
    if (E) return (onClose(), void E.rewind(chat, i, what).catch((e: any) => toast(e.message)));
    const old = chat;
    set((o: any) => ({
      draft: what === "files" ? "" : chat.turns[i].q,
      dialog: null,
      chats: o.chats.map((c: any) =>
        c.id !== chat.id
          ? c
          : what === "files"
            ? { ...c, filesBack: files }
            : { ...c, state: null, turns: c.turns.slice(0, i), cut: { turns: later, files: what === "both" ? files : 0, was: old } },
      ),
    }));
  };
  return (
    <Dialog label="Rewind to here" onClose={onClose} width={480}>
      <div className="flex flex-col gap-4 p-6">
        <div>
          <h2 className="font-display text-[22px] leading-7">Rewind to here</h2>
          <p className="mt-1 text-soft">
            Goes back to just before “{chat.turns[i].q.length > 60 ? chat.turns[i].q.slice(0, 58) + "…" : chat.turns[i].q}”.
          </p>
        </div>
        <div role="radiogroup" className="flex flex-col gap-2">
          <Choice
            on={what === "both"}
            onClick={() => setWhat("both")}
            off={!files || cloud}
            t="The chat and the files"
            d={
              files
                ? `Removes ${later.length === 1 ? "this message" : later.length + " messages"} and puts ${files} files back on your PC.`
                : "No files changed after this point."
            }
          />
          <Choice on={what === "chat"} onClick={() => setWhat("chat")} t="Only the chat" d="Your files stay as they are now." />
          <Choice
            on={what === "files"}
            onClick={() => setWhat("files")}
            off={!files || cloud}
            t="Only the files"
            d="Keeps the conversation, undoes the edits."
          />
        </div>
        {cloud && files > 0 && (
          <p className="flex gap-2.5 rounded-lg bg-s3 p-3 text-[12px] leading-[18px] text-soft">
            <Icon name="git-branch" size={15} className="mt-px text-mute" />
            Arena Agent's edits aren't on this PC. They're on their own branch, so to undo them, leave the pull request unmerged or ask it
            to change them back.
          </p>
        )}
        {synced && files > 0 && what !== "chat" && (
          <p className="flex gap-2.5 rounded-lg bg-sky-subtle p-3 text-[12px] leading-[18px] text-soft">
            <Icon name="cloud" size={15} className="mt-px text-sky" />
            arena.ai works on its own copy. Your PC goes back right away, and the next message sends the older files up, so both sides match
            again.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button kind="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" data-autofocus icon="rewind" onClick={go}>
            Rewind
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/* A real battle on arena.ai can sit silent for most of a minute, so waiting shows the time and says when that's normal. */
const Thinking = ({ label = "Thinking" }: any) => {
  const [t, setT] = useState(0);
  useEffect(() => {
    const x = setInterval(() => setT((n) => n + 1), 1000);
    return () => clearInterval(x);
  }, []);
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <Mark size={20} state="thinking" />
      <TextShimmer
        as="span"
        duration={1.6}
        className="text-[13px] font-medium [--base-color:var(--ink-muted)] [--base-gradient-color:var(--ink)]"
      >
        {label}
      </TextShimmer>
      {t > 3 && <span className="text-[12px] tabular-nums text-mute">{t} s</span>}
      {t > 14 && <span className="text-[12px] text-mute">Some models take up to a minute to start.</span>}
    </div>
  );
};
function Thought({ secs, steps, live }: any) {
  const { s } = useApp(),
    [open, setOpen] = useState(!!live || s.prefs.reasoning);
  useEffect(() => {
    if (!live && !s.prefs.reasoning) setOpen(false);
  }, [live]);
  return (
    <div className="text-[13px]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-2 rounded-md py-1 text-mute hover:text-ink"
      >
        {live ? <Mark size={16} state="thinking" /> : <Icon name="brain" size={15} />}
        {live ? "Thinking" : `Thought for ${secs} seconds`}
        <Icon name="chevron-right" size={13} className={cn("transition-transform duration-200", open && "rotate-90")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="overflow-hidden"
          >
            <ol className="ml-[7px] flex flex-col gap-2 border-l border-line py-1.5 pl-4 text-soft">
              {steps.map((x: string) => (
                <li key={x} className="text-pretty">
                  {x}
                </li>
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
function Answer({ ans, live, cps, onDone, className, stopped }: any) {
  const kept = useRef(""),
    [ready, setReady] = useState(!live),
    [thought, setThought] = useState(!live || !ans.think);
  useEffect(() => {
    if (!live) return;
    setReady(false);
    setThought(!ans.think);
    const t = setTimeout(() => setReady(true), 750 + (cps % 7) * 90);
    return () => clearTimeout(t);
  }, [live]);
  useEffect(() => {
    if (!ready || thought) return;
    const t = setTimeout(() => setThought(true), 2200);
    return () => clearTimeout(t);
  }, [ready, thought]);
  const now = useStream(ans.text, live && ready && thought, cps, onDone);
  if (live) kept.current = ready && thought ? now : "";
  const shown = stopped ? kept.current : now;
  return (
    <div className={cn("min-w-0", className)}>
      {!ready ? (
        <Thinking />
      ) : (
        <>
          {ans.think && (
            <div className="mb-3">
              <Thought secs={ans.secs || 6} steps={ans.think} live={!thought} />
            </div>
          )}
          {(thought || !live) && <Rich text={shown} />}
        </>
      )}
      {stopped && (
        <p className="mt-3 flex items-center gap-2 text-[12px] text-mute">
          <Icon name="stop" size={13} />
          You stopped this one.
        </p>
      )}
      {!live && !stopped && ans.foot && <p className="mt-4 text-[12px] text-mute">{ans.foot}</p>}
    </div>
  );
}
const Failed = ({ e, onRetry }: any) => {
  const { go } = useApp();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-ember-line bg-ember-subtle p-4">
      <Mark size={28} state="error" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">{e.t}</p>
        <p className="text-[12px] text-soft">{e.d}</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" kind="primary" icon="refresh" onClick={onRetry}>
          Try again
        </Button>
        <Button size="sm" kind="quiet" onClick={() => go({ name: "models" })}>
          Use another model
        </Button>
      </div>
    </div>
  );
};
const Trouble = ({ t, onRetry }: any) => (t.error.limit ? <Limited q={t.q} e={t.error} onSend={onRetry} /> : <Failed e={t.error} onRetry={onRetry} />);
const Who = ({ lane, turn, k }: any) => {
  const n = turn[k].model,
    shown = turn.named || turn.vote;
  return (
    <>
      <LaneTag lane={lane} />
      {shown && <ModelIcon n={n} />}
      <span className="min-w-0 truncate font-mono text-[12px] font-semibold">
        {shown ? (
          turn.vote && !turn.named ? (
            <ScrambleIn key={n} text={n} scrambleSpeed={28} scrambledLetterCount={4} characters="abcdefghijklmnop-.0123456789" />
          ) : (
            n
          )
        ) : (
          `Model ${lane}`
        )}
      </span>
      {turn.vote === k && (
        <motion.span
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.25 }}
          className="flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-laurel"
        >
          <Mark size={14} state="done" />
          Your pick
        </motion.span>
      )}
    </>
  );
};
const laneBox = (turn: any, k: string) => {
  const won = turn.vote === k,
    lost = (turn.vote === "a" || turn.vote === "b") && !won;
  return {
    won,
    lost,
    cls: cn(
      "flex min-w-0 flex-col rounded-[10px] bg-s1 ring-1 ring-inset transition-shadow duration-500",
      won ? "ring-laurel-line" : "ring-transparent",
    ),
  };
};
function Lane({ lane, turn, onDone }: any) {
  const k = lane === "A" ? "a" : "b",
    { lost, cls } = laneBox(turn, k);
  return (
    <motion.article
      aria-label={`Answer ${lane}`}
      initial={turn.fresh ? { opacity: 0, x: lane === "A" ? -28 : 28 } : false}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.42, ease: EASE }}
      className={cls}
    >
      <header className="flex h-11 shrink-0 items-center gap-2.5 px-4">
        <Who lane={lane} turn={turn} k={k} />
      </header>
      <Answer
        ans={turn[k]}
        live={turn.live}
        stopped={turn.stopped}
        cps={lane === "A" ? 310 : 260}
        onDone={() => onDone(k)}
        className={cn("px-4 pb-6 pt-1 transition-opacity duration-500", lost && "opacity-60")}
      />
    </motion.article>
  );
}
/* Side by side when there's room. In a small window A and B become two tabs, and both keep working. */
function Duo({ a, b, big }: any) {
  const [on, setOn] = useState("a");
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", big && "flex-1")}>
      <div className="sticky top-0 z-10 bg-s0 pb-1 @min-[600px]:hidden">
        <Segmented
          label="Which answer"
          value={on}
          onChange={setOn}
          options={[
            ["a", "Answer A"],
            ["b", "Answer B"],
          ]}
          className="border border-line-subtle bg-s1"
        />
      </div>
      <div className="grid flex-1 gap-1.5 @min-[600px]:grid-cols-2">
        <div className={cn("grid min-w-0", on !== "a" && "@max-[600px]:hidden")}>{a}</div>
        <div className={cn("grid min-w-0", on !== "b" && "@max-[600px]:hidden")}>{b}</div>
      </div>
    </div>
  );
}

/* ---------- Code battle: two real builds, each in its own folder ---------- */
function TipA() {
  const [bill, setBill] = useState("48"),
    [tip, setTip] = useState(15),
    [n, setN] = useState(2),
    t = (parseFloat(bill) || 0) * (1 + tip / 100);
  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-[#0f2a24] p-6 text-[#e6f4ec]">
      <label className="flex flex-col gap-1 text-[13px] text-[#9cc7b4]">
        Bill
        <input
          inputMode="decimal"
          value={bill}
          onChange={(e) => setBill(e.target.value)}
          className="bare border-b-2 border-[#2f5b4d] bg-transparent text-[40px] font-semibold leading-[52px] text-[#e6f4ec] outline-none focus:border-[#7fe0b0]"
        />
      </label>
      <div className="grid grid-cols-4 gap-2">
        {[10, 15, 20, 25].map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => setTip(x)}
            className={cn("h-11 cursor-pointer rounded-lg font-semibold", tip === x ? "bg-[#7fe0b0] text-[#0f2a24]" : "bg-[#1a3d34]")}
          >
            {x}%
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <span>Split between</span>
        <span className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Fewer people"
            onClick={() => setN(Math.max(1, n - 1))}
            className="size-10 cursor-pointer rounded-lg bg-[#1a3d34] text-[18px]"
          >
            −
          </button>
          <b className="w-4 text-center">{n}</b>
          <button
            type="button"
            aria-label="More people"
            onClick={() => setN(n + 1)}
            className="size-10 cursor-pointer rounded-lg bg-[#1a3d34] text-[18px]"
          >
            +
          </button>
        </span>
      </div>
      <div className="rounded-xl bg-[#7fe0b0] p-4 text-[#0f2a24]">
        <div className="text-[13px]">Each person pays</div>
        <div className="text-[38px] font-bold leading-[44px] tabular-nums">{(t / n).toFixed(2)}</div>
      </div>
    </div>
  );
}
const Slide = ({ l, v, set, min, max, u }: any) => (
  <label className="flex flex-col gap-2">
    <span className="flex justify-between text-[14px]">
      <span>{l}</span>
      <b className="tabular-nums">{u === "%" ? v + "%" : v}</b>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      value={v}
      onChange={(e) => set(+e.target.value)}
      className="h-6 cursor-pointer accent-[#e4572e]"
    />
  </label>
);
function TipB() {
  const [bill, setBill] = useState(48),
    [tip, setTip] = useState(18),
    t = bill * (tip / 100);
  return (
    <div className="flex h-full flex-col bg-[#fff8ef] text-[#33201a]">
      <div className="bg-[#e4572e] px-6 py-7 text-[#fff8ef]">
        <div className="text-[14px]">Total with tip</div>
        <div className="text-[52px] font-bold leading-[56px] tabular-nums">{(bill + t).toFixed(2)}</div>
        <div className="text-[14px]">Tip is {t.toFixed(2)}</div>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-7 px-6">
        <Slide l="Bill" v={bill} set={setBill} min={1} max={300} />
        <Slide l="Tip" v={tip} set={setTip} min={0} max={35} u="%" />
      </div>
    </div>
  );
}
const SRC: any = {
  a: "const tips = [10, 15, 20, 25];\n\nexport function total(bill, tip, people) {\n  const sum = bill * (1 + tip / 100);\n  return sum / people;\n}",
  b: "const bill = signal(48);\nconst tip = signal(18);\n\nconst extra = computed(\n  () => bill.value * tip.value / 100\n);",
};
const STEPS: any = {
  a: [
    ["List", "."],
    ["Write", "index.html"],
    ["Write", "tip.js"],
    ["Bash", "npm run build"],
  ],
  b: [
    ["List", "."],
    ["Write", "App.tsx"],
    ["Bash", "npm run build"],
    ["Bash", "npm test"],
    ["Open", "the page"],
  ],
};
function CodeLane({ lane, turn, onDone }: any) {
  const { toast, chat } = useApp(),
    k = lane === "A" ? "a" : "b",
    { lost, cls } = laneBox(turn, k),
    [tab, setTab] = useState("run"),
    [phone, setPhone] = useState(false),
    [n, setN] = useState(0),
    [step, setStep] = useState(turn.live ? 0 : 99),
    ready = step >= STEPS[k].length;
  useEffect(() => {
    if (!turn.live) return setStep(99);
    if (ready) return onDone(k);
    const t = setTimeout(() => setStep(step + 1), lane === "A" ? 850 : 1050);
    return () => clearTimeout(t);
  }, [step, turn.live]);
  return (
    <motion.article
      aria-label={`Build ${lane}`}
      initial={turn.fresh ? { opacity: 0, x: lane === "A" ? -28 : 28 } : false}
      animate={{ opacity: lost ? 0.6 : 1, x: 0 }}
      transition={{ duration: 0.42, ease: EASE }}
      className={cn(cls, "@container")}
    >
      <header className="flex h-11 shrink-0 items-center gap-1 pl-4 pr-2">
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <Who lane={lane} turn={turn} k={k} />
        </span>
        {ready && (
          <>
            {tab === "run" && (
              <>
                <IconButton
                  icon={phone ? "monitor" : "phone"}
                  size={15}
                  label={phone ? "Show it wide" : "Show it as a phone"}
                  className="size-7 @max-[380px]:hidden"
                  onClick={() => setPhone(!phone)}
                />
                <IconButton
                  icon="refresh"
                  size={14}
                  label="Start it again"
                  className="size-7 @max-[330px]:hidden"
                  onClick={() => setN(n + 1)}
                />
                <IconButton
                  icon="external"
                  size={14}
                  label="Open in your browser"
                  className="size-7 @max-[380px]:hidden"
                  onClick={() => toast("Opened in your browser.")}
                />
              </>
            )}
            <Segmented
              small
              label={`Build ${lane}`}
              value={tab}
              onChange={setTab}
              options={[
                ["run", "Try it"],
                ["code", "Code"],
              ]}
            />
          </>
        )}
      </header>
      <div className="mx-2 grid min-h-[430px] flex-1 overflow-hidden rounded-lg bg-s0">
        {!ready ? (
          <div className="self-center px-6 py-8">
            <Thinking label="Building" />
            <ul className="mt-4 flex flex-col gap-1.5 font-mono text-[12px]">
              {STEPS[k].slice(0, step + 1).map(([a, b]: any, i: number) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-2.5"
                >
                  <span className="grid w-4 place-items-center">
                    {i < step ? <Icon name="check" size={13} className="text-laurel" /> : <Mark size={15} state="thinking" />}
                  </span>
                  <b className="font-semibold">{a}</b>
                  <span className="truncate text-soft">{b}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        ) : tab === "run" ? (
          <div
            key={n}
            className={cn(
              "w-full overflow-auto",
              phone && "mx-auto my-3 max-w-[320px] overflow-hidden rounded-[22px] border-[6px] border-s4",
            )}
          >
            {lane === "A" ? <TipA /> : <TipB />}
          </div>
        ) : (
          <pre className="h-full overflow-auto p-4 font-mono text-[12px] leading-[19px] text-soft">{SRC[k]}</pre>
        )}
      </div>
      <footer className="flex h-10 items-center gap-2 px-4 font-mono text-[12px] text-mute">
        <Icon name="folder" size={13} />
        <span className="truncate">
          {chat.folder || "project"}/option-{k}
        </span>
        <span className="ml-auto shrink-0">{!ready ? "" : lane === "A" ? "3 files" : "2 files"}</span>
      </footer>
    </motion.article>
  );
}

/* Two watercolours drawn in code, so the image battle has something real to compare. */
const paint = (sea: string, sail: string, hull: string, sky: string, seed: number, flip: boolean) =>
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520"><defs><filter id="w" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".014 .02" numOctaves="4" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="34"/><feGaussianBlur stdDeviation=".7"/></filter><filter id="p"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 .4  0 0 0 0 .36  0 0 0 0 .3  0 0 0 .16 0"/></filter></defs><rect width="800" height="520" fill="#f7f1e4"/><g filter="url(#w)"><ellipse cx="560" cy="110" rx="300" ry="90" fill="${sky}" opacity=".45"/><ellipse cx="220" cy="170" rx="260" ry="70" fill="${sky}" opacity=".3"/><rect x="-40" y="330" width="900" height="240" fill="${sea}" opacity=".5"/><rect x="-40" y="372" width="900" height="200" fill="${sea}" opacity=".45"/><path d="M60 420q90-26 180 0t180 0 180 0 180 0v26q-90 26-180 0t-180 0-180 0-180 0z" fill="${sea}" opacity=".6"/><g transform="${flip ? "translate(820 0) scale(-1 1)" : ""}"><path d="M405 92 405 330 250 330Q330 230 405 92z" fill="${sail}" opacity=".85"/><path d="M420 128Q500 240 530 330L420 330z" fill="${sail}" opacity=".6"/><path d="M405 120 405 330 330 330Q380 240 405 120z" fill="${hull}" opacity=".22"/><path d="M225 346H560Q530 402 480 404H310Q250 402 225 346z" fill="${hull}" opacity=".9"/><path d="M240 420H540Q470 452 390 440T240 420z" fill="${hull}" opacity=".3"/></g></g><rect width="800" height="520" filter="url(#p)"/></svg>`,
  );
const BOAT_A = paint("#4f8fb8", "#2f6fae", "#1f3f66", "#a9cbe0", 4, false),
  BOAT_B = paint("#5fa3a0", "#6fa8dc", "#7a4a34", "#f0c9a4", 11, true);
const ImageTurn = ({ turn }: any) => (
  <div className="mx-auto w-full max-w-[860px] rounded-[10px] bg-s1 p-3">
    <ImageComparison className="aspect-[8/5] w-full rounded-lg" enableHover={false}>
      <ImageComparisonImage src={BOAT_A} alt="Answer A: a sailboat in deep blues" position="right" />
      <ImageComparisonImage src={BOAT_B} alt="Answer B: a sailboat with a warm sky" position="left" />
      <ImageComparisonSlider className="w-0.5 bg-white">
        <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1b1a17]">
          <Mark size={18} mono />
        </span>
      </ImageComparisonSlider>
    </ImageComparison>
    <div className="flex items-center justify-between gap-3 px-1 pt-3">
      <span className="flex min-w-0 items-center gap-2">
        <Who lane="A" turn={turn} k="a" />
      </span>
      <span className="text-mute @max-[560px]:hidden">Drag to compare</span>
      <span className="flex min-w-0 flex-row-reverse items-center gap-2">
        <Who lane="B" turn={turn} k="b" />
      </span>
    </div>
  </div>
);

/* ---------- Merge: both answers run down into one ---------- */
function MergeTurn({ turn, onDone }: any) {
  const live = turn.live,
    [again, setAgain] = useState(0),
    [flow, setFlow] = useState(!!live),
    stage = turn.stage ?? 2;
  useEffect(() => {
    if (!again) return;
    setFlow(true);
    const t = setTimeout(() => setFlow(false), 2600);
    return () => clearTimeout(t);
  }, [again]);
  useEffect(() => {
    if (stage === 2 && !again) setFlow(false);
    if (stage === 1) setFlow(true);
  }, [stage]);
  const P = [
      ["M100 0C100 40 200 30 200 72", "var(--lane-a)"],
      ["M300 0C300 40 200 30 200 72", "var(--lane-b)"],
    ],
    run = flow && stage > 0;
  return (
    <div className="mx-auto w-full max-w-[980px]">
      <div className="grid gap-1.5 @min-[560px]:grid-cols-2">
        {["a", "b"].map((k) => (
          <Draft key={k} k={k} turn={turn} pulse={run} live={live && stage === 0} onDone={() => onDone(k)} />
        ))}
      </div>
      <div className="relative h-[72px]">
        <svg aria-hidden="true" viewBox="0 0 400 72" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {P.map(([d, c]) => (
            <g key={d + again}>
              <path d={d} fill="none" stroke={c} strokeOpacity=".22" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              <motion.path
                d={d}
                fill="none"
                stroke={c}
                strokeWidth="2.500"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                initial={{ pathLength: live || again ? 0 : 1 }}
                animate={{ pathLength: stage > 0 ? 1 : 0 }}
                transition={{ duration: 0.8, ease: EASE }}
              />
              {run && (
                <path
                  d={d}
                  className="merge-flow"
                  fill="none"
                  stroke="var(--ink)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  pathLength={100}
                  strokeDasharray="7 26"
                />
              )}
            </g>
          ))}
        </svg>
        <button
          type="button"
          aria-label="Play the merge again"
          title="Play the merge again"
          onClick={() => setAgain(again + 1)}
          className="absolute bottom-0 left-1/2 grid size-11 -translate-x-1/2 translate-y-1/2 cursor-pointer place-items-center rounded-xl border border-line bg-s2 hover:bg-s3"
        >
          <Mark key={again} size={22} state={run ? "thinking" : "done"} />
        </button>
      </div>
      <motion.article
        key={again ? "m" + again : "m"}
        aria-label="Merged answer"
        initial={again ? { opacity: 0.35, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: again ? 0.7 : 0, duration: 0.5, ease: EASE }}
        className="rounded-[10px] bg-s1 px-5 pb-6 pt-5"
      >
        <header className="flex h-11 items-center gap-2.5">
          <span className="font-semibold">Merged</span>
          <ModelIcon n={turn.m.model} />
          <span className="truncate font-mono text-[12px] text-mute">{turn.m.model}</span>
        </header>
        {stage === 0 ? (
          <p className="text-mute">Waiting for both drafts.</p>
        ) : (
          <Answer ans={turn.m} live={live} cps={300} onDone={() => onDone("m")} />
        )}
      </motion.article>
    </div>
  );
}
function Draft({ k, turn, live, onDone, pulse }: any) {
  const [open, setOpen] = useState(false),
    L = k.toUpperCase();
  return (
    <motion.article
      aria-label={`Draft ${L}`}
      animate={{ scale: pulse ? 0.985 : 1, opacity: pulse ? 0.75 : 1 }}
      transition={{ duration: 0.5, ease: EASE }}
      className="flex flex-col rounded-[10px] bg-s1 px-4 pb-3"
    >
      <header className="flex h-11 items-center gap-2.5">
        <LaneTag lane={L} />
        <ModelIcon n={turn[k].model} />
        <span className="truncate font-mono text-[12px] font-semibold">{turn[k].model}</span>
      </header>
      <div className={cn("overflow-hidden text-soft", !open && "max-h-24 [mask-image:linear-gradient(#000_55%,transparent)]")}>
        <Answer ans={turn[k]} live={live} cps={k === "a" ? 340 : 280} onDone={onDone} />
      </div>
      <Button kind="quiet" size="sm" className="mt-1 self-start" onClick={() => setOpen(!open)}>
        {open ? "Show less" : "Read the draft"}
      </Button>
    </motion.article>
  );
}

/* ---------- Agent ---------- */
function Tool({ name, arg, note, state = "done", children, open: o }: any) {
  const [open, setOpen] = useState(!!o);
  return (
    <Disclosure open={open} onOpenChange={setOpen} transition={{ duration: 0.22, ease: EASE }} className="font-mono text-[12px] leading-5">
      <DisclosureTrigger>
        <div className={cn("flex items-center gap-2.5 rounded-md py-1 pr-2", children && "cursor-pointer hover:text-ink")}>
          <span className="grid w-4 shrink-0 place-items-center">
            {state === "running" ? (
              <Mark size={15} state="thinking" />
            ) : state === "denied" ? (
              <Icon name="x" size={13} className="text-ember" />
            ) : (
              <Icon name="check" size={13} className="text-mute" />
            )}
          </span>
          <span className="min-w-0 truncate">
            <b className="font-semibold">{name}</b> <span className="text-soft">{arg}</span>
          </span>
          <span className="ml-auto max-w-[50%] shrink-0 truncate font-ui text-mute">{note}</span>
          {children ? (
            <Icon name="chevron-right" size={13} className={cn("text-mute transition-transform duration-200", open && "rotate-90")} />
          ) : null}
        </div>
      </DisclosureTrigger>
      <DisclosureContent>
        {children ? <div className="mb-1 ml-[26px] overflow-x-auto rounded-lg bg-s0 p-3 text-soft">{children}</div> : <span />}
      </DisclosureContent>
    </Disclosure>
  );
}
const D = ({ t, c }: any) => (
  <div className={cn("-mx-3 whitespace-pre-wrap px-3", t === "+" ? "bg-laurel-subtle text-laurel-strong" : "bg-ember-subtle text-ember")}>
    {t} {c}
  </div>
);
const Diff = () => (
  <Tool
    name="Edit"
    arg="arena/engine.py"
    note={
      <>
        <span className="text-laurel">+2</span> <span className="text-ember">−5</span>
      </>
    }
    open
  >
    <D t="−" c={'saved = COOKIE_FILE.read_text(encoding="utf-8").strip()'} />
    <D t="+" c="from arena.config import get_cookie" />
    <D t="+" c={'saved = get_cookie() or ""'} />
  </Tool>
);
function RepoCard() {
  const { s, set, chat } = useApp(),
    pr = chat.pr,
    checks = [
      ["Unit testing, Windows", "2 min 11 s"],
      ["Unit testing, Linux", "1 min 48 s"],
      ["JS bundle", "22 s"],
    ];
  return (
    <section aria-label="Pull request" className="overflow-hidden rounded-lg border border-line bg-s2">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4">
        <Icon
          name={pr === "merged" ? "merge" : "pr"}
          size={20}
          className={pr === "merged" ? "text-sky" : pr === "open" ? "text-laurel" : "text-mute"}
        />
        <div className="min-w-0 flex-1 basis-52">
          <p className="font-semibold">Read the saved sign-in through the decrypting helper</p>
          <p className="truncate font-mono text-[12px] text-mute">
            {s.repo}, arena/saved-sign-in into {s.branch}
          </p>
        </div>
        <span className={cn("text-[12px] font-semibold", pr === "merged" ? "text-sky" : pr === "open" ? "text-laurel" : "text-mute")}>
          {pr === "merged" ? "Merged" : pr === "open" ? "Open" : "Not sent to GitHub yet"}
        </span>
      </header>
      <ul className="border-t border-line-subtle px-4 py-2 text-[12px]">
        {checks.map(([n, t]) => (
          <li key={n} className="flex h-7 items-center gap-2">
            <Icon name="check" size={13} className="text-laurel" />
            <span className="flex-1">{n}</span>
            <span className="tabular-nums text-mute">{t}</span>
          </li>
        ))}
      </ul>
      <footer className="flex items-center gap-2 border-t border-line-subtle px-2.5 py-2">
        <Button size="sm" kind="quiet" onClick={() => set({ panel: "changes" })}>
          Review 2 files
        </Button>
        <span className="ml-auto pr-1.5 text-right text-[12px] text-mute">Worked for 1 min 3 s</span>
      </footer>
    </section>
  );
}
function AgentTurn({ turn }: any) {
  const { toast, set } = useApp(),
    step = turn.step;
  if (turn.script === "mcp")
    return (
      <div className="flex flex-col gap-4">
        <div className="kk">
          <AIAgentLanes
            className="max-w-none"
            elapsed={15}
            task="Check three connectors"
            lanes={[
              {
                id: "lead",
                name: "Lead",
                steps: [
                  { tool: "think", label: "Split the work", start: 0, end: 2.4 },
                  { tool: "write", label: "Compare", start: 11.6, end: 15 },
                ],
              },
              {
                id: "fs",
                name: "Filesystem",
                steps: [{ tool: "read", label: "Tools", start: 2.4, end: 7.2, result: "Files in the chosen folder only" }],
              },
              { id: "git", name: "Git", steps: [{ tool: "read", label: "Tools", start: 2.4, end: 8.9, result: "History, status, diff" }] },
              {
                id: "gh",
                name: "GitHub",
                steps: [{ tool: "search", label: "Tools", start: 2.4, end: 11.6, result: "Issues, pull requests" }],
              },
            ]}
            answer=""
          />
        </div>
        <Rich
          text={
            "Use **Filesystem**. It's the only one of the three that reads your working files, and it can't leave the folder you pick.\n\n- **Git** adds history and diffs, so it's worth having on too.\n- **GitHub** works on the copy online. Turn it on when you need issues or pull requests."
          }
        />
      </div>
    );
  if (turn.script === "timer")
    return (
      <div className="flex flex-col gap-3">
        <div>
          <Tool name="Write" arg="pomodoro/index.html" note="96 lines" />
          <Tool name="Write" arg="pomodoro/timer.js" note="48 lines" />
          <Tool name="Bash" arg="npx vite pomodoro" note="Running in the background">
            <span>Local: http://localhost:5173/</span>
          </Tool>
        </div>
        <Rich text={TEXT.timer} />
        <div>
          <Button size="sm" icon="play" onClick={() => set({ panel: "preview" })}>
            Open the preview
          </Button>
        </div>
      </div>
    );
  if (turn.script === "new")
    return (
      <div className="flex flex-col gap-3">
        <Tool name="List" arg="." note="14 items" />
        <Rich text="This is the redesign preview, so nothing in your folder was read or changed. In the real app each step shows up here as it happens, and anything risky asks first, just above the message box." />
      </div>
    );
  const why = (
      <Rich text="Found it. `save_cookie` encrypts the file, but `_after_load` reads it back as plain text. The cookie name never matches, so the app gives up without saying anything." />
    ),
    th = (
      <Thought
        secs={6}
        steps={[
          "The app saves a session, then can't find it later. Either it isn't written, or it's read the wrong way.",
          "save_cookie encrypts the file. A plain text read could never match the cookie name.",
        ]}
      />
    );
  if (turn.script === "repo")
    return (
      <div className="flex flex-col gap-3">
        {th}
        <div>
          <Tool name="Clone" arg="PlayzAe/arena.ai-desktop" note="Into a private copy" />
          <Tool name="Read" arg="arena/engine.py" note="908 lines" />
        </div>
        {why}
        <div>
          <Diff />
          <Tool name="Edit" arg="tests/test_login_flow.py" note={<span className="text-laurel">+4</span>}>
            <D t="+" c="def test_saved_session_is_decrypted_before_import(engine):" />
          </Tool>
          <Tool name="Push" arg="arena/saved-sign-in" note="2 commits" />
        </div>
        <RepoCard />
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      {th}
      <div>
        <Tool name="Read" arg="arena/engine.py" note="908 lines" />
        <Tool name="Search" arg="COOKIE_FILE" note="24 matches in 7 files" />
      </div>
      {why}
      <div>
        <Diff />
        <Tool name="Edit" arg="tests/test_login_flow.py" note={<span className="text-laurel">+4</span>}>
          <D t="+" c="def test_saved_session_is_decrypted_before_import(engine):" />
        </Tool>
        {step !== 0 && (
          <Tool
            name="Bash"
            arg="pytest tests/test_login_flow.py -q"
            state={step === 1 ? "running" : step < 0 ? "denied" : "done"}
            note={step === 1 ? "Running" : step < 0 ? "Not run" : "1.9s"}
          />
        )}
      </div>
      {step === 1 && <Thinking label="Running the tests" />}
      {step === 2 && (
        <>
          <div className="kk">
            <AITestResults
              className="max-w-none"
              command="pytest -q"
              suites={[
                {
                  id: "l",
                  name: "tests/test_login_flow.py",
                  duration: 1900,
                  tests: [
                    ...Array(7)
                      .fill(0)
                      .map((_, i) => ({ name: `existing sign-in test ${i + 1}`, status: "pass" as const })),
                    { name: "saved session is decrypted before import", status: "pass" as const },
                  ],
                },
              ]}
            />
          </div>
          <Rich text="Fixed, and all 8 sign-in tests pass. People who already have a saved session will be signed in the next time they open the app." />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => set({ panel: "changes" })}>
              Review 2 files
            </Button>
            <Button
              size="sm"
              kind="quiet"
              icon="undo"
              onClick={() => toast("Both files put back.", "Bring them back", () => toast("Both files restored."))}
            >
              Put the files back
            </Button>
          </div>
        </>
      )}
      {step < 0 && (
        <Rich text="I haven't run anything. Both edits are in place, and you can run the tests yourself with `pytest tests/test_login_flow.py -q`." />
      )}
    </div>
  );
}

/* The marks at the right edge: one for each message you sent. Click one, or hold and slide, to move through a long chat. */
function Dial({ turns, box }: any) {
  const [at, setAt] = useState(0),
    [over, setOver] = useState<number | null>(null),
    rail = useRef<HTMLDivElement>(null),
    row = (i: number) => box.current?.querySelector(`[data-turn="${i}"]`) as HTMLElement | null,
    list = turns
      .map((t: any, i: number) => ({ i, q: t.q, a: textOf(t.lanes?.m) || textOf(t.lanes?.a) || t.a?.text || "" }))
      .filter((t: any) => t.q);
  useEffect(() => {
    const e = box.current;
    if (!e) return;
    const see = () => {
      const mid = e.getBoundingClientRect().top + e.clientHeight * 0.35;
      setAt(list.reduce((k: number, t: any) => ((row(t.i)?.getBoundingClientRect().top ?? Infinity) <= mid ? t.i : k), list[0]?.i ?? 0));
    };
    see();
    e.addEventListener("scroll", see, { passive: true });
    return () => e.removeEventListener("scroll", see);
  }, [turns.length]);
  if (list.length < 2) return null;
  const to = (i: number, smooth = true) => row(i)?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" }),
    slide = (y: number) => {
      const r = rail.current!.getBoundingClientRect(),
        t = list[Math.max(0, Math.min(list.length - 1, Math.floor(((y - r.top) / r.height) * list.length)))];
      setOver(t.i);
      to(t.i, false);
    },
    tip = list.find((t: any) => t.i === over);
  return (
    <nav
      aria-label="Messages in this chat"
      className="absolute right-3 top-1/2 z-20 -translate-y-1/2 @max-[520px]/app:hidden"
      onPointerLeave={() => setOver(null)}
    >
      <div
        ref={rail}
        className="flex max-h-[60vh] touch-none flex-col items-end"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => e.buttons === 1 && slide(e.clientY)}
        onPointerUp={(e) => slide(e.clientY)}
      >
        {list.map((t: any) => (
          <button
            key={t.i}
            type="button"
            aria-label={`Go to: ${t.q.slice(0, 80)}`}
            aria-current={at === t.i || undefined}
            onPointerEnter={() => setOver(t.i)}
            onFocus={() => setOver(t.i)}
            onBlur={() => setOver(null)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), to(t.i))}
            className="group/tick flex h-3 min-h-1 w-7 shrink cursor-pointer items-center justify-end"
          >
            <span
              className={cn(
                "h-0.5 rounded-full transition-[width,background-color] duration-150",
                at === t.i ? "w-5 bg-[var(--accent)]" : "w-2.5 bg-line-strong group-hover/tick:w-5 group-hover/tick:bg-soft",
              )}
            />
          </button>
        ))}
      </div>
      {tip && (
        <div className="pointer-events-none absolute right-9 top-1/2 w-64 -translate-y-1/2 rounded-lg border border-line bg-s2 p-3 shadow-lg">
          <p className="truncate font-semibold">{tip.q}</p>
          {tip.a && <p className="mt-0.5 line-clamp-2 text-[12px] text-mute">{tip.a.replace(/[#*`>|_]/g, "").slice(0, 160)}</p>}
        </div>
      )}
    </nav>
  );
}
export function Chat() {
  const { s, set, chat, patchTurn, patchChat, toast, E } = useApp(),
    T = chat.turns,
    last = T[T.length - 1],
    wide = last && (["lanes", "image", "merge", "code"].includes(last.kind) || (last.kind === "real" && !!last.lanes.b)),
    box = useRef<HTMLDivElement>(null),
    inside = useRef<HTMLDivElement>(null),
    bits = useRef<any>({});
  /* A chat opens on its newest message and stays there while an answer grows, until you scroll up to read. */
  const follow = useRef(true),
    was = useRef(0),
    [far, setFar] = useState(false),
    down = () => box.current && (box.current.scrollTop = box.current.scrollHeight);
  useLayoutEffect(() => {
    bits.current = {};
    follow.current = true;
    down();
  }, [chat.id, chat.loaded, T.length, last?.take]);
  useEffect(() => {
    const o = new ResizeObserver(() => follow.current && down());
    if (inside.current) o.observe(inside.current);
    if (box.current) o.observe(box.current);
    return () => o.disconnect();
  }, [chat.id]);
  const moved = () => {
    const e = box.current!,
      gap = e.scrollHeight - e.scrollTop - e.clientHeight;
    // Only a move upwards is a person reading back. Growing text moves the end away too, and must not count.
    if (e.scrollTop < was.current - 2) follow.current = gap < 60;
    else if (gap < 60) follow.current = true;
    was.current = e.scrollTop;
    setFar(gap > 600);
  };
  useEffect(() => {
    if (last?.kind === "agent" && last.step === 1) {
      const t = setTimeout(() => patchTurn(chat.id, { step: 2 }, null), 2300);
      return () => clearTimeout(t);
    }
  }, [last?.step, chat.id]);
  useEffect(() => {
    if (!chat.stop) return;
    patchChat(chat.id, { stop: false });
    if (E) return void E.stop(chat.id);
    patchTurn(
      chat.id,
      last.kind === "agent" ? { step: -1 } : { live: false, stopped: true, ...(last.kind === "merge" && { stage: 2 }) },
      null,
    );
  }, [chat.stop]);
  const done = (k: string) => {
    const d = bits.current;
    d[k] = 1;
    if (last.kind === "single") patchTurn(chat.id, { live: false }, null);
    if ((last.kind === "lanes" || last.kind === "code") && d.a && d.b) patchTurn(chat.id, { live: false }, "vote");
    if (last.kind === "merge") {
      if (k === "m") patchTurn(chat.id, { live: false, stage: 2 }, null);
      else if (d.a && d.b) patchTurn(chat.id, { stage: 1 }, "running");
    }
  };
  const vote = (v: string) => {
    if (E) return void E.vote(chat.id, v);
    patchTurn(chat.id, { vote: v }, null);
    toast(last.named ? "Vote saved." : "Vote counted. Models are revealed.");
  };
  const again = () => E.again(chat);
  const retry = () => patchTurn(chat.id, { error: undefined, stopped: false, live: true, fresh: true, take: Date.now() }, "running");
  const ask = E && (s.asking.find((p: any) => String(p.chat_id) === chat.id) || null),
    question = E && s.questions.find((p: any) => String(p.chat_id) === chat.id);
  const dock = ask
    ? "approve"
    : question
      ? "question"
      : last?.kind === "real"
        ? chat.state === "vote" && !last.vote
          ? "vote"
          : null
        : !last || last.error || last.stopped
          ? null
          : last.kind === "agent" && last.script === "auth" && last.step === 0
            ? "ask"
            : ["lanes", "image", "code"].includes(last.kind) && !last.live && !last.vote
              ? "vote"
              : last.kind === "code" && !last.kept && (last.vote === "a" || last.vote === "b")
                ? "keep"
                : chat.agentOn === "cloud" && last.step === 2 && last.files && !chat.rated
                  ? "task"
                  : null;
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="relative flex min-h-0 flex-1 flex-col">
        {T.length > 2 && <Dial turns={T} box={box} />}
        {far && (
          <IconButton
            icon="arrow-down"
            label="Go to the newest message"
            onClick={() => {
              follow.current = true;
              box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
            }}
            className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 border border-line bg-s2 shadow-md"
          />
        )}
        <div ref={box} onScroll={moved} className={cn("@container min-h-0 flex-1 overflow-y-auto rounded-[10px]", !wide && "bg-s1")}>
          <div
            ref={inside}
            className={cn("mx-auto flex min-h-full flex-col", wide ? "gap-3" : "max-w-[760px] gap-6 px-4 py-6 @min-[560px]:px-5")}
          >
            {E && chat.real && !chat.loaded && !T.length && (
              <p role="status" className="m-auto flex items-center gap-3 text-mute">
                <Mark size={22} state="thinking" /> Opening the chat
              </p>
            )}
            {T.map((t: any, i: number) => {
              const big = i === T.length - 1,
                txt = t.a?.text || t.m?.text || textOf(t.lanes?.m) || textOf(t.lanes?.a) || "";
              return (
                <div
                  key={i}
                  data-turn={i}
                  className={cn("group/turn flex min-w-0 flex-col", wide ? "gap-2" : "gap-3", big && wide && "flex-1")}
                >
                  <div className={cn("flex flex-col gap-1", wide && "px-1 pt-1")}>
                    {t.att?.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {t.att.map((f: any) => (
                          <Attachment key={f.name} f={f} />
                        ))}
                      </div>
                    )}
                    <div className="ml-auto w-fit max-w-[85%] rounded-[10px] bg-s3 px-4 py-2.5">
                      {t.quote && <p className="mb-1.5 line-clamp-2 border-b border-line pb-1.5 text-[12px] text-mute">{t.quote}</p>}
                      <p className="msg text-pretty">
                        {t.skills?.length > 0 && (
                          <span className="mr-2 font-mono text-[.86em] text-mute">{t.skills.map((k: string) => "/" + k).join(" ")}</span>
                        )}
                        {t.q}
                      </p>
                    </div>
                    <Acts i={i} me text={t.q} last={big} />
                  </div>
                  {t.kind === "real" || t.kind === "divider" ? (
                    <>
                      <RealTurn t={t} big={big} onRetry={again} />
                      {!t.live && txt && <Acts i={i} text={txt} last={big} />}
                    </>
                  ) : t.error ? (
                    <Trouble t={t} onRetry={retry} />
                  ) : (
                    <>
                      {t.kind === "single" && (
                        <article aria-label="Answer" className="min-w-0">
                          <div className="mb-2 flex items-center gap-2 font-mono text-[12px] text-mute">
                            <ModelIcon n={t.a.model} size={14} />
                            {t.a.model}
                          </div>
                          <Answer key={t.take} ans={t.a} live={t.live} stopped={t.stopped} cps={300} onDone={() => done("a")} />
                        </article>
                      )}
                      {t.kind === "lanes" && (
                        <Duo
                          key={t.take}
                          big={big}
                          a={<Lane lane="A" turn={t} onDone={done} />}
                          b={<Lane lane="B" turn={t} onDone={done} />}
                        />
                      )}
                      {t.kind === "code" && (
                        <Duo
                          key={t.take}
                          big={big}
                          a={<CodeLane lane="A" turn={t} onDone={done} />}
                          b={<CodeLane lane="B" turn={t} onDone={done} />}
                        />
                      )}
                      {t.kind === "image" && <ImageTurn turn={t} />}
                      {t.kind === "merge" && <MergeTurn key={t.take} turn={t} onDone={done} />}
                      {t.kind === "agent" && (
                        <article aria-label="Agent" className="min-w-0">
                          <AgentTurn turn={t} />
                        </article>
                      )}
                      {!t.live && (
                        <div
                          className={cn(
                            "flex flex-wrap items-center gap-2",
                            wide && "px-1.5",
                            t.kind === "merge" && "mx-auto w-full max-w-[980px]",
                            t.kind === "image" && "mx-auto w-full max-w-[860px]",
                          )}
                        >
                          <Acts i={i} text={txt} last={big} />
                          {big && t.vote && t.kind !== "code" && t.kind !== "image" && (
                            <Button
                              size="sm"
                              className="max-w-full"
                              onClick={() => {
                                const w = t.vote === "b" ? t.b.model : t.a.model;
                                set({ mode: "direct", a: w });
                                toast(`Continuing with ${w}.`);
                              }}
                            >
                              <span className="truncate">Continue with {t.vote === "b" ? t.b.model : t.a.model}</span>
                            </Button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
            {E && chat.agentOn === "cloud" && last && !last.live && pullOf(chat) && <PullCard key={"pr" + chat.id} pr={pullOf(chat)} />}
            {E && chat.source === "arena" && chat.type === "code" && chat.arena && last && !last.live && !last.error && (
              <Project key={chat.id} />
            )}
            {(chat.cut || chat.filesBack > 0) && (
              <div className="mx-auto flex w-full max-w-[720px] flex-wrap items-center gap-3 rounded-lg border border-dashed border-line-strong/60 px-4 py-3">
                <Icon name="rewind" className="text-mute" />
                <p className="min-w-0 flex-1 text-soft">
                  {chat.filesBack
                    ? `${chat.filesBack} files put back. The chat stayed as it was.`
                    : `Rewound ${chat.cut.turns.length === 1 ? "1 message" : chat.cut.turns.length + " messages"}${chat.cut.files ? ` and put ${chat.cut.files} files back` : ". Your files weren't touched"}.`}
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    patchChat(chat.id, chat.cut ? { turns: chat.cut.was.turns, state: chat.cut.was.state, cut: null } : { filesBack: 0 });
                    set({ draft: null });
                    toast("Everything is back.");
                  }}
                >
                  Bring it back
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="shrink-0 px-1 pb-1">
        <Dock id={dock}>
          {dock === "approve" ? (
            <Approve key={ask.id} p={ask} />
          ) : dock === "question" ? (
            <Question key={question.id} p={question} />
          ) : dock === "vote" ? (
            <VoteDock key={chat.id + T.length} onVote={vote} />
          ) : dock === "ask" ? (
            <AskDock onRespond={(ok: boolean) => patchTurn(chat.id, { step: ok ? 1 : -1 }, ok ? "running" : null)} />
          ) : dock === "keep" ? (
            <KeepDock
              vote={last.vote}
              onKeep={(k: string) => {
                patchTurn(chat.id, { kept: k }, null);
                toast(k === "both" ? "Both folders kept." : `${k}'s version is now ${chat.folder || "your project"}.`);
              }}
            />
          ) : dock === "task" ? (
            <TaskDock
              onRate={(v: string) => {
                patchChat(chat.id, { rated: v });
                if (v === "yes" || v === "no") toast("Thanks. arena.ai uses this to rank agents.");
              }}
            />
          ) : null}
        </Dock>
        <Composer key={chat.id} />
      </div>
    </div>
  );
}
