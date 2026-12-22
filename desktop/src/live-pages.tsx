import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bar, Button, cn, EASE, Field, Icon, IconButton, inputCls, Mark, Rich, Segmented, Select, Switch, useApp } from "./ui";
import { del, get, post, useGet } from "./api";
import { Sheet } from "./pages";
import { Room } from "./panel";
import { clock } from "./limit";

/* ---------- Pages that show what the engine really knows ---------- */
const Wait = ({ children }: any) => (
  <p className="flex items-center gap-3 text-mute">
    <Mark size={20} state="thinking" /> {children}
  </p>
);
const day = (t: number) => {
  const d = new Date(t * 1000),
    today = new Date().toDateString() === d.toDateString();
  return `${today ? "today" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} at ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};

/* ---------- Automations ---------- */
const SAY = (s: string) =>
  s.startsWith("daily") ? `Every day at ${s.slice(6)}` : s === "hourly" ? "Every hour" : `Every ${s.match(/\d+/)?.[0]} minutes`;
export function RealAutomations() {
  const { s, set, setPref, toast, go, E } = useApp(),
    [d, load] = useGet("/api/automations"),
    [f, setF] = useState<any>(null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState<string[]>([]),
    rows: any[] = d?.items || [];
  const save = async () => {
    try {
      await post("/api/automations", { ...f, schedule: f.every === "daily" ? `daily ${f.at}` : f.every });
      setF(null);
      load();
      toast("Automation saved.");
    } catch (e: any) {
      setErr(e.message);
    }
  };
  const run = async (r: any) => {
    setBusy((o) => [...o, r.id]);
    try {
      await post(`/api/automations/${encodeURIComponent(r.id)}/run`);
      for (let i = 0; i < 200; i++) {
        await new Promise((ok) => setTimeout(ok, 3000));
        const now = (await get("/api/automations")).items.find((x: any) => x.id === r.id);
        if (!now || now.last_run > (r.last_run || 0)) break;
      }
      await Promise.all([load(), E.chats()]);
      toast(`${r.name} finished. It's in your chats.`);
    } catch (e: any) {
      toast(e.message);
    }
    setBusy((o) => o.filter((x) => x !== r.id));
  };
  const drop = (r: any) =>
    del(`/api/automations/${encodeURIComponent(r.id)}`).then(
      () => (load(), toast(`${r.name} deleted.`, "Undo", () => post("/api/automations", r).then(load))),
      (e) => toast(e.message),
    );
  return (
    <Sheet
      title="Automations"
      sub="Prompts that run on a schedule, even when you're doing something else."
      actions={
        <Button
          kind="primary"
          icon="plus"
          onClick={() => (setErr(""), setF(f ? null : { name: "", prompt: "", every: "daily", at: "08:30" }))}
        >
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
        {f && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="grid gap-4 rounded-lg bg-s2 p-5 @min-[560px]:grid-cols-2">
              <Field label="Name">
                <input
                  autoFocus
                  value={f.name}
                  onChange={(e) => setF({ ...f, name: e.target.value })}
                  className={inputCls}
                  placeholder="Morning report"
                />
              </Field>
              <Field label="When">
                <div className="flex gap-2">
                  <Select value={f.every} onChange={(e: any) => setF({ ...f, every: e.target.value })} className="flex-1">
                    <option value="every 15m">Every 15 minutes</option>
                    <option value="hourly">Every hour</option>
                    <option value="daily">Every day at</option>
                  </Select>
                  {f.every === "daily" && (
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
                <Field label="What should it do?" error={err}>
                  <textarea
                    value={f.prompt}
                    onChange={(e) => setF({ ...f, prompt: e.target.value })}
                    className={cn(inputCls, "h-20 resize-none py-2")}
                    placeholder="Summarise what changed in this folder since yesterday."
                  />
                </Field>
              </div>
              <p className="flex-1 text-pretty text-[12px] text-mute">
                It uses arena.ai and your daily credits. It can read {s.folder ? `the ${s.folder} folder` : "the folder you pick"} and
                report back. It never changes anything, because nobody is there to approve it.
              </p>
              <div className="flex items-end justify-end gap-2">
                <Button kind="quiet" onClick={() => setF(null)}>
                  Cancel
                </Button>
                <Button kind="primary" disabled={!f.name.trim() || !f.prompt.trim()} onClick={save}>
                  Save
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!d ? (
        <Wait>Reading your automations</Wait>
      ) : (
        <ul>
          {rows.map((r) => {
            const on = r.enabled !== false,
              now = busy.includes(r.id);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line-subtle py-4">
                <Switch
                  on={on}
                  label={r.name}
                  onChange={(v: any) => post("/api/automations", { ...r, enabled: v }).then(load, (e) => toast(e.message))}
                />
                <div className={cn("min-w-0 flex-1 basis-56 transition-opacity", !on && "opacity-60")}>
                  <div className="text-[15px] font-semibold">{r.name}</div>
                  <div className="truncate text-[12px] text-mute">
                    {SAY(r.schedule)}. {r.prompt}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[12px] text-mute @min-[560px]:w-44">
                  {now && <Mark size={14} state="thinking" />}
                  {now ? "Running now" : r.last_run ? `Last ran ${day(r.last_run)}` : "Hasn't run yet"}
                </div>
                <Button size="sm" disabled={now || !s.signedIn} onClick={() => run(r)}>
                  {now ? "Running" : "Run now"}
                </Button>
                <IconButton
                  icon="pencil"
                  size={15}
                  label={`Edit ${r.name}`}
                  onClick={() =>
                    setF({
                      ...r,
                      every: r.schedule.startsWith("daily") ? "daily" : r.schedule,
                      at: r.schedule.startsWith("daily") ? r.schedule.slice(6).padStart(5, "0") : "08:30",
                    })
                  }
                />
                <IconButton icon="trash" danger label={`Delete ${r.name}`} onClick={() => drop(r)} />
              </li>
            );
          })}
        </ul>
      )}
      {d && !rows.length && <p className="text-mute">No automations yet. Create one to have a model check on your project for you.</p>}
      {!s.signedIn && (
        <p className="text-[12px] text-mute">
          Automations use arena.ai, so they need you to be{" "}
          <button type="button" className="cursor-pointer text-ink underline underline-offset-2" onClick={() => set({ dialog: "signin" })}>
            signed in
          </button>
          .
        </p>
      )}
    </Sheet>
  );
}

/* ---------- Memory: two plain text files, one line per fact ---------- */
export function RealMemory() {
  const { toast, s } = useApp(),
    [d, load, put] = useGet("/api/memory"),
    [scope, setScope] = useState("global"),
    [v, setV] = useState(""),
    [raw, setRaw] = useState<string | null>(null);
  useEffect(() => {
    load();
    setRaw(null);
  }, [s.folder]);
  if (!d) return <Wait>Reading what's remembered</Wait>;
  const text: string = d[scope] || "",
    lines = text.split("\n"),
    facts = lines.map((t, i) => ({ t: t.replace(/^\s*[-*] /, "").trim(), i })).filter((x) => x.t && !/^#/.test(x.t));
  const save = async (next: string) => {
    const old = d;
    put({ ...d, [scope]: next });
    try {
      await post("/api/memory", { [scope]: next });
    } catch (e: any) {
      put(old);
      toast(e.message);
    }
  };
  return (
    <>
      <div className="flex items-start justify-between gap-6">
        <p className="text-pretty text-soft">Short facts, sent at the start of every new chat, so you don't have to repeat yourself.</p>
        <Switch
          on={d.enabled}
          label="Use memory"
          onChange={(on: any) => (put({ ...d, enabled: on }), post("/api/memory", { enabled: on }).catch((e) => toast(e.message)))}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={scope}
          onChange={(x: string) => (setScope(x), setRaw(null))}
          label="Memory"
          options={[
            ["global", "About you"],
            ["workspace", "This project"],
          ]}
          className="border border-line"
        />
        <span className="text-[12px] text-mute">
          {scope === "global"
            ? "Used in every project, stored on this PC"
            : d.folder
              ? `Stored as MEMORY.md in ${d.folder}`
              : "Pick a folder to keep notes about a project"}
        </span>
      </div>
      {scope === "workspace" && !d.folder ? null : raw !== null ? (
        <div className="flex flex-col gap-3">
          <textarea
            aria-label="Memory as text"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            className={cn(inputCls, "h-72 resize-y py-2.5 font-mono text-[12.5px] leading-5")}
          />
          <div className="flex gap-2">
            <Button kind="primary" onClick={() => (save(raw), setRaw(null))}>
              Save
            </Button>
            <Button kind="quiet" onClick={() => setRaw(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className={cn("flex flex-col gap-4", !d.enabled && "opacity-60")}>
          <ul>
            {facts.map((r) => (
              <li key={r.i} className="group flex items-center gap-4 border-b border-line-subtle py-3">
                <div className="min-w-0 flex-1 text-[14px] leading-5">
                  <Rich text={r.t} />
                </div>
                <IconButton
                  icon="trash"
                  danger
                  size={15}
                  label={`Forget: ${r.t}`}
                  onClick={() => (save(lines.filter((_, i) => i !== r.i).join("\n")), toast("Forgotten.", "Undo", () => save(text)))}
                />
              </li>
            ))}
          </ul>
          {!facts.length && <p className="text-mute">Nothing remembered here yet.</p>}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (v.trim()) save(`${text.trimEnd()}${text.trim() ? "\n" : ""}- ${v.trim()}\n`);
              setV("");
            }}
          >
            <input
              aria-label="Something to remember"
              value={v}
              onChange={(e) => setV(e.target.value)}
              className={cn(inputCls, "h-9")}
              placeholder="Always use British spelling"
            />
            <Button type="submit" size="lg" className="h-9" disabled={!v.trim()}>
              Remember
            </Button>
          </form>
          <Button kind="quiet" size="sm" className="-ml-2.5 self-start" onClick={() => setRaw(text)}>
            Edit as text
          </Button>
        </div>
      )}
    </>
  );
}

/* ---------- Usage ---------- */
export function RealUsage() {
  const { s, chat } = useApp(),
    [d] = useGet("/api/usage"),
    [p] = useGet("/api/usage/pulse"),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!d) return <Wait>Adding it up</Wait>;
  const week = Array.from({ length: 7 }, (_, i) => {
      const t = new Date(Date.now() - (6 - i) * 864e5),
        key = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
      return {
        n: Object.values(d.days?.[key] || {}).reduce((k: number, a: any) => k + (a.sends || 0), 0) as number,
        name: i === 6 ? "Today" : t.toLocaleDateString("en-GB", { weekday: "short" }),
      };
    }),
    top = Math.max(1, ...week.map((x) => x.n)),
    limits = Object.entries(d.buckets || {}).filter(([, b]: any) => b?.limit) as any[],
    hits = (d.events || []).slice(0, 5);
  return (
    <>
      <section className="grid gap-8 @min-[560px]:grid-cols-2">
        <div>
          <div className="flex justify-between">
            <span className="font-medium">Today's arena.ai credits</span>
            <span className="tabular-nums text-mute">{p?.ok ? `${100 - p.left}% used` : ""}</span>
          </div>
          <Bar value={p?.ok ? 1 - p.left / 100 : 0} tone="bg-ink" className="mt-2.5 h-2" />
          <p className="mt-2 text-[12px] text-mute">
            {!s.signedIn
              ? "Sign in to see this."
              : p?.ok
                ? p.reset
                  ? `Refills ${day(p.reset)}`
                  : "Refills 24 hours after your first message"
                : p?.error || "Asking arena.ai"}
          </p>
        </div>
        {limits.map(([k, b]) => {
          const open = b.reset && b.reset * 1000 > now,
            left = open ? (b.remaining ?? b.limit) : b.limit;
          return (
            <div key={k}>
              <div className="flex justify-between">
                <span className="font-medium">{/chat|agent/.test(k) ? "Arena Agent tasks" : "Messages"} right now</span>
                <span className="tabular-nums text-mute">
                  {left} of {b.limit} left
                </span>
              </div>
              <Bar value={1 - left / b.limit} tone={left < 4 ? "bg-ochre" : "bg-ink"} className="mt-2.5 h-2" />
              <p className="mt-2 text-[12px] text-mute">
                {open ? `arena.ai refills this in ${clock(Math.ceil(b.reset - now / 1000))}` : "Full"}
              </p>
            </div>
          );
        })}
      </section>
      <section>
        <h2 className="mb-4 text-[15px] font-semibold">Messages sent in the last 7 days</h2>
        <div className="flex h-36 items-end gap-2" role="img" aria-label={week.map((x) => `${x.name} ${x.n}`).join(", ")}>
          {week.map((x, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[12px] tabular-nums text-soft">{x.n || ""}</span>
              <motion.span
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.45, delay: i * 0.03, ease: EASE }}
                className="w-full origin-bottom rounded-t-[4px]"
                style={{ height: `${Math.max(1, (x.n / top) * 74)}%`, background: i === 6 ? "var(--accent)" : "var(--s4)" }}
              />
              <span className="text-[11px] text-mute">{x.name}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-1 text-[15px] font-semibold">When arena.ai asked you to slow down</h2>
        {hits.length ? (
          <ul>
            {hits.map((e: any) => (
              <li key={e.ts} className="flex items-center gap-4 border-b border-line-subtle py-2.5">
                <span className="flex-1">{day(e.ts).replace(/^./, (c) => c.toUpperCase())}</span>
                <span className="text-[12px] text-mute">{e.wait ? `It asked for ${clock(e.wait)}` : "It gave no time"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-mute">It hasn't. Keeping to one chat at a time helps it stay that way.</p>
        )}
      </section>
      {chat?.real && (
        <section>
          <h2 className="mb-3 text-[15px] font-semibold">The current chat</h2>
          <Room id={chat.id} />
        </section>
      )}
    </>
  );
}

/* ---------- Gateway ---------- */
const Line = ({ title, desc, children }: any) => (
  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line-subtle py-3.5">
    <div className="min-w-0 flex-1 basis-60">
      <p className="font-medium">{title}</p>
      {desc && <p className="text-pretty text-[12px] text-mute">{desc}</p>}
    </div>
    {children}
  </div>
);
export function RealGateway() {
  const { toast, go } = useApp(),
    [d, load, put] = useGet("/api/gateway"),
    [busy, setBusy] = useState(false);
  if (!d) return <Wait>Checking the gateway</Wait>;
  const st = d.session || {},
    on = st.state === "on",
    set = (x: any) => post("/api/settings", x).then(load, (e) => toast(e.message)),
    chosen: string[] = d.chosen || (d.available || []).filter((x: any) => x.enabled).map((x: any) => x.name);
  const flip = async () => {
    setBusy(true);
    try {
      await post(on ? "/api/gateway/stop" : "/api/gateway/start");
    } catch (e: any) {
      toast(e.message, e.body?.code === "cloudflared_missing" ? "Install it" : undefined, () =>
        go({ name: "settings", page: "components" }),
      );
    }
    await load();
    setBusy(false);
  };
  return (
    <>
      <p className="text-pretty text-soft">
        Lets arena.ai's own agent reach the plugins and folder on this PC through a temporary, private address. It's off until you turn it
        on.
      </p>
      <div>
        <Line title="Allow the gateway">
          <Switch
            on={d.enabled}
            label="Allow the gateway"
            onChange={async (v: any) => {
              put({ ...d, enabled: v });
              if (!v && on) await post("/api/gateway/stop").catch(() => {});
              set({ gateway_enabled: v });
            }}
          />
        </Line>
        <Line
          title={on ? "Connected" : busy ? "Opening a private address" : "No session"}
          desc={
            on
              ? `${st.pairing_code || st.pairing ? `Pairing code ${st.pairing_code || st.pairing}. ` : ""}It ends by itself when it isn't used.`
              : "Nothing on this PC can be reached from outside."
          }
        >
          <Button size="sm" kind={on ? "danger" : "outline"} disabled={!d.enabled || busy} onClick={flip}>
            {on ? "Stop and revoke" : busy ? "Starting" : "Start a session"}
          </Button>
        </Line>
      </div>
      <section>
        <h2 className="mb-1 text-[15px] font-semibold">What it can reach</h2>
        {d.workspace?.available && (
          <Line title="Your folder and its terminal" desc={d.workspace.folder}>
            <Switch on={d.workspace.exposed} label="Your folder" onChange={(v: any) => set({ gateway_workspace: v })} />
          </Line>
        )}
        {(d.available || []).map((x: any) => (
          <Line key={x.name} title={x.name} desc={x.enabled ? "" : "Turned off in Plugins"}>
            <Switch
              on={x.enabled && chosen.includes(x.name)}
              label={x.name}
              onChange={(v: any) => set({ gateway_servers: v ? [...chosen, x.name] : chosen.filter((n) => n !== x.name) })}
            />
          </Line>
        ))}
        {!d.workspace?.available && !d.available?.length && <p className="text-mute">Pick a folder or add a plugin first.</p>}
      </section>
    </>
  );
}

/* ---------- Components ---------- */
export function RealComponents() {
  const { toast } = useApp(),
    [d, load] = useGet("/api/components"),
    jobs = d?.jobs || {},
    active = Object.values(jobs).some((j: any) => /download|install|run|start/.test(j.state || ""));
  useEffect(() => {
    if (!active) return;
    const t = setInterval(load, 1500);
    return () => clearInterval(t);
  }, [active]);
  if (!d) return <Wait>Looking at what's installed</Wait>;
  return (
    <>
      <p className="text-pretty text-soft">
        Free programs some features need. Chats work without any of them, and plugins install the ones they need by themselves.
      </p>
      <ul>
        {(d.components || []).map((c: any) => {
          const j: any = jobs[c.id],
            busy = j && /download|install|run|start/.test(j.state || "");
          return (
            <li key={c.id}>
              <Line title={c.name} desc={j?.error ? <span className="text-ember">{j.error}</span> : c.purpose}>
                {c.installed ? (
                  <span className="flex items-center gap-1.5 text-[12px] text-mute">
                    <Icon name="check" size={13} className="text-laurel" /> {c.version?.replace(/^v/, "") || "Installed"}
                  </span>
                ) : (
                  <Button
                    size="sm"
                    disabled={busy || c.install_kind === "unsupported"}
                    onClick={() => post("/api/components/install", { id: c.id }).then(load, (e) => toast(e.message))}
                  >
                    {busy
                      ? j.total
                        ? `${Math.round((j.done / j.total) * 100)}%`
                        : "Installing"
                      : c.install_kind === "unsupported"
                        ? "Use your system's installer"
                        : "Install"}
                  </Button>
                )}
              </Line>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ---------- Versions and updates ---------- */
export function RealUpdates() {
  const { toast, s } = useApp(),
    [d, , put] = useGet("/api/update-check"),
    [cfg, reload] = useGet("/api/settings"),
    [busy, setBusy] = useState(false),
    [job, setJob] = useState<any>(null);
  const check = async () => {
    setBusy(true);
    put(await get("/api/update-check?force=1").catch((e) => ({ ...d, error: e.message })));
    setBusy(false);
  };
  const install = async () => {
    try {
      await post("/api/update/download");
      for (;;) {
        const j = await get("/api/update/status");
        setJob(j);
        if (j.state === "ready") {
          await post("/api/update/apply");
          // The installer waits for the app to close, then opens the new one.
          return void (window as any).desktop?.quit?.();
        }
        if (j.state === "error") throw new Error(j.error);
        await new Promise((ok) => setTimeout(ok, 700));
      }
    } catch (e: any) {
      setJob(null);
      toast(e.message);
    }
  };
  if (!d) return <Wait>Checking GitHub</Wait>;
  const pct = job?.total ? Math.round((job.done / job.total) * 100) : 0;
  return (
    <>
      <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg bg-s2 p-5">
        <Mark size={40} state={busy || job ? "thinking" : d.update ? "ask" : "idle"} />
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-[15px] font-semibold">
            {d.same_version ? `A newer build of ${d.latest} is ready` : d.update ? `Version ${d.latest} is ready` : `Arena Desktop ${d.current || s.version || ""}`}
          </p>
          <p className="text-soft">
            {job
              ? job.state === "ready"
                ? "The update takes over from here, and opens the app again."
                : `Downloading, ${pct}%`
              : d.error
                ? `Couldn't check: ${d.error}`
                : d.update
                  ? "Your chats, settings and sign-in stay as they are."
                  : d.latest
                    ? "You have the newest version."
                    : "Not checked yet."}
          </p>
        </div>
        {d.update ? (
          d.can_install ? (
            <Button kind="primary" disabled={!!job} onClick={install}>
              {job ? "Downloading" : "Update and restart"}
            </Button>
          ) : (
            <Button kind="primary" icon="external" onClick={() => window.open(d.url, "_blank")}>
              Open the download page
            </Button>
          )
        ) : (
          <Button disabled={busy} onClick={check}>
            {busy ? "Checking" : "Check for updates"}
          </Button>
        )}
      </section>
      {d.notes?.length > 0 && (
        <section>
          <h2 className="mb-2 text-[15px] font-semibold">What's in {d.latest}</h2>
          <Rich text={d.notes.map((n: string) => `- ${n}`).join("\n")} />
        </section>
      )}
      {cfg && !cfg.error && (
        <section>
          <Line title="Check for updates by itself">
            <Switch
              on={cfg.update_check !== false}
              label="Check for updates by itself"
              onChange={(v: any) => post("/api/settings", { update_check: v }).then(reload)}
            />
          </Line>
          <Line title="Get early versions" desc="New features sooner, with more rough edges.">
            <Switch
              on={cfg.beta_updates === true}
              label="Get early versions"
              onChange={(v: any) => post("/api/settings", { beta_updates: v }).then(() => (reload(), check()))}
            />
          </Line>
          <Line title="Older versions" desc="Every version stays on GitHub. Your chats work in both.">
            <Button size="sm" icon="external" onClick={() => window.open("https://github.com/PlayzAe/arena.ai-desktop/releases", "_blank")}>
              See them all
            </Button>
          </Line>
        </section>
      )}
    </>
  );
}
