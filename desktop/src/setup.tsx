import React, { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Brand, Button, cn, Dialog, EASE, Field, Icon, IconButton, inputCls, LogoCtx, Mark, Switch, useApp, Wordmark } from "./ui";
import { dirOf, MARKS, markOf } from "./marks";
import { inRepo, REPOS, SOURCES } from "./data";
import { accentOf, modeOf, themeVars } from "./themes";

/* Progress fills the letter from the feet up, and the crossbar rides on the level. The other logos close their gap instead. */
export function MarkProgress({ value, size = 104, done }: any) {
  const kind = markOf(useContext(LogoCtx)),
    m = MARKS[kind],
    v = Math.min(1, Math.max(0, value)),
    id = useId(),
    dir = dirOf(m),
    gap = (1 - v) * 15;
  const bar = {
    role: "progressbar",
    "aria-valuenow": Math.round(v * 100),
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-label": "Progress",
    viewBox: "0 0 32 32",
    width: size,
    height: size,
    className: "overflow-visible",
  } as any;
  if (m.under)
    return (
      <svg {...bar}>
        <clipPath id={id}>
          <motion.rect
            x="0"
            width="32"
            height="32"
            initial={false}
            animate={{ y: done ? 0 : 28 - 25.5 * v }}
            transition={{ duration: 0.4, ease: EASE }}
          />
        </clipPath>
        <clipPath id={id + "in"}>
          <path d={m.inside} />
        </clipPath>
        <g clipPath={`url(#${id}in)`}>
          <motion.path
            d={m.b}
            fill="var(--accent)"
            initial={false}
            animate={done ? { y: [-4.4, 2.2, -0.8, 0] } : { y: 4.6 - 9 * v }}
            transition={{ duration: done ? 0.55 : 0.4, ease: EASE }}
          />
        </g>
        <path d={m.a} fill="var(--s4)" />
        <path d={m.a} fill="currentColor" clipPath={`url(#${id})`} />
      </svg>
    );
  return (
    <svg {...bar}>
      {[m.a, m.b].map((d, i) => (
        <motion.path
          key={i}
          d={d}
          fillRule={m.rule}
          fill={i ? "var(--accent)" : "currentColor"}
          initial={false}
          animate={
            done
              ? { x: [dir[i][0] * 3, -dir[i][0] * 1.6, 0], y: [dir[i][1] * 3, -dir[i][1] * 1.6, 0] }
              : { x: dir[i][0] * gap, y: dir[i][1] * gap }
          }
          transition={{ duration: done ? 0.5 : 0.4, ease: EASE }}
        />
      ))}
    </svg>
  );
}

/* The opening. One stroke writes the A, the crossbar drops in and the window jolts, the name follows, then it all closes onto the logo in the corner.
   The app loads underneath, so it costs no waiting. */
