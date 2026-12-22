import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bar, Brand, Button, cn, EASE, Field, Icon, IconButton, inputCls, Mark, Segmented, Select, Switch, useApp } from "./ui";
import { CAPS, CATALOG, CONNECTORS, FIT, KINDS, labName, LOCAL, PROVIDERS, SKILLS, SOURCES } from "./data";
import { Caps, labOf } from "./composer";
import { RealPlugins } from "./plugins";
import { RealKeys, RealLocal } from "./models-live";
import { del, post } from "./api";
import { useMachine } from "./shell";
import { SlidingNumber } from "./vendor/motion-primitives/sliding-number";

export const Sheet = ({ title, sub, actions, children, width = 880 }: any) => (
  <div className="@container h-full overflow-y-auto rounded-[10px] bg-s1">
    <div className="mx-auto flex flex-col gap-7 px-4 pb-16 pt-7 @min-[560px]:pt-9 @min-[560px]:px-8" style={{ maxWidth: width + 64 }}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[30px] font-[350] leading-9">{title}</h1>
          {sub && <p className="mt-1 max-w-[62ch] text-pretty text-soft">{sub}</p>}
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  </div>
);
export const Search = ({ value, onChange, placeholder }: any) => (
  <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-line-strong/60 bg-s2 px-2.5 focus-within:border-line-strong">
    <Icon name="search" size={15} className="text-mute" />
    <input
      aria-label={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="bare h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-mute"
    />
    {value && <IconButton icon="x" size={13} label="Clear" className="-mr-1.5 size-7" onClick={() => onChange("")} />}
  </div>
);
const H = ({ children, right }: any) => (
  <div className="mb-1 flex items-baseline justify-between gap-4">
    <h2 className="text-[15px] font-semibold leading-[22px]">{children}</h2>
    {right && <span className="text-[12px] text-mute">{right}</span>}
  </div>
);
const gb = (mb: number) => (mb >= 1000 ? (mb / 1000).toFixed(1) + " GB" : Math.round(mb) + " MB");

export function Models() {
  const { s, set, E } = useApp();
  return (
    <Sheet
      width={960}
      title="Models"
      sub={SOURCES[s.source].line}
      actions={
        <Segmented
          label="Where answers come from"
          value={s.source}
          onChange={(v: string) => set({ source: v })}
          options={[
            ["arena", "arena.ai"],
            ["keys", "Your keys"],
            ["local", "This PC"],
          ]}
          className="border border-line"
        />
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={s.source}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="flex flex-col gap-8"
        >
          {s.source === "arena" ? (
            <ArenaModels />
          ) : s.source === "keys" ? (
            E ? (
              <RealKeys />
            ) : (
              <KeyModels />
            )
          ) : E ? (
            <RealLocal />
          ) : (
            <LocalModels />
          )}
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}
const ModelRow = ({ m, children }: any) => (
  <li
    className={cn(
      "flex min-h-13 items-center gap-3.5 border-b border-line-subtle py-2.5 [content-visibility:auto] [contain-intrinsic-size:auto_54px]",
    )}
  >
    <Brand name={m.o} size={32} />
    <div className="min-w-0 flex-1">
      <div className={cn("truncate font-mono text-[13px] font-medium", m.p && "text-soft")}>{m.n}</div>
      <div className="truncate text-[12px] text-mute">{labName(m.o)}</div>
    </div>
    <span className="@max-[560px]:hidden">
      <Caps m={m} />
    </span>
    {children}
  </li>
);
const CapsKey = ({ className }: any) => (
  <div className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-mute", className)}>
    {CAPS.map(([id, n, i]) => (
      <span key={id} className="flex items-center gap-1.5">
        <Icon name={i} size={13} />
        {n}
      </span>
    ))}
  </div>
);
function ArenaModels() {
  const { s, set, go, toast, E } = useApp();
  const [q, setQ] = useState(""),
    [kind, setKind] = useState("text"),
    [free, setFree] = useState("free"),
    [cap, setCap] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const total = CATALOG.length,
    nf = CATALOG.filter((m) => !m.p).length,
    base = CATALOG.filter(
      (m) =>
        m.k[kind] !== undefined &&
        (m.n + m.o + labName(m.o)).toLowerCase().includes(q.toLowerCase()) &&
        (!cap || CAPS.find((c) => c[0] === cap)[3](m)),
    ),
    list = base.filter((m) => free === "all" || (free === "free") === !m.p);
  return (
    <>
      {!s.signedIn && (
        <div className="flex flex-wrap items-center gap-4 rounded-lg bg-ochre-subtle p-4">
          <p className="flex-1">Sign in to arena.ai to use these models.</p>
          <Button kind="primary" onClick={() => set({ dialog: "signin" })}>
            Sign in
          </Button>
        </div>
      )}
      <section className="flex flex-wrap items-end gap-x-12 gap-y-5">
        <div>
          <span className="font-display text-[44px] font-[350] leading-none">{nf}</span>
          <span className="ml-2 text-soft">free models</span>
        </div>
        <div>
          <span className="font-display text-[44px] font-[350] leading-none text-mute">{total - nf}</span>
          <span className="ml-2 text-soft">on arena.ai's paid plan</span>
        </div>
        <div className="min-w-56 flex-1">
          <div className="flex justify-between text-[12px]">
            <span className="text-soft">Today's credits</span>
            <span className="text-mute">
              {E ? (s.credits ? `${s.credits.used}% used` : s.signedIn ? "" : "Sign in to see") : "19% used"}
            </span>
          </div>
          <Bar value={E ? (s.credits?.used || 0) / 100 : 0.19} tone="bg-ink" className="mt-2 h-1.5" />
        </div>
      </section>
      <section>
        <div className="flex flex-wrap items-center gap-2">
          <Search value={q} onChange={setQ} placeholder="Search models or labs" />
          <Segmented
            label="Plan"
            value={free}
            onChange={setFree}
            options={[
              ["free", "Free"],
              ["paid", "Paid"],
              ["all", "All"],
            ]}
            className="border border-line"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {KINDS.map(([id, n, i]) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className={cn(
                "flex h-8 cursor-pointer items-center gap-2 rounded-md px-3 font-medium",
                kind === id ? "bg-s4" : "text-mute hover:bg-s3 hover:text-ink",
              )}
            >
              <Icon name={i} size={14} />
              {n}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-line" />
          <Select
            aria-label="Must be able to"
            value={cap || ""}
            onChange={(e: any) => setCap(e.target.value || null)}
            className="h-8 border-transparent text-mute hover:border-line-strong"
          >
            <option value="">Can do anything</option>
            {CAPS.map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </Select>
        </div>
        <CapsKey className="mt-3 border-b border-line-subtle pb-3" />
        <ul>
          {list.map((m) => (
            <ModelRow key={m.n} m={m}>
              {m.p ? (
                <span className="flex w-16 items-center justify-end gap-1.5 text-[12px] text-mute">
                  <Icon name="lock" size={13} />
                  Paid
                </span>
              ) : (
                <Button
                  size="sm"
                  className="w-16"
                  onClick={() => {
                    set({ mode: "direct", a: m.n, type: kind === "text-to-image" ? "image" : kind === "code" ? "code" : "auto" });
                    go({ name: "home" });
                  }}
                >
                  Chat
                </Button>
              )}
            </ModelRow>
          ))}
        </ul>
        {!list.length && (
          <div className="py-8">
            <p className="text-soft">
              {kind === "text-to-video" && free === "free"
                ? "arena.ai has no free video models right now. You can still make videos in a battle, where the models are hidden."
                : `Nothing matches${q ? ` "${q}"` : ""}.`}
            </p>
            <Button
              kind="quiet"
              size="sm"
              className="-ml-2.5 mt-1"
              onClick={() => {
                setFree("all");
                setCap(null);
                setQ("");
              }}
            >
              Show all {KINDS.find((k) => k[0] === kind)[1].toLowerCase()} models
            </Button>
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3 text-[12px] text-mute">
          <span className="flex-1">
            This list comes from arena.ai and refreshes by itself every day, so new and removed models show up without an app update.
            {!E && " This preview uses the list from 17 December."}
          </span>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              if (E)
                return void E.models(true)
                  .then(
                    () => toast("The list is up to date."),
                    (e: any) => toast(e.message),
                  )
                  .finally(() => setBusy(false));
              setTimeout(() => {
                setBusy(false);
                toast("The list is up to date.");
              }, 1200);
            }}
          >
            {busy ? "Checking" : "Check now"}
          </Button>
        </div>
      </section>
    </>
  );
}
const OWN: any = {
  "Google Gemini (AI Studio)": "google",
  DeepSeek: "deepseek",
  Mistral: "mistral",
  OpenAI: "openai",
  "Anthropic (Claude)": "anthropic",
  "xAI (Grok)": "xai",
  "Kimi (Moonshot AI)": "moonshot",
};
function KeyModels() {
  const { s, set, toast } = useApp();
  const [add, setAdd] = useState(false),
    [p, setP] = useState("Arena API"),
    [k, setK] = useState(""),
    [err, setErr] = useState(""),
    [open, setOpen] = useState<string | null>("Google Gemini (AI Studio)");
  const [rows, setRows] = useState([
    ["Google Gemini (AI Studio)", "AIza…x7Qk", 1.34],
    ["DeepSeek", "sk-…4f1a", 2.18],
    ["Mistral", "…b7Qe", 0.6],
  ] as any[]);
  const spent = rows.reduce((n, r) => n + r[2], 0),
    local = /this computer/.test(p),
    can = (n: string) => CATALOG.filter((m) => m.o === OWN[n]);
  const save = () => {
    if (!local && k.trim().length < 12) return setErr(k.trim() ? "That looks too short to be a key." : "Paste the key first.");
    setRows([...rows, [p, local ? "No key needed" : "…" + k.trim().slice(-4), 0]]);
    setAdd(false);
    setK("");
    setOpen(p);
    toast(`${p} connected.`);
  };
  return (
    <>
      <section className="grid gap-8 @min-[560px]:grid-cols-2">
        <div>
          <H>Spent this month</H>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="flex font-display text-[44px] font-[350] leading-[52px]">
              $<SlidingNumber value={Math.round(spent * 100) / 100} />
            </span>
            <span className="text-mute">of ${s.budget}</span>
          </div>
          <Bar value={spent / s.budget} tone="bg-ink" className="mt-2 h-1.5" />
        </div>
        <div>
          <H>Monthly limit</H>
          <div className="mt-3 flex items-center gap-4">
            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={s.budget}
              aria-label="Monthly limit in dollars"
              onChange={(e) => set({ budget: +e.target.value })}
              className="h-1 flex-1 cursor-pointer accent-[var(--ink)]"
            />
            <span className="w-12 text-right font-display text-[22px] tabular-nums">${s.budget}</span>
          </div>
          <p className="mt-3 text-[12px] text-mute">
            A warning at 80%. At the limit, sending pauses until you raise it. Costs are estimates.
          </p>
        </div>
      </section>
      <section>
        <H right={`${rows.length} connected`}>Providers</H>
        <ul>
          {rows.map(([n, key, cost]) => {
            const ms = can(n),
              o = open === n;
            return (
              <li key={n} className="border-b border-line-subtle">
                <div className="flex min-h-15 items-center gap-3.5 py-2.5">
                  <button
                    type="button"
                    aria-expanded={o}
                    onClick={() => setOpen(o ? null : n)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
                  >
                    <Brand name={n} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 font-semibold">
                        {n}
                        <Icon name="chevron-right" size={13} className={cn("text-mute transition-transform", o && "rotate-90")} />
                      </span>
                      <span className="block font-mono text-[12px] text-mute">{key}</span>
                    </span>
                  </button>
                  <span className="text-[12px] text-mute @max-[560px]:hidden">
                    {ms.length === 1 ? "1 model" : `${ms.length || "All"} models`}
                  </span>
                  <span className="w-16 text-right tabular-nums">${cost.toFixed(2)}</span>
                  <IconButton
                    icon="trash"
                    danger
                    label={`Remove ${n}`}
                    onClick={() => {
                      const old = rows;
                      setRows(rows.filter((r) => r[0] !== n));
                      toast(`${n} removed.`, "Undo", () => setRows(old));
                    }}
                  />
                </div>
                <AnimatePresence initial={false}>
                  {o && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <div className="pb-4 @min-[560px]:pl-[50px]">
                        {ms.length ? (
                          <ul className="rounded-lg bg-s2 px-3">
                            {ms.slice(0, 7).map((m) => (
                              <li key={m.n} className="flex h-10 items-center gap-3 border-b border-line-subtle last:border-0">
                                <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{m.n}</span>
                                <Caps m={m} />
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-soft">Its models load the first time you chat.</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
        <CapsKey className="mt-3" />
        <AnimatePresence initial={false} mode="popLayout">
          {!add ? (
            <motion.div key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-5">
              <Button icon="plus" onClick={() => setAdd(true)}>
                Add a provider
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="f"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="mt-5 rounded-lg bg-s2 p-5"
            >
              <p className="mb-2 text-[12px] font-semibold">Provider</p>
              <div className="mb-4 grid max-h-52 grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-1 overflow-y-auto">
                {PROVIDERS.map((x) => (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={p === x}
                    onClick={() => {
                      setP(x);
                      setErr("");
                    }}
                    className={cn(
                      "flex h-10 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left",
                      p === x ? "bg-s4" : "hover:bg-s3",
                    )}
                  >
                    {x === "Arena API" ? <Mark size={16} /> : <Brand name={x} size={16} bare />}
                    <span className="truncate">{x.replace(/ \(.*\)/, "")}</span>
                  </button>
                ))}
              </div>
              {p === "Arena API" && (
                <p className="mb-4 flex gap-2.5 rounded-lg bg-sky-subtle p-3 text-[12px] leading-[18px] text-soft">
                  <Icon name="info" size={15} className="mt-px text-sky" />
                  arena.ai's own API. It's separate from the free website credits: you pay each model's normal price, with no markup.
                </p>
              )}
              <div className="flex flex-wrap items-end gap-3">
                {local ? (
                  <p className="flex-1 pb-1.5 text-mute">Runs on this computer, so no key is needed.</p>
                ) : (
                  <div className="min-w-60 flex-1">
                    <Field label="API key" error={err} hint="Encrypted on this PC. It's never shown again.">
                      <input
                        type="password"
                        autoComplete="off"
                        value={k}
                        onChange={(e) => {
                          setK(e.target.value);
                          setErr("");
                        }}
                        className={cn(inputCls, "font-mono")}
                        placeholder="Paste your key"
                      />
                    </Field>
                  </div>
                )}
                <div className="flex gap-2 pb-[22px]">
                  <Button
                    kind="quiet"
                    onClick={() => {
                      setAdd(false);
                      setErr("");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button kind="primary" onClick={save}>
                    Connect
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      <section className="flex flex-wrap items-center gap-4 border-t border-line-subtle pt-6">
        <div className="min-w-0 flex-1">
          <H>Use your keys in other apps</H>
          <p className="text-soft">Turn on the local address and point any OpenAI-compatible tool at it.</p>
          <code className="mt-1 block font-mono text-[12px] text-mute">http://127.0.0.1:20141/v1</code>
        </div>
        <Button
          size="sm"
          kind="quiet"
          icon="copy"
          onClick={() => {
            navigator.clipboard?.writeText("http://127.0.0.1:20141/v1").catch(() => {});
            toast("Address copied.");
          }}
        >
          Copy
        </Button>
        <Switch on={s.api} label="Local address" onChange={(v: any) => set({ api: v })} />
      </section>
    </>
  );
}
const Spec = ({ k, v, sub, pct }: any) => (
  <div>
    <div className="text-[12px] text-mute">{k}</div>
    <div className="font-display text-[22px] leading-7">{v}</div>
    <div className="truncate text-[12px] text-mute">{sub}</div>
    {pct !== undefined && <Bar value={pct / 100} tone="bg-sky" className="mt-2" />}
  </div>
);
function LocalModels() {
  const { set, go, toast } = useApp(),
    m = useMachine();
  const [st, setSt] = useState<any>({ "llama-3.2-1b": { got: 1, run: true }, "qwen-2.5-0.5b": { got: 1 } }),
    [all, setAll] = useState(false),
    [scan, setScan] = useState(false);
  const ref = useRef(st);
  ref.current = st;
  useEffect(() => {
    const t = setInterval(() => {
      const on = Object.entries(ref.current).filter(([, v]: any) => v.going);
      if (!on.length) return;
      const n = { ...ref.current };
      on.forEach(([id, v]: any) => {
        const x = LOCAL.find((y) => y.id === id)!,
          p = Math.min(1, v.p + 26 / x.size);
        n[id] = p >= 1 ? { got: 1 } : { ...v, p };
        if (p >= 1) toast(`${x.name} is ready.`);
      });
      setSt(n);
    }, 250);
    return () => clearInterval(t);
  }, []);
  const put = (id: string, v: any) => setSt((o: any) => ({ ...o, [id]: v })),
    used = LOCAL.filter((x) => st[x.id]?.got).reduce((n, x) => n + x.size, 0),
    L = (k: string) => Math.round(m[k][m[k].length - 1]);
  return (
    <>
      <section className="rounded-lg bg-s2 p-5">
        <div className="grid grid-cols-2 gap-6 @min-[560px]:grid-cols-4">
          <Spec k="Video memory" v="4 GB" sub={`${L("vram")}% in use`} pct={L("vram")} />
          <Spec k="Memory" v="16 GB" sub={`${L("ram")}% in use`} pct={L("ram")} />
          <Spec k="Processor" v="6 cores" sub={`${L("cpu")}% busy`} pct={L("cpu")} />
          <Spec k="Models take up" v={gb(used)} sub="On this drive" />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line-subtle pt-4">
          <p className="flex-1 text-pretty text-soft">This PC runs small models quickly. Up to about 3 GB fits fully in video memory.</p>
          <Button
            size="sm"
            disabled={scan}
            onClick={() => {
              setScan(true);
              setTimeout(() => {
                setScan(false);
                toast("Nothing changed since the last scan.");
              }, 1500);
            }}
          >
            {scan ? "Scanning" : "Scan this PC again"}
          </Button>
        </div>
      </section>
      <section>
        <H right="Free, and they work offline">Matched to this PC</H>
        <ul>
          {LOCAL.filter((x) => all || x.fit !== "no").map((x) => {
            const v = st[x.id] || {},
              [fit, why] = FIT[x.fit];
            return (
              <li key={x.id} className="border-b border-line-subtle py-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <Brand name={labOf(x.name)} size={36} />
                  <div className="min-w-0 flex-1 basis-56">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[15px] font-semibold">{x.name}</span>
                      {v.run && (
                        <span className="flex items-center gap-1.5 text-[12px] font-medium text-laurel">
                          <span className="size-1.5 rounded-full bg-laurel" />
                          Loaded
                        </span>
                      )}
                    </div>
                    <p className="text-soft">{x.note}</p>
                    <p className="mt-0.5 text-[12px] text-mute" title={why}>
                      <span className={cn("font-medium", x.fit === "split" ? "text-ochre" : x.fit === "no" ? "text-ember" : "text-soft")}>
                        {fit}
                      </span>
                      , {gb(x.size)} download, needs {x.need} GB
                    </p>
                  </div>
                  {v.got ? (
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" onClick={() => put(x.id, { got: 1, run: !v.run })}>
                        {v.run ? "Unload" : "Load"}
                      </Button>
                      <Button
                        size="sm"
                        kind="primary"
                        onClick={() => {
                          set({ mode: "direct", a: x.name });
                          go({ name: "home" });
                        }}
                      >
                        Chat
                      </Button>
                      <IconButton
                        icon="trash"
                        danger
                        label={`Delete ${x.name}`}
                        onClick={() => {
                          put(x.id, {});
                          toast(`${x.name} deleted, ${gb(x.size)} freed.`, "Undo", () => put(x.id, v));
                        }}
                      />
                    </div>
                  ) : v.p !== undefined ? (
                    <div className="flex w-full items-center gap-3 @min-[560px]:w-72">
                      <div className="flex-1">
                        <Bar value={v.p} tone="bg-sky" className="h-1.5" />
                        <div className="mt-1.5 flex justify-between text-[12px] tabular-nums text-mute">
                          <span>
                            {gb(x.size * v.p)} of {gb(x.size)}
                          </span>
                          <span>{v.going ? `${Math.max(1, Math.round(((1 - v.p) * x.size) / 104))} s left` : "Paused"}</span>
                        </div>
                      </div>
                      <IconButton
                        icon={v.going ? "pause" : "play"}
                        label={v.going ? "Pause" : "Resume"}
                        onClick={() => put(x.id, { ...v, going: !v.going })}
                      />
                      <IconButton icon="x" danger label="Cancel" onClick={() => put(x.id, {})} />
                    </div>
                  ) : (
                    <Button size="sm" icon="download" disabled={x.fit === "no"} onClick={() => put(x.id, { p: 0, going: true })}>
                      Download
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-2 pt-4">
          <Button icon="file" onClick={() => toast("The file picker opens in the built app.")}>
            Use a .gguf file you have
          </Button>
          <Button kind="quiet" onClick={() => setAll(!all)}>
            {all ? "Hide models that won't fit" : "Show models that won't fit"}
          </Button>
        </div>
      </section>
    </>
  );
}

/* ---------- Plugins. "Add" means never set up. After that it's only ever a switch. ---------- */
export const Plugins = () => (useApp().E ? <RealPlugins Skills={Skills} /> : <SamplePlugins />);
function SamplePlugins() {
  const { s, set, toast } = useApp();
  const [tab, setTab] = useState(s.tab || "connectors"),
    [q, setQ] = useState(""),
    [where, setWhere] = useState("all"),
    [cat, setCat] = useState("All"),
    [sel, setSel] = useState<any>(null),
    [step, setStep] = useState(0);
  const mine = (c: any) => s.servers[c.id] !== undefined,
    cats = ["All", ...new Set(CONNECTORS.map((c) => c.cat))],
    hit = (c: any) =>
      (where === "all" || (where === "mine" ? mine(c) : c.where === where)) &&
      (c.name + c.desc + c.cat).toLowerCase().includes(q.toLowerCase());
  const list = CONNECTORS.filter((c) => hit(c) && (cat === "All" || c.cat === cat)).sort((a, b) => (mine(b) ? 1 : 0) - (mine(a) ? 1 : 0)),
    flip = (c: any, v: boolean) => set((o: any) => ({ servers: { ...o.servers, [c.id]: v } }));
  const T = (c: any) =>
    c.where === "l"
      ? ["Checking what it needs", "Installing it", "Testing the connection"]
      : ["Opening the sign-in page", "Waiting for you to approve", "Testing the connection"];
  useEffect(() => {
    if (!step || !sel) return;
    const t = setTimeout(() => {
      if (step < 3) setStep(step + 1);
      else {
        flip(sel, true);
        toast(`${sel.name} is ready.`);
        setSel(null);
        setStep(0);
      }
    }, 950);
    return () => clearTimeout(t);
  }, [step]);
  return (
    <Sheet
      width={1040}
      title="Plugins"
      sub="Connectors give models tools, like your files or GitHub. Skills teach them how you want something done."
      actions={
        <Segmented
          value={tab}
          onChange={setTab}
          label="Plugin type"
          options={[
            ["connectors", "Connectors"],
            ["skills", "Skills"],
          ]}
          className="border border-line"
        />
      }
    >
      {tab === "connectors" ? (
        <div className="grid gap-8 @min-[740px]:grid-cols-[170px_minmax(0,1fr)]">
          <nav aria-label="Categories" className="flex flex-wrap content-start gap-px @min-[740px]:flex-col">
            {cats.map((c) => {
              const n = c === "All" ? CONNECTORS.filter(hit).length : CONNECTORS.filter((x) => hit(x) && x.cat === c).length;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cat === c}
                  disabled={!n}
                  onClick={() => setCat(c)}
                  className={cn(
                    "flex h-8 cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 text-left disabled:opacity-40",
                    cat === c ? "bg-s3 font-semibold" : "text-soft hover:bg-s2",
                  )}
                >
                  <span className="truncate">{c}</span>
                  <span className="tabular-nums text-[12px] text-mute">{n}</span>
                </button>
              );
            })}
          </nav>
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap gap-2">
              <Search value={q} onChange={setQ} placeholder={`Search ${CONNECTORS.length} connectors`} />
              <Segmented
                value={where}
                onChange={setWhere}
                label="Show"
                options={[
                  ["all", "All"],
                  ["mine", "Yours"],
                  ["l", "On this PC"],
                  ["r", "Hosted"],
                ]}
                className="border border-line"
              />
            </div>
            <ul>
              {list.map((c) => {
                const open = sel?.id === c.id;
                return (
                  <li key={c.id} className="border-b border-line-subtle">
                    <div className="flex min-h-16 items-center gap-3.5 py-2.5">
                      <Brand name={"c:" + c.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold">{c.name}</span>
                          <span className="shrink-0 text-[12px] text-mute">{c.where === "l" ? "On this PC" : "Hosted"}</span>
                        </div>
                        <p className="truncate text-soft">{c.desc}</p>
                      </div>
                      {mine(c) ? (
                        <>
                          <span className="text-[12px] text-mute">{s.servers[c.id] ? "On" : "Off"}</span>
                          {c.name === "GitHub" && (
                            <Button size="sm" kind="quiet" onClick={() => set({ dialog: "github" })}>
                              Manage
                            </Button>
                          )}
                          <Switch on={s.servers[c.id]} label={c.name} onChange={(v: any) => flip(c, v)} />
                          <IconButton
                            icon="trash"
                            danger
                            size={15}
                            label={`Remove ${c.name}`}
                            onClick={() => {
                              const old = s.servers;
                              set((o: any) => {
                                const x = { ...o.servers };
                                delete x[c.id];
                                return { servers: x };
                              });
                              toast(`${c.name} removed.`, "Undo", () => set({ servers: old }));
                            }}
                          />
                        </>
                      ) : (
                        <Button
                          size="sm"
                          aria-expanded={open}
                          disabled={open && step > 0}
                          onClick={() => {
                            if (c.name === "GitHub") return set({ dialog: "github" });
                            setSel(open ? null : c);
                            setStep(0);
                          }}
                        >
                          {open ? "Cancel" : "Add"}
                        </Button>
                      )}
                    </div>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: EASE }}
                          className="overflow-hidden"
                        >
                          <div className="mb-4 rounded-lg bg-s2 p-4 @min-[560px]:ml-[50px]">
                            {!step ? (
                              <>
                                <p className="font-semibold">
                                  {c.where === "l" ? `${c.name} runs on this PC` : `${c.name} opens a sign-in page`}
                                </p>
                                <p className="mt-0.5 text-pretty text-soft">
                                  {c.where === "l"
                                    ? "It starts when a chat needs it and stops afterwards. No command window opens."
                                    : "You approve access on their site, and can take it back at any time."}{" "}
                                  You only set it up once. After that it's just a switch.
                                </p>
                                <Button kind="primary" size="sm" className="mt-3" onClick={() => setStep(1)}>
                                  {c.where === "l" ? "Set it up" : "Continue to sign in"}
                                </Button>
                              </>
                            ) : (
                              <ol className="flex flex-col gap-2">
                                {T(c).map((t, i) => (
                                  <li key={t} className={cn("flex items-center gap-2.5", i + 1 > step && "text-mute")}>
                                    <span className="grid w-4 place-items-center">
                                      {i + 1 < step ? (
                                        <Icon name="check" size={14} className="text-laurel" />
                                      ) : i + 1 === step ? (
                                        <Mark size={15} state="thinking" />
                                      ) : (
                                        <span className="size-1.5 rounded-full bg-s4" />
                                      )}
                                    </span>
                                    {t}
                                  </li>
                                ))}
                              </ol>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </ul>
            {!list.length && (
              <div className="py-10">
                <p className="text-soft">{where === "mine" ? "You haven't set any up yet." : `Nothing matches "${q}".`}</p>
                <Button
                  kind="quiet"
                  size="sm"
                  className="-ml-2.5 mt-1"
                  onClick={() => {
                    setQ("");
                    setCat("All");
                    setWhere("all");
                  }}
                >
                  Show everything
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <Skills />
      )}
    </Sheet>
  );
}

/* ---------- Skills. A skill is a text file that travels with your message, so its size matters and is always shown. ---------- */
const LIMIT = 10000,
  k = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n));
const Size = ({ n }: any) => (
  <span
    className="flex shrink-0 items-center gap-2 text-[12px] tabular-nums text-mute"
    title={`${n.toLocaleString("en-GB")} characters. Chats on arena.ai carry up to ${LIMIT.toLocaleString("en-GB")}.`}
  >
    <Bar value={n / LIMIT} tone={n > LIMIT ? "bg-ochre" : "bg-soft"} className="w-12" />
    {k(n)}
  </span>
);
function Skills() {
  const { s, set, toast, go, E } = useApp(),
    [drop, setDrop] = useState(false),
    [link, setLink] = useState(""),
    [err, setErr] = useState(""),
    [found, setFound] = useState<any>(null),
    [mine, setMine] = useState<any[]>([]),
    file = useRef<HTMLInputElement>(null),
    all = [...mine, ...SKILLS];
  const read = async (f?: File) => {
    if (!f) return;
    if (!/\.md$/i.test(f.name)) return setErr("A skill is a SKILL.md file.");
    const x = await f.text(),
      g = (n: string) => x.match(new RegExp(`^${n}:\\s*[>|]?-?\\s*(.+)`, "m"))?.[1].replace(/^["']|["']$/g, ""),
      name = g("name");
    if (!name) return setErr(`${f.name} has no name at the top, so it isn't a skill.`);
    setErr("");
    setFound({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name,
      desc: g("description") || "No description.",
      size: x.length,
      by: f.name,
      text: x,
    });
  };
  const add = async (x: any) => {
    if (E) {
      try {
        await post("/api/skills/import", { content: x.text, filename: "SKILL.md" });
        await E.skills();
      } catch (e: any) {
        return setErr(e.message);
      }
    } else if (!all.some((y) => y.id === x.id)) setMine([x, ...mine]);
    set((o: any) => ({ skills: { ...o.skills, [x.id]: true } }));
    setFound(null);
    toast(`/${x.id} is ready.`, "Try it", () => {
      go({ name: "home" });
      set({ draft: `/${x.id}` });
    });
  };
  const Row = (x: any) => {
    const has = s.skills[x.id] !== undefined;
    return (
      <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-subtle py-4">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-baseline gap-x-2.5">
            <span className="font-semibold">{x.name}</span>
            <code className="font-mono text-[12px] text-mute">/{x.id}</code>
          </div>
          <p className="text-pretty text-soft">{x.desc}</p>
          <p className="mt-0.5 text-[12px] text-mute">
            {x.with ? "Comes with the app" : "Added by you"}, {x.by}
          </p>
        </div>
        <Size n={x.size} />
        {E && !x.with && (
          <IconButton
            icon="trash"
            danger
            size={15}
            label={`Delete ${x.name}`}
            onClick={() =>
              del(`/api/skills/${encodeURIComponent(x.id)}`).then(
                () => (E.skills(), toast(`/${x.id} is deleted.`)),
                (e) => toast(e.message),
              )
            }
          />
        )}
        {has ? (
          <Switch
            on={s.skills[x.id]}
            label={x.name}
            onChange={(v: any) => {
              set((o: any) => ({ skills: { ...o.skills, [x.id]: v } }));
              if (E) post(`/api/skills/${encodeURIComponent(x.id)}`, { enabled: v }, "PATCH").catch((e) => toast(e.message));
            }}
          />
        ) : (
          <Button size="sm" onClick={() => add(x)}>
            Add
          </Button>
        )}
      </li>
    );
  };
  return (
    <div className="flex flex-col gap-6">
      <input
        ref={file}
        type="file"
        accept=".md"
        hidden
        onChange={(e) => {
          read(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDrop(true);
        }}
        onDragLeave={() => setDrop(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrop(false);
          read(e.dataTransfer.files[0]);
        }}
        className={cn("rounded-lg border border-dashed p-5 transition-colors", drop ? "border-ink bg-s3" : "border-line-strong/60")}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-semibold">Add a skill</p>
            <p className="text-pretty text-soft">
              Drop a SKILL.md here, choose one, or paste a GitHub link. Then type / in any chat to use it.
            </p>
          </div>
          <Button icon="file" onClick={() => file.current?.click()}>
            Choose a file
          </Button>
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^https:\/\/github\.com\/[^/]+\/[^/]+/.test(link.trim()))
              return setErr("Paste a link that starts with https://github.com/");
            setErr("");
            setLink("");
            if (E)
              post("/api/skills/look", { url: link.trim() }).then(
                (r) => read(new File([r.content], "SKILL.md")),
                (x) => setErr(x.message),
              );
            else toast("The built app fetches it and shows you what's inside first.");
          }}
        >
          <input
            aria-label="GitHub link"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setErr("");
            }}
            placeholder="https://github.com/owner/skill"
            className={cn(inputCls, "font-mono text-[12px]")}
          />
          <Button type="submit" disabled={!link.trim()}>
            Look
          </Button>
        </form>
        {err && (
          <p role="alert" className="mt-2 text-[12px] text-ember">
            {err}
          </p>
        )}
        <AnimatePresence>
          {found && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-s2 p-4"
            >
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold">{found.name}</p>
                <p className="line-clamp-2 text-soft">{found.desc}</p>
                {found.size > LIMIT && (
                  <p className="mt-1 text-[12px] text-ochre">
                    Longer than arena.ai chats can carry, so only the parts that match your question are sent.
                  </p>
                )}
              </div>
              <Size n={found.size} />
              <div className="flex gap-2">
                <Button size="sm" kind="quiet" onClick={() => setFound(null)}>
                  Cancel
                </Button>
                <Button size="sm" kind="primary" onClick={() => add(found)}>
                  Add it
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <ul>{all.map((x) => Row(x))}</ul>
    </div>
  );
}

/* ---------- Automations ---------- */
export function Automations() {
  const { s, set, setPref, toast } = useApp();
  const E = { every: "Daily at", at: "08:30", access: "plan", src: "arena" },
    [form, setForm] = useState(false),
    [f, setF] = useState<any>(E),
    [err, setErr] = useState("");
  const [rows, setRows] = useState<any[]>([
    {
      id: 1,
      name: "Morning project summary",
      when: "Daily at 08:30",
      src: "arena",
      next: "Tomorrow, 08:30",
      last: "Ran today, took 41 s",
      access: "plan",
      on: true,
    },
    {
      id: 2,
      name: "Check for failing tests",
      when: "Hourly",
      src: "local",
      next: "In 24 min",
      last: "Ran 36 min ago, all passed",
      access: "plan",
      on: true,
    },
    {
      id: 3,
      name: "Tidy the changelog",
      when: "Mondays at 17:00",
      src: "keys",
      next: "Off",
      last: "Hasn't run yet",
      access: "full",
      on: false,
    },
  ]);
  const save = () => {
    if (!f.name?.trim()) return setErr("Give it a name.");
    setRows([
      {
        id: Date.now(),
        name: f.name,
        when: f.every === "Daily at" ? `Daily at ${f.at}` : f.every,
        src: f.src,
        next: f.every === "Hourly" ? "In 1 h" : `Next at ${f.at}`,
        last: "Hasn't run yet",
        access: f.access,
        on: true,
      },
      ...rows,
    ]);
    setForm(false);
    setF(E);
    toast("Automation saved.");
  };
  const run = (r: any) => {
    const upd = (p: any) => setRows((o) => o.map((x) => (x.id === r.id ? { ...x, ...p } : x)));
    upd({ busy: true });
    setTimeout(() => {
      upd({ busy: false, last: "Ran just now" });
      toast(`${r.name} finished.`);
    }, 2200);
  };
  const SRC: any = {
    arena: ["arena.ai", "Uses your daily credits"],
    keys: ["Your keys", "Counts toward your monthly limit"],
    local: ["This PC", "Free, and works offline"],
  };
  return (
    <Sheet
      title="Automations"
      sub="Prompts that run on a schedule, even when you're doing something else."
      actions={
        <Button kind="primary" icon="plus" onClick={() => setForm(!form)}>
          New automation
        </Button>
      }
    >
      <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg bg-s2 p-4">
        <Mark size={28} state={s.prefs.background ? "idle" : "ask"} />
        <div className="min-w-0 flex-1 basis-60">
          <p className="font-semibold">
            {s.prefs.background ? "Automations run in the background" : "Automations only run while the window is open"}
          </p>
          <p className="text-soft">
            {s.prefs.background
              ? "Arena Desktop waits in the tray and uses almost nothing until one is due."
              : "Let it stay in the tray, so they still run after you close the window."}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          {[
            ["background", "Keep running in the tray"],
            ["login", "Open when I sign in"],
          ].map(([k, t]) => (
            <label key={k} className="flex cursor-pointer items-center justify-between gap-4 text-[12px]">
              {t}
              <Switch on={!!s.prefs[k]} label={t} onChange={(v: any) => setPref(k, v)} />
            </label>
          ))}
        </div>
      </section>
      <AnimatePresence initial={false}>
        {form && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="grid gap-4 rounded-lg bg-s2 p-5 @min-[560px]:grid-cols-2">
              <Field label="Name" error={err}>
                <input
                  autoFocus
                  value={f.name || ""}
                  onChange={(e) => {
                    setF({ ...f, name: e.target.value });
                    setErr("");
                  }}
                  className={inputCls}
                  placeholder="Morning report"
                />
              </Field>
              <Field label="When">
                <div className="flex gap-2">
                  <Select value={f.every} onChange={(e: any) => setF({ ...f, every: e.target.value })} className="flex-1">
                    {["Every 15 minutes", "Hourly", "Daily at", "When I sign in"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Select>
                  {f.every === "Daily at" && (
                    <input
                      type="time"
                      aria-label="Time"
                      value={f.at}
                      onChange={(e) => setF({ ...f, at: e.target.value })}
                      className={cn(inputCls, "w-28")}
                    />
                  )}
                </div>
              </Field>
              <div className="@min-[560px]:col-span-2">
                <Field label="What should it do?">
                  <textarea
                    value={f.prompt || ""}
                    onChange={(e) => setF({ ...f, prompt: e.target.value })}
                    className={cn(inputCls, "h-20 resize-none py-2")}
                    placeholder="Summarise what changed in this folder since yesterday."
                  />
                </Field>
              </div>
              <div className="@min-[560px]:col-span-2">
                <p className="mb-1.5 text-[12px] font-semibold">Which models?</p>
                <div className="grid gap-2 @min-[560px]:grid-cols-3">
                  {Object.entries(SRC).map(([id, [n, d]]: any) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={f.src === id}
                      onClick={() => setF({ ...f, src: id })}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-left",
                        f.src === id ? "border-ink bg-s3" : "border-line hover:border-line-strong",
                      )}
                    >
                      <Icon name={SOURCES[id].icon} className="text-soft" />
                      <span>
                        <span className="block font-semibold">{n}</span>
                        <span className="block text-[12px] text-mute">{d}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 @min-[560px]:col-span-2">
                <Segmented
                  value={f.access}
                  onChange={(v: string) => setF({ ...f, access: v })}
                  label="Access"
                  options={[
                    ["plan", "Read only"],
                    ["full", "Can make changes"],
                  ]}
                />
                <span className="flex-1 text-[12px] text-mute">
                  {f.access === "full"
                    ? "It edits files and runs commands without asking, because nobody is there to answer."
                    : "It reads your files and reports back. Nothing is changed."}
                </span>
                <Button kind="quiet" onClick={() => setForm(false)}>
                  Cancel
                </Button>
                <Button kind="primary" onClick={save}>
                  Save
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <ul>
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line-subtle py-4">
            <Switch
              on={r.on}
              label={r.name}
              onChange={(v: any) =>
                setRows(rows.map((x) => (x.id === r.id ? { ...x, on: v, next: v ? "Next run is scheduled" : "Off" } : x)))
              }
            />
            <div className={cn("min-w-0 flex-1 basis-56 transition-opacity", !r.on && "opacity-60")}>
              <div className="text-[15px] font-semibold">{r.name}</div>
              <div className="flex items-center gap-1.5 text-[12px] text-mute">
                <Icon name={SOURCES[r.src].icon} size={12} />
                {SOURCES[r.src].name}, {r.when}, {r.access === "full" ? <span className="text-ochre">can make changes</span> : "read only"}
              </div>
            </div>
            <div className="text-[12px] @min-[560px]:w-48">
              <div className="flex items-center gap-2 text-soft">
                {r.busy && <Mark size={14} state="thinking" />}
                {r.busy ? "Running now" : r.next}
              </div>
              <div className="text-mute">{r.last}</div>
            </div>
            <Button size="sm" disabled={r.busy} onClick={() => run(r)}>
              {r.busy ? "Running" : "Run now"}
            </Button>
            <IconButton
              icon="trash"
              danger
              label={`Delete ${r.name}`}
              onClick={() => {
                const old = rows;
                setRows(rows.filter((x) => x.id !== r.id));
                toast(`${r.name} deleted.`, "Undo", () => setRows(old));
              }}
            />
          </li>
        ))}
      </ul>
      {!rows.length && <p className="text-mute">No automations yet. Create one to have a model check on your project for you.</p>}
    </Sheet>
  );
}
