import React, { useEffect, useRef, useState } from "react";
import { Code, Button, cn, Dialog, Icon, IconButton, inputCls, Mark, Picture, Rich, Switch, useApp } from "./ui";
import { mediaLink, pageLink } from "./api";
import { EDITS, prose, sortCookies } from "./turns";
import { LaneTag, ModelIcon } from "./composer";
import { Limited } from "./limit";

/* ---------- Answers that come from the engine ---------- */
/* Steps in plain words. The model's own tool names mean little to most people. */
const DOES: [RegExp, string, string, string][] = [
  [/^(read_files?|view|read)$/i, "Read", "read", "file"],
  [/^(list_files|ls|tree|glob|search|grep|find.*)$/i, "Looked in", "searched", "place"],
  [/^generate_image$/i, "Drew", "drew", "picture"],
  [EDITS, "Wrote", "wrote", "file"],
  [/^(run_cmd|bash|shell|run_command|exec.*)$/i, "Ran", "ran", "command"],
  [/^stop_cmd$/i, "Stopped", "stopped", "command"],
  [/^(fetch.*|web_.*|open_url)$/i, "Fetched", "fetched", "page"],
  [/^deploy/i, "Published the site", "published the site", ""],
  [/^set_todos$/i, "Updated the plan", "updated the plan", ""],
  [/^(ask_user|propose_plan)$/i, "Asked you", "asked you", "question"],
];
const doing = (p: any) => {
  const m = String(p.tool || "").match(/^mcp__(.+?)__(.+)$/),
    d = DOES.find(([r]) => r.test(p.tool || ""));
  if (m)
    return {
      say: m[1].replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase()),
      arg: p.arg || m[2].replace(/_/g, " "),
      low: `used ${m[1]}`,
      of: "",
    };
  return d ? { say: d[1], arg: p.arg, low: d[2], of: d[3] } : { say: p.name, arg: p.arg, low: p.name, of: "" };
};
const sumUp = (ps: any[]) => {
  const n = new Map<string, [number, string]>();
  ps.forEach((p) => {
    const d = doing(p);
    n.set(d.low, [(n.get(d.low)?.[0] || 0) + 1, d.of]);
  });
  const s = [...n].map(([low, [k, of]]) => (of ? `${low} ${k} ${of}${k > 1 ? "s" : ""}` : low)).join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
function Step({ p }: any) {
  const [open, setOpen] = useState(false),
    d = doing(p),
    more = !!(p.out || p.code || p.diff);
  return (
    <div className="font-mono text-[12px]">
      <button
        type="button"
        aria-expanded={more ? open : undefined}
        onClick={() => more && setOpen(!open)}
        className={cn("flex w-full items-center gap-2.5 rounded-md py-1 text-left", more && "cursor-pointer hover:text-ink")}
      >
        <span className="grid w-4 shrink-0 place-items-center">
          {p.state === "running" ? (
            <Mark size={15} state="thinking" />
          ) : (
            <Icon name={p.state === "failed" ? "x" : "check"} size={13} className={p.state === "failed" ? "text-ember" : "text-mute"} />
          )}
        </span>
        <b className="shrink-0 font-semibold">{d.say}</b>
        <span className="min-w-0 flex-1 truncate text-soft">{d.arg}</span>
        {(p.add > 0 || p.cut > 0) && (
          <span className="shrink-0">
            <span className="text-laurel">+{p.add}</span> <span className="text-ember">−{p.cut}</span>
          </span>
        )}
        {more && <Icon name="chevron-right" size={13} className={cn("text-mute transition-transform", open && "rotate-90")} />}
      </button>
      {open && (
        <div className="mb-1 ml-[26px] flex flex-col gap-2">
          {(d.arg.length > 90 || d.arg.includes("\n")) && (
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-s0 p-3 text-ink">{d.arg}</pre>
          )}
          {p.code && (
            <div className="max-h-96 overflow-y-auto">
              <Code lang={p.file?.split(".").pop() || "py"} code={p.code} />
            </div>
          )}
          {p.out && <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-s0 p-3 text-soft">{p.out}</pre>}
          {!p.code && p.diff && <pre className="max-h-72 overflow-auto rounded-lg bg-s0 p-3 text-soft">{p.diff}</pre>}
        </div>
      )}
    </div>
  );
}
const KIND_ICON: any = { ran: "terminal", wrote: "file-code", read: "file-text", searched: "search", drew: "image", fetched: "globe" };
/* A long run of steps folds into one line once it's over. While it runs, the latest few stay in view. */
function Steps({ ps, live }: any) {
  const [open, setOpen] = useState(false),
    short = ps.length === 1,
    failed = ps.filter((p: any) => p.state === "failed").length;
  if (short) return ps.map((p: any, i: number) => <Step key={i} p={p} />);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-md py-1 text-left text-[13px] text-soft hover:text-ink"
      >
        <span className="grid w-4 shrink-0 place-items-center">
          {live ? (
            <Mark size={15} state="thinking" />
          ) : (
            <Icon name={KIND_ICON[doing(ps[0]).low] || "layers"} size={14} className="text-mute" />
          )}
        </span>
        <span className="min-w-0">
          {sumUp(ps)}
          {failed > 0 && <span className="text-ember"> ({failed} failed)</span>}
        </span>
        <Icon name="chevron-right" size={13} className={cn("shrink-0 text-mute transition-transform", open && "rotate-90")} />
      </button>
      {(open || live) && (
        <div className="ml-[7px] border-l border-line pl-4">
          {(open ? ps : ps.slice(-3)).map((p: any, i: number) => (
            <Step key={open ? i : ps.length - 3 + i} p={p} />
          ))}
        </div>
      )}
    </div>
  );
}
function Think({ v, live }: any) {
  const [open, setOpen] = useState(false),
    show = open || live;
  return (
    <div className="text-[13px]">
      <button
        type="button"
        aria-expanded={show}
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-2 rounded-md py-1 text-mute hover:text-ink"
      >
        {live ? <Mark size={16} state="thinking" /> : <Icon name="brain" size={15} />}
        {live ? "Thinking" : "Thought about it"}
        <Icon name="chevron-right" size={13} className={cn("transition-transform", show && "rotate-90")} />
      </button>
      {show && (
        <p className="ml-[7px] max-h-72 overflow-y-auto whitespace-pre-wrap border-l border-line py-1 pl-4 text-soft">
          {live ? v.slice(-900) : v}
        </p>
      )}
    </div>
  );
}
function Waiting() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const x = setInterval(() => setT((n) => n + 1), 1000);
    return () => clearInterval(x);
  }, []);
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
      <Mark size={20} state="thinking" />
      <span className="font-medium text-soft">Waiting for the model</span>
      {t > 3 && <span className="text-[12px] tabular-nums text-mute">{t} s</span>}
      {t > 14 && <span className="text-[12px] text-mute">Some models take up to a minute to start. Sending again won't speed it up.</span>}
    </div>
  );
}
export function Parts({ l }: any) {
  const { chat } = useApp(),
    end = l.parts.length - 1,
    run = (i: number) => l.parts.slice(i, i + (l.parts.slice(i).findIndex((p: any) => p.t !== "tool") + 1 || l.parts.length + 1) - 1);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {l.parts.map((p: any, i: number) => {
        if (p.t === "text") return <Rich key={i} text={prose(p.v)} />;
        if (p.t === "think") return <Think key={i} v={p.v} live={l.live && i === end} />;
        if (p.t === "tool") {
          if (l.parts[i - 1]?.t === "tool") return null; // drawn with the step before it
          const ps = run(i);
          return <Steps key={i} ps={ps} live={l.live && i + ps.length > end} />;
        }
        if (p.t === "media")
          return p.kind === "video" ? (
            <video key={i} src={mediaLink(p.url, chat?.id)} controls className="max-h-[560px] rounded-lg" />
          ) : p.kind === "audio" ? (
            <audio key={i} src={mediaLink(p.url, chat?.id)} controls />
          ) : (
            <Picture key={i} url={p.url} />
          );
        if (p.t === "sources")
          return (
            <ol key={i} className="flex flex-wrap gap-1.5 text-[12px]">
              {p.v.map((x: any, k: number) => (
                <li key={x.url}>
                  <a
                    href={x.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-7 max-w-[240px] items-center gap-1.5 rounded-md bg-s3 px-2 hover:bg-s4"
                  >
                    <span className="text-mute">{k + 1}</span>
                    <span className="truncate">{x.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          );
        if (p.t === "page" || p.t === "link")
          return (
            <a
              key={i}
              href={p.t === "page" ? pageLink(p.path) : p.url}
              target="_blank"
              rel="noreferrer"
              className="flex w-fit max-w-full items-center gap-2 rounded-md border border-line-strong/60 px-3 py-1.5 text-[12px] font-semibold hover:bg-s3"
            >
              <Icon name="play" size={14} />
              <span className="truncate">Open {p.path || p.title || "the page"}</span>
            </a>
          );
        if (p.t === "files")
          return (
            <p key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] text-soft">
              <Icon name="folder" size={14} className="text-laurel" />
              <span className="font-ui font-semibold">Saved on this PC</span>
              {p.v.slice(0, 12).map((f: string) => (
                <span key={f}>{f}</span>
              ))}
              {p.v.length > 12 && <span>and {p.v.length - 12} more</span>}
            </p>
          );
        if (p.stage && !(l.live && i === end)) return null; // where the agent is, not what it said
        return (
          <p key={i} className="text-[12px] text-mute">
            {p.v}
          </p>
        );
      })}
      {l.live && end < 0 && <Waiting />}
      {l.live && end >= 0 && l.parts[end].t === "text" && <Mark size={16} state="thinking" />}
      {l.note && <p className="text-[12px] text-ochre">{l.note}</p>}
      {l.errors.map((e: string) => (
        <p key={e} role="alert" className="flex gap-2 text-ember">
          <Icon name="alert" size={15} className="mt-0.5" />
          {e}
        </p>
      ))}
    </div>
  );
}
export function RealTurn({ t, big, onRetry }: any) {
  const [on, setOn] = useState("a"),
    { a, b, m } = t.lanes,
    seen = t.named || t.vote;
  if (t.kind === "divider") return <p className="border-y border-line-subtle py-2 text-center text-[12px] text-mute">{t.text}</p>;
  const box = (k: string, l: any) => (
    <article
      key={k}
      aria-label={`Answer ${k.toUpperCase()}`}
      className={cn(
        "min-w-0 rounded-[10px] bg-s1 px-4 pb-6 ring-1 ring-inset",
        t.vote === k ? "ring-laurel-line" : "ring-transparent",
        on !== k && "@max-[600px]:hidden",
      )}
    >
      <header className="flex h-11 items-center gap-2.5">
        <LaneTag lane={k.toUpperCase()} />
        {seen && l.model && <ModelIcon n={l.model} />}
        <span className="truncate font-mono text-[12px] font-semibold">{(seen && l.model) || `Model ${k.toUpperCase()}`}</span>
        {t.vote === k && <span className="text-[12px] font-semibold text-laurel">Your pick</span>}
      </header>
      <Parts l={l} />
    </article>
  );
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", big && b && "flex-1")}>
      {b ? (
        <>
          <div className="flex gap-1 @min-[600px]:hidden">
            {["a", "b"].map((k) => (
              <Button key={k} size="sm" kind={on === k ? "outline" : "quiet"} onClick={() => setOn(k)}>
                Answer {k.toUpperCase()}
              </Button>
            ))}
          </div>
          <div className="grid flex-1 gap-1.5 @min-[600px]:grid-cols-2">
            {box("a", a)}
            {box("b", b)}
          </div>
        </>
      ) : a && (a.parts.length || a.live || a.errors.length) ? (
        <article aria-label="Answer" className="min-w-0">
          {a.model && (
            <p className="mb-2 flex items-center gap-2 font-mono text-[12px] text-mute">
              {t.mode === "agent" && /^(Arena )?Agent$/.test(a.model) ? (
                <Mark size={18} state={a.live ? "thinking" : "idle"} />
              ) : (
                <ModelIcon n={a.model} size={14} />
              )}
              {t.mode === "agent" && a.model === "Agent" ? "Arena Agent" : a.model}
            </p>
          )}
          <Parts l={a} />
        </article>
      ) : null}
      {m && (m.parts.length > 0 || m.live) && (
        <article aria-label="Merged answer" className="min-w-0 rounded-[10px] bg-s1 px-5 py-5">
          <p className="mb-3 font-semibold">Merged</p>
          <Parts l={m} />
        </article>
      )}
      {t.stopped && <p className="text-[12px] text-mute">You stopped this one.</p>}
      {t.error &&
        (t.error.limit && t.error.known ? (
          <Limited q={t.q} onSend={onRetry} />
        ) : (
          <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-ember-line bg-ember-subtle p-4">
            <Mark size={28} state="error" />
            <div className="min-w-0 flex-1 basis-56">
              <p className="font-semibold">{t.error.limit ? "arena.ai asked you to slow down" : t.error.t}</p>
              <p className="text-[12px] text-soft">
                {t.error.limit
                  ? `${t.error.said} It didn't say how long. Give it a few minutes, and keep to one chat at a time.`
                  : t.error.d}
              </p>
            </div>
            <Button size="sm" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ))}
    </div>
  );
}

/* ---------- The engine is waiting for an answer from you ---------- */
export function Approve({ p }: any) {
  const { E } = useApp(),
    [always, setAlways] = useState(false);
  return (
    <div className="rounded-xl border border-ochre-line bg-s2 p-4">
      <div className="flex items-start gap-3.5">
        <Mark size={26} state="ask" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">{p.title || (p.command ? "Can I run this?" : "Can I do this?")}</p>
          {p.description && <p className="text-soft">{p.description}</p>}
          {(p.command || p.path) && (
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-s0 px-3 py-2 font-mono text-[12px]">
              {p.command || p.path}
            </pre>
          )}
          {p.diff && (
            <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-s0 px-3 py-2 font-mono text-[12px] text-soft">{String(p.diff)}</pre>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-[12px] text-mute">
          <Switch on={always} onChange={setAlways} label="Allow this kind of action until I close the app" />
          Allow this kind until I close the app
        </label>
        <span className="flex-1" />
        <Button kind="quiet" onClick={() => E.decide(p, "deny")}>
          Not now
        </Button>
        <Button kind="primary" onClick={() => E.decide(p, always ? "always" : "allow")}>
          Allow
        </Button>
      </div>
    </div>
  );
}
export function Question({ p }: any) {
  const { E } = useApp(),
    [v, setV] = useState("");
  return (
    <div className="rounded-xl border border-ochre-line bg-s2 p-4">
      <div className="flex items-start gap-3.5">
        <Mark size={26} state="ask" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{p.question}</p>
          {p.plan && (
            <div className="mt-2 max-h-64 overflow-auto">
              <Rich text={String(p.plan)} />
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {(p.options || []).map((o: any) => (
              <Button key={String(o)} size="sm" onClick={() => E.answer(p, String(o))}>
                {String(o)}
              </Button>
            ))}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (v.trim()) E.answer(p, v.trim());
            }}
          >
            <input
              aria-label="Your answer"
              value={v}
              onChange={(e) => setV(e.target.value)}
              placeholder="Or type your own answer"
              className={cn(inputCls, "h-8")}
            />
            <Button type="submit" size="sm" disabled={!v.trim()}>
              Answer
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
/* arena.ai sometimes wants to know there's a person here. The person answers it, on arena.ai's own page. */
export function HumanCheck() {
  const { E, set } = useApp();
  return (
    <Dialog label="arena.ai wants a quick check" width={420}>
      <div className="flex flex-col gap-4 p-6">
        <Mark size={36} state="ask" />
        <div>
          <h2 className="font-display text-[22px] leading-7">arena.ai wants a quick check</h2>
          <p className="mt-1 text-pretty text-soft">
            It's making sure a person is here. Tick the box in the arena.ai window and your message goes out by itself.
          </p>
          <p className="mt-2 text-[12px] text-mute">
            It shows up more often when many chats are sent close together, so try one at a time.
          </p>
        </div>
        <div className="flex gap-2">
          <Button kind="primary" data-autofocus onClick={() => E.showArena()}>
            Show the window
          </Button>
          <Button
            kind="quiet"
            onClick={() => {
              E.hideArena();
              set({ challenge: null });
            }}
          >
            Cancel
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/* ---------- Sign in ---------- */
const Key = ({ children }: any) => (
  <kbd className="rounded-[4px] border border-line bg-s1 px-1.5 font-ui text-[11px] text-ink">{children}</kbd>
);
export function RealSignIn({ onClose }: any) {
  const { s, E, toast } = useApp(),
    back = useRef(s.signedIn && s.accounts?.find((a: any) => a.current)?.id), // who to return to if this is called off
    [view, setView] = useState("start"),
    [err, setErr] = useState(""),
    [hint, setHint] = useState(""),
    [got, setGot] = useState<any>(null),
    [busy, setBusy] = useState(false),
    raw = useRef(""),
    done = useRef(false);
  const inside = async () => {
    done.current = true;
    raw.current = "";
    await E.status(true).catch(() => {});
    E.chats().catch(() => {});
    E.models(true).catch(() => {});
    toast("You're signed in to arena.ai.");
    onClose();
  };
  useEffect(() => {
    if (view !== "wait") return;
    let off = false,
      t: any;
    const ask = async () => {
      try {
        const r = await E.loginPoll();
        if (off) return;
        if (r.ok) return inside();
        if (r.done) {
          setErr(r.error || "The window was closed before sign-in finished.");
          return setView("start");
        }
        setHint(r.hint || "");
      } catch (e: any) {
        if (!off) setHint(e.message);
      }
      if (!off) t = setTimeout(ask, 1600);
    };
    E.login(!!back.current)
      .then(() => {
        t = setTimeout(ask, 1500);
      })
      .catch((e: any) => {
        setErr(e.message);
        setView("start");
      });
    return () => {
      off = true;
      clearTimeout(t);
      if (done.current) return;
      E.hideArena();
      if (back.current) E.switchTo(back.current).catch((e: any) => toast(e.message));
    };
  }, [view]);
  const paste = (e: any) => {
    e.preventDefault();
    raw.current = e.clipboardData.getData("text");
    setErr("");
    setGot(sortCookies(raw.current));
  };
  const use = async () => {
    setBusy(true);
    try {
      await E.paste(raw.current);
      await inside();
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return (
    <Dialog label="Sign in to arena.ai" onClose={onClose} width={460}>
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between">
          <Mark size={36} play state={view === "wait" ? "thinking" : "idle"} />
          <IconButton icon="x" label="Close" onClick={onClose} className="-mr-2 -mt-2" />
        </div>
        {view === "start" && (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Sign in to arena.ai</h2>
              <p className="mt-1 text-soft">
                A window opens with arena.ai's own page. Sign in there the way you always do. This app never sees your password.
              </p>
            </div>
            {err && (
              <p role="alert" className="text-ember">
                {err}
              </p>
            )}
            <div className="flex flex-col gap-2">
              <Button
                kind="primary"
                size="lg"
                data-autofocus
                onClick={() => {
                  setErr("");
                  setView("wait");
                }}
              >
                Sign in with a window
              </Button>
              <Button
                size="lg"
                onClick={() => {
                  setErr("");
                  setView("paste");
                }}
              >
                The window doesn't work for me
              </Button>
            </div>
            <p className="text-[12px] text-mute">No account? Your own keys and models on this PC work without one.</p>
          </>
        )}
        {view === "wait" && (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Finish in the arena.ai window</h2>
              <p className="mt-1 text-soft">It closes by itself once you're in.</p>
              {hint && <p className="mt-2 text-[12px] text-mute">{hint}</p>}
            </div>
            <div className="flex gap-2">
              <Button onClick={() => E.showArena()}>I can't see it</Button>
              <Button kind="quiet" onClick={() => setView("start")}>
                Cancel
              </Button>
            </div>
          </>
        )}
        {view === "paste" && (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Bring your sign-in from your browser</h2>
              <p className="mt-1 text-soft">
                Your browser keeps a small note that says you're signed in. You copy it over once. It takes about a minute in Chrome, Edge
                or Brave.
              </p>
            </div>
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-soft marker:text-mute">
              <li>Open arena.ai in your browser and sign in. Wait until you see your chats.</li>
              <li>
                Press <Key>F12</Key>. A panel opens. Click <b>Application</b> at the top of it. If you can't see it, click <b>»</b> first.
              </li>
              <li>
                On the left, open <b>Cookies</b> and click <b>https://arena.ai</b>. A long list appears.
              </li>
              <li>
                Click any row, press <Key>Ctrl</Key> <Key>A</Key> to pick them all, then <Key>Ctrl</Key> <Key>C</Key>. Yes, all of them. The
                app sorts it out.
              </li>
              <li>
                Click the box below and press <Key>Ctrl</Key> <Key>V</Key>.
              </li>
            </ol>
            {got ? (
              <div
                className={cn(
                  "rounded-lg border p-3",
                  got.keep ? "border-laurel-line bg-laurel-subtle" : "border-ochre-line bg-ochre-subtle",
                )}
              >
                <p className="font-semibold">
                  {got.keep ? "Found your arena.ai sign-in" : got.early ? "Copied a moment too early" : "No arena.ai sign-in in there"}
                </p>
                <p className="text-[12px] text-soft">
                  {got.keep
                    ? `Keeping ${got.keep} of ${got.all}. The other ${got.drop} belong to other sites and are thrown away.`
                    : got.early
                      ? "arena.ai hadn't finished signing you in. Refresh its page, check that you see your chats, then copy again."
                      : "Check that you clicked https://arena.ai under Cookies, then copy the whole list again."}
                </p>
                <Button
                  size="sm"
                  kind="quiet"
                  className="-ml-2.5 mt-1"
                  onClick={() => {
                    raw.current = "";
                    setGot(null);
                  }}
                >
                  Paste again
                </Button>
              </div>
            ) : (
              <input
                data-autofocus
                readOnly
                aria-label="Paste your cookies here"
                onPaste={paste}
                placeholder="Click here, then press Ctrl V"
                className={cn(inputCls, "h-12 cursor-text text-center")}
              />
            )}
            <p className="flex gap-2 text-[12px] text-mute">
              <Icon name="lock" size={14} className="mt-0.5" />
              This list works like a password. Paste it only here, never in a chat or to another person. It's stored encrypted on this PC.
            </p>
            {err && (
              <p role="alert" className="text-ember">
                {err}
              </p>
            )}
            <div className="flex gap-2">
              <Button kind="primary" disabled={!got?.keep || busy} onClick={use}>
                {busy ? "Checking with arena.ai" : "Sign in"}
              </Button>
              <Button kind="quiet" onClick={() => setView("start")}>
                Back
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
export const Starting = () => (
  <div data-theme="dark" className="arena grid h-screen place-items-center !bg-[#121210]" style={{ "--accent": "#8ccf9b" } as any}>
    <div className="flex flex-col items-center gap-4">
      <Mark size={72} state="thinking" />
      <p className="text-mute">Starting the engine</p>
    </div>
  </div>
);
export const Broken = ({ why }: any) => (
  <div data-theme="dark" className="arena grid h-screen place-items-center !bg-[#121210] p-6" style={{ "--accent": "#8ccf9b" } as any}>
    <div className="flex max-w-md flex-col items-center gap-3 text-center">
      <Mark size={56} state="error" />
      <h1 className="text-[18px] font-semibold">The engine didn't start</h1>
      <p className="text-soft">Your chats are safe. Try again, and if it keeps happening, send this line with your report.</p>
      <code className="w-full rounded-lg bg-s2 p-3 text-left font-mono text-[12px] text-soft">{why}</code>
      <Button kind="primary" onClick={() => (window as any).desktop?.retry?.()}>
        Try again
      </Button>
    </div>
  </div>
);