const STEPS = ["Starting the engine", "Opening your chats", "Checking models on this PC", "Ready"];
const HIT = 0.72;
function Opening({ kind, quick }: any) {
  const m = MARKS[kind],
    id = useId(),
    dir = dirOf(m);
  if (m.under)
    return (
      <svg aria-hidden="true" viewBox="0 0 32 32" width="124" height="124" className="overflow-visible">
        <mask id={id}>
          <motion.path
            d={m.pen}
            fill="none"
            stroke="#fff"
            strokeWidth="9.500"
            initial={{ pathLength: quick ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.58, ease: [0.6, 0, 0.3, 1] }}
          />
        </mask>
        <motion.path
          d={m.b}
          fill="var(--accent)"
          initial={quick ? false : { y: -30, opacity: 0, scaleX: 0.4 }}
          animate={{ y: [-30, 2.4, -1.2, 0], opacity: 1, scaleX: 1 }}
          transition={{ delay: quick ? 0 : 0.5, duration: 0.5, times: [0, 0.45, 0.72, 1], ease: "easeOut" }}
        />
        <motion.path
          d={m.a}
          fill="currentColor"
          mask={`url(#${id})`}
          animate={quick ? undefined : { scaleY: [1, 1, 0.94, 1.02, 1] }}
          transition={{ delay: 0.5, duration: 0.6, times: [0, 0.3, 0.45, 0.7, 1] }}
          style={{ transformOrigin: "16px 28px" }}
        />
      </svg>
    );
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" width="116" height="116" className="overflow-visible">
      {[m.a, m.b].map((d, k) => (
        <motion.path
          key={k}
          d={d}
          fillRule={m.rule}
          fill={k ? "var(--accent)" : "currentColor"}
          initial={quick ? false : { x: dir[k][0] * 74, y: dir[k][1] * 60, opacity: 0 }}
          animate={{ x: [dir[k][0] * 74, -dir[k][0] * 2.2, 0], y: [dir[k][1] * 60, -dir[k][1] * 2.2, 0], opacity: 1 }}
          transition={{ duration: 1, times: [0, 0.72, 1], ease: ["easeIn", "easeOut"] as any }}
        />
      ))}
    </svg>
  );
}
export function Launch({ onDone }: any) {
  const kind = markOf(useContext(LogoCtx)),
    [i, setI] = useState(0),
    [out, setOut] = useState(false),
    fin = useRef(onDone);
  fin.current = onDone;
  const quick = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const sparks = useMemo(
    () =>
      Array.from({ length: 14 }, (_, k) => {
        const a = (k / 14) * Math.PI * 2 + (k % 3) * 0.3,
          r = 110 + ((k * 37) % 80);
        return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.72, s: 3 + ((k * 7) % 5) };
      }),
    [],
  );
  useEffect(() => {
    const t = setTimeout(() => (i < 3 ? setI(i + 1) : setOut(true)), quick ? 90 : [1150, 480, 520, 560][i]);
    return () => clearTimeout(t);
  }, [i]);
  useEffect(() => {
    if (!out) return;
    const t = setTimeout(() => fin.current(), quick ? 120 : 640);
    return () => clearTimeout(t);
  }, [out]);
  return (
    <motion.button
      type="button"
      aria-label="Skip the opening"
      onClick={() => setOut(true)}
      initial={{ clipPath: "circle(150% at 28px 22px)" }}
      animate={{ clipPath: out ? "circle(0px at 28px 22px)" : "circle(150% at 28px 22px)" }}
      transition={{ duration: out ? (quick ? 0.1 : 0.62) : 0, ease: [0.7, 0, 0.84, 0] }}
      className="absolute inset-0 z-[80] grid w-full cursor-default place-items-center overflow-hidden bg-s0 text-ink outline-none"
    >
      <motion.span
        animate={quick ? undefined : { y: [0, 7, -3, 0] }}
        transition={{ duration: 0.34, delay: HIT, times: [0, 0.3, 0.65, 1] }}
        className="relative flex flex-col items-center"
      >
        <span className="relative grid size-32 place-items-center">
          {!quick && (
            <>
              <motion.span
                className="absolute size-32 rounded-full border-2"
                style={{ borderColor: "var(--accent)" }}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 2.6, opacity: [0, 0.8, 0] }}
                transition={{ delay: HIT, duration: 0.9, ease: "easeOut" }}
              />
              {sparks.map((p, k) => (
                <motion.span
                  key={k}
                  className="absolute rounded-full"
                  style={{ width: p.s, height: p.s, background: k % 3 ? "var(--accent)" : "var(--ink)" }}
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{ x: p.x, y: p.y, opacity: [0, 1, 0], scale: [0.4, 1, 0.4] }}
                  transition={{ delay: HIT, duration: 0.8, ease: "easeOut" }}
                />
              ))}
            </>
          )}
          <Opening kind={kind} quick={quick} />
        </span>
        <span className="mt-6 flex font-display text-[clamp(30px,8vw,44px)] leading-none" aria-label="Arena Desktop">
          {"Arena Desktop".split("").map((c, k) => (
            <motion.span
              key={k}
              aria-hidden="true"
              initial={{ opacity: 0, y: quick ? 0 : 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: quick ? 0 : 0.9 + k * 0.03, duration: 0.45, ease: EASE }}
              className={cn("inline-block whitespace-pre", k < 5 ? "font-semibold" : "font-light text-soft")}
            >
              {c}
            </motion.span>
          ))}
        </span>
        <span aria-live="polite" className="relative mt-5 block h-5 w-72 max-w-full overflow-hidden text-center text-[13px] text-mute">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={i}
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="absolute inset-x-0"
            >
              {STEPS[i]}
            </motion.span>
          </AnimatePresence>
        </span>
      </motion.span>
    </motion.button>
  );
}

export function SignIn({ onClose }: any) {
  const { set, toast } = useApp();
  const [view, setView] = useState("start"),
    [text, setText] = useState(""),
    [err, setErr] = useState("");
  const finish = () => {
    set({ signedIn: true });
    toast("Signed in to arena.ai.");
    onClose();
  };
  return (
    <Dialog label="Sign in to arena.ai" onClose={onClose} width={420}>
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between">
          <Mark size={36} play state={view === "wait" ? "thinking" : "idle"} />
          <IconButton icon="x" label="Close" onClick={onClose} className="-mr-2 -mt-2" />
        </div>
        {view === "start" && (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Sign in to arena.ai</h2>
              <p className="mt-1 text-soft">You sign in on arena.ai's own page. Arena Desktop never sees your password.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Button kind="primary" size="lg" data-autofocus onClick={() => setView("wait")}>
                Open the sign-in window
              </Button>
              <Button size="lg" onClick={() => setView("paste")}>
                Use my own browser instead
              </Button>
            </div>
            <p className="text-[12px] text-mute">No account? Your own keys and local models work without one.</p>
          </>
        )}
        {view === "wait" && (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Finish in the other window</h2>
              <p className="mt-1 text-soft">This closes by itself once arena.ai says you're in.</p>
            </div>
            <div className="flex gap-2">
              <Button kind="primary" onClick={finish}>
                Pretend I signed in
              </Button>
              <Button kind="quiet" onClick={() => setView("start")}>
                Cancel
              </Button>
            </div>
          </>
        )}
        {view === "paste" && (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Use your own browser</h2>
              <p className="mt-1 text-soft">arena.ai can't send you back here on its own, so you bring the session across.</p>
            </div>
            <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-soft marker:text-mute">
              <li className="pl-1">Sign in at arena.ai in your browser.</li>
              <li className="pl-1">Copy your arena.ai cookies.</li>
              <li className="pl-1">Paste them here.</li>
            </ol>
            <Field label="Session" error={err} hint="Stored encrypted on this PC. Never share it with anyone.">
              <textarea
                data-autofocus
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setErr("");
                }}
                placeholder="arena-auth-prod-v1.0=…"
                className={cn(inputCls, "h-20 resize-none py-2 font-mono text-[12px]")}
              />
            </Field>
            <div className="flex gap-2">
              <Button
                kind="primary"
                onClick={() =>
                  /arena-auth/.test(text)
                    ? finish()
                    : setErr(text.trim() ? "That doesn't contain an arena.ai session." : "Paste the session first.")
                }
              >
                Sign in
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
export function GitHubConnect({ onClose }: any) {
  const { s, set, toast } = useApp(),
    [st, setSt] = useState(s.github ? "pick" : "ask"),
    [on, setOn] = useState<string[]>(s.gh.on),
    [q, setQ] = useState("");
  useEffect(() => {
    if (st !== "wait") return;
    const t = setTimeout(() => setSt("pick"), 1500);
    return () => clearTimeout(t);
  }, [st]);
  const list = REPOS.filter((r) => inRepo(r.n, q)),
    save = () => {
      set({ github: true, need: null, gh: { ...s.gh, on }, repo: on.includes(s.repo) ? s.repo : on[0] });
      toast(`${on.length} ${on.length === 1 ? "repository" : "repositories"} ready.`);
      onClose();
    };
  return (
    <Dialog label="GitHub" onClose={onClose} width={460}>
      <div className="flex flex-col gap-5 p-5 @min-[420px]:p-6">
        <div className="flex items-center gap-3">
          <Mark size={30} state={st === "wait" ? "thinking" : "idle"} />
          <span className="h-px w-8 bg-line-strong" />
          <Brand name="github" size={30} bare />
          <IconButton icon="x" label="Close" onClick={onClose} className="-mr-2 ml-auto" />
        </div>
        {st === "pick" ? (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-s3 p-3">
              <span className="grid size-8 place-items-center rounded-md bg-inverse font-semibold text-on-inverse">P</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{s.gh.user}</p>
                <p className="text-[12px] text-mute">Connected to arena.ai and this app</p>
              </div>
              <Button size="sm" kind="quiet" onClick={() => setSt("wait")}>
                Use another account
              </Button>
            </div>
            <div>
              <h2 className="font-display text-[22px] leading-7">Which repositories?</h2>
              <p className="mt-1 text-soft">Arena Agent only sees the ones you switch on, private ones included.</p>
            </div>
            <div>
              <input
                data-autofocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search repositories"
                placeholder="Search your repositories"
                className={cn(inputCls, "mb-1 h-9")}
              />
              <ul className="max-h-[220px] overflow-y-auto">
                {list.map((r) => (
                  <li key={r.n} className="flex h-11 items-center gap-3 border-b border-line-subtle last:border-0">
                    <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{r.n}</span>
                    {r.lock && (
                      <span className="flex items-center gap-1.5 text-[12px] text-mute">
                        <Icon name="lock" size={12} />
                        Private
                      </span>
                    )}
                    <Switch
                      on={on.includes(r.n)}
                      label={r.n}
                      onChange={(v: any) => setOn(v ? [...on, r.n] : on.filter((x) => x !== r.n))}
                    />
                  </li>
                ))}
                {!list.length && <li className="py-3 text-mute">Nothing called "{q}".</li>}
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {s.github && (
                <Button
                  kind="quiet"
                  className="-ml-3 text-ember hover:text-ember"
                  onClick={() => {
                    set({ github: false });
                    toast("GitHub disconnected.", "Undo", () => set({ github: true }));
                    onClose();
                  }}
                >
                  Disconnect
                </Button>
              )}
              <span className="flex-1" />
              <Button kind="primary" disabled={!on.length} onClick={save}>
                Use {on.length} {on.length === 1 ? "repository" : "repositories"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">{st === "wait" ? "Approve it on GitHub" : "Connect GitHub"}</h2>
              <p className="mt-1 text-soft">
                {st === "wait"
                  ? "A GitHub page opened in your browser. Sign in with the account you want, then come back here."
                  : "Arena Agent works on a private copy of your project and sends changes back as a pull request."}
              </p>
            </div>
            <ul className="flex flex-col gap-2 text-soft">
              {["Read the repositories you choose", "Push new branches", "Open pull requests"].map((x) => (
                <li key={x} className="flex items-center gap-2.5">
                  <Icon name="check" size={14} className="text-laurel" />
                  {x}
                </li>
              ))}
              <li className="flex items-center gap-2.5">
                <Icon name="x" size={14} className="text-mute" />
                It never merges or deletes anything by itself
              </li>
            </ul>
            <div className="flex justify-end gap-2">
              <Button kind="quiet" onClick={onClose}>
                Not now
              </Button>
              <Button kind="primary" data-autofocus disabled={st === "wait"} onClick={() => setSt("wait")}>
                {st === "wait" ? "Waiting for GitHub" : "Continue on GitHub"}
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
/* Brings a repository, or the branch an agent made, down to a folder the person picks. Nothing goes to Documents unless they choose it. */
export function PullDown({ repo, branch, onClose }: any) {
  const { s, set, toast } = useApp(),
    name = repo.split("/")[1],
    have = s.pulled[repo],
    [where, setWhere] = useState(have ? "have" : s.folders[0]?.at || "Desktop"),
    [keep, setKeep] = useState(true),
    [st, setSt] = useState(0);
  const steps = [
      branch ? "Getting arena/saved-sign-in" : `Getting ${s.branch}`,
      "Checking for your own edits",
      branch && have ? "Switching your folder to the branch" : "Writing the files",
    ],
    spots = [...new Set(["Desktop", ...s.folders.map((f: any) => f.at)])] as string[];
  useEffect(() => {
    if (!st) return;
    const t = setTimeout(() => {
      if (st < 4) return setSt(st + 1);
      set((o: any) => ({
        pulled: { ...o.pulled, [repo]: name },
        folder: name,
        useRepo: false,
        folders: have ? o.folders : [{ name, at: where }, ...o.folders.filter((f: any) => f.name !== name)],
      }));
      toast(`${name} is on this PC.`, "Open the folder", () => toast("The folder opens in the built app."));
      onClose();
    }, 850);
    return () => clearTimeout(t);
  }, [st]);
  return (
    <Dialog label="Copy to this PC" onClose={st ? undefined : onClose} width={460}>
      <div className="flex flex-col gap-5 p-5 @min-[420px]:p-6">
        <div>
          <h2 className="font-display text-[22px] leading-7">{have ? "Update the copy on this PC" : "Copy it to this PC"}</h2>
          <p className="mt-1 text-pretty text-soft">
            <span className="font-mono text-[12px]">{repo}</span>
            {branch ? ", on the branch the agent made. You can try it before you merge." : " is only on GitHub right now."}
          </p>
        </div>
        {st ? (
          <ol className="flex flex-col gap-2.5 py-2">
            {steps.map((x, i) => (
              <li key={x} className={cn("flex items-center gap-2.5", i + 1 > st && "text-mute")}>
                <span className="grid w-5 place-items-center">
                  {i + 1 < st ? (
                    <Icon name="check" size={14} className="text-laurel" />
                  ) : i + 1 === st ? (
                    <Mark size={18} state="thinking" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-s4" />
                  )}
                </span>
                {x}
              </li>
            ))}
          </ol>
        ) : (
          <>
            <div role="radiogroup" aria-label="Where" className="flex flex-col gap-1.5">
              {(have ? ["have"] : spots).map((x) => (
                <button
                  key={x}
                  type="button"
                  role="radio"
                  aria-checked={where === x}
                  onClick={() => setWhere(x)}
                  className={cn(
                    "flex h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-left",
                    where === x ? "border-ink bg-s3" : "border-line hover:border-line-strong",
                  )}
                >
                  <Icon name="folder" className="text-soft" />
                  <span className="min-w-0 flex-1 truncate font-mono text-[12px]">
                    {have ? `${s.folders.find((f: any) => f.name === have)?.at || "Desktop"}\\${have}` : `${x}\\${name}`}
                  </span>
                  {where === x && <Icon name="check" size={14} />}
                </button>
              ))}
              <Button
                kind="quiet"
                size="sm"
                icon="folder-plus"
                className="self-start"
                onClick={() => toast("Your system's folder picker opens in the built app.")}
              >
                Somewhere else
              </Button>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-6 border-t border-line-subtle pt-4">
              <span>
                <span className="block font-semibold">Keep it up to date</span>
                <span className="block text-[12px] text-mute">Each time the agent finishes, its changes come down too.</span>
              </span>
              <Switch on={keep} label="Keep it up to date" onChange={setKeep} />
            </label>
            <p className="flex gap-2.5 rounded-lg bg-s3 p-3 text-[12px] leading-[18px] text-soft">
              <Icon name="shield" size={15} className="mt-px text-mute" />
              If you've edited the same files, yours are kept. The agent's version stays on its own branch and you choose.
            </p>
            <div className="flex justify-end gap-2">
              <Button kind="quiet" onClick={onClose}>
                Not now
              </Button>
              <Button kind="primary" data-autofocus icon="pull" onClick={() => setSt(1)}>
                {have ? "Update" : "Copy to this PC"}
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

export function ThemeThumb({ theme, className }: any) {
  return (
    <span
      data-theme={modeOf(theme)}
      style={{ ...themeVars(theme), "--accent": accentOf(theme) } as any}
      className={cn("flex h-20 overflow-hidden rounded-md bg-s0 text-ink", className)}
    >
      <span className="flex w-1/4 flex-col gap-1.5 p-2">
        <span className="h-1.5 w-2/3 rounded-full" style={{ background: "var(--accent)" }} />
        <span className="h-1.5 rounded-full bg-s4" />
        <span className="h-1.5 rounded-full bg-s3" />
      </span>
      <span className="m-1.5 ml-0 flex flex-1 flex-col gap-1.5 rounded-md bg-s1 p-2">
        <span className="ml-auto h-2.5 w-1/2 rounded-[3px] bg-s3" />
        <span className="h-1.5 w-5/6 rounded-full" style={{ background: "var(--ink-muted)" }} />
        <span className="flex gap-1">
          <span className="h-1.5 w-1/3 rounded-full bg-lane-a" />
          <span className="h-1.5 w-1/4 rounded-full bg-lane-b" />
        </span>
        <span className="mt-auto h-3.5 rounded-[4px] border border-line bg-s2" />
      </span>
    </span>
  );
}
export function FirstRun({ onDone }: any) {
  const { s, set, setPref, E } = useApp();
  const [step, setStep] = useState(0),
    [place, setPlace] = useState("folder");
  const title = ["Where should answers come from?", "Do you have a project?", "Pick a look", "Keep it ready?"][step];
  const Pick = ({ key, on, onClick, icon, brand, t, d }: any) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex cursor-pointer items-center gap-4 rounded-lg border p-4 text-left transition-colors",
        on ? "border-ink bg-s3" : "border-line hover:bg-s2",
      )}
    >
      {brand ? <Brand name={brand} size={20} bare /> : <Icon name={icon} size={20} className="text-soft" />}
      <span className="flex-1">
        <span className="block text-[15px] font-semibold leading-[22px]">{t}</span>
        <span className="text-soft">{d}</span>
      </span>
      {on && <Icon name="check" />}
    </button>
  );
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-[70] flex flex-col overflow-y-auto overflow-x-clip bg-s1"
    >
      <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center gap-7 px-6 py-8">
        <div className="transition-transform duration-[400ms]" style={{ transform: `translateX(${(1 - step / 3) * 28}px)` }}>
          <MarkProgress value={step / 3} done={step === 3} size={60} />
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="flex min-h-[330px] flex-col gap-5"
          >
            <h1 className="font-display text-[34px] font-[350] leading-10">{title}</h1>
            {step === 0 && (
              <div className="flex flex-col gap-2">
                {["arena", "keys", "local"].map((id) =>
                  Pick({
                    key: id,
                    on: s.source === id,
                    onClick: () => set({ source: id }),
                    icon: SOURCES[id].icon,
                    t: SOURCES[id].name,
                    d: SOURCES[id].line,
                  }),
                )}
                <p className="text-[12px] text-mute">You can switch at any time. Chats from each one stay separate.</p>
              </div>
            )}
            {step === 1 && (
              <div className="flex flex-col gap-2">
                {Pick({
                  on: place === "folder",
                  onClick: () => {
                    setPlace("folder");
                    if (E) E.pick();
                    else set({ folder: s.folders[0]?.name });
                  },
                  icon: "folder",
                  t: "A folder on this PC",
                  d: (E && s.folder) || "The agent works right in your files.",
                })}
                {Pick({
                  on: place === "github",
                  onClick: () => {
                    setPlace("github");
                    set({ dialog: "github" });
                  },
                  brand: "github",
                  t: "A GitHub repository",
                  d: "Changes come back as a pull request.",
                })}
                {Pick({
                  on: place === "none",
                  onClick: () => {
                    setPlace("none");
                    set({ folder: null });
                  },
                  icon: "message",
                  t: "Neither, I just want to chat",
                  d: "It asks again only if you start something that builds files.",
                })}
              </div>
            )}
            {step === 2 && (
              <div className="grid grid-cols-2 gap-2.5 @min-[520px]/app:grid-cols-3">
                {["dark", "light", "cherry", "forest", "tokyo", "blossom"].map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={s.prefs.theme === id}
                    onClick={() => setPref("theme", id)}
                    className={cn(
                      "cursor-pointer rounded-lg border p-1.5 text-left capitalize",
                      s.prefs.theme === id ? "border-ink" : "border-line",
                    )}
                  >
                    <ThemeThumb theme={id} />
                    <span className="block px-1.5 pb-0.5 pt-1.5 font-medium">
                      {({ tokyo: "Tokyo Night", blossom: "Cherry blossom" } as any)[id] || id}
                    </span>
                  </button>
                ))}
                <p className="col-span-full text-[12px] text-mute">
                  There are 21 in Settings, and the logo and desktop icon change colour with them.
                </p>
              </div>
            )}
            {step === 3 && (
              <div className="divide-y divide-line-subtle">
                {[
                  ["login", "Open when I sign in to my computer", "Starts quietly in the tray."],
                  ["background", "Keep running when I close the window", "Automations and long answers carry on."],
                  ["discord", "Show what I'm doing on Discord", "Friends see “Building shop”, never what you write."],
                ].map(([k, t, d]) => (
                  <div key={k} className="flex items-center justify-between gap-6 py-4">
                    <div>
                      <p className="text-[15px] font-semibold">{t}</p>
                      <p className="text-soft">{d}</p>
                    </div>
                    <Switch on={!!s.prefs[k]} label={t} onChange={(v: any) => setPref(k, v)} />
                  </div>
                ))}
                <p className="pt-4 text-[12px] text-mute">
                  They're all in Settings if you change your mind. You won't see this setup again.
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="flex items-center gap-2">
          <Button kind="primary" size="lg" onClick={() => (step < 3 ? setStep(step + 1) : onDone())}>
            {step < 3 ? "Continue" : "Start using Arena Desktop"}
          </Button>
          {step > 0 && (
            <Button kind="quiet" size="lg" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {step < 3 && (
            <Button kind="quiet" size="lg" className="ml-auto" onClick={onDone}>
              Skip setup
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
