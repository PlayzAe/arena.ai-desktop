import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Brand, Button, cn, EASE, Field, Icon, IconButton, inputCls, Mark, Segmented, Switch, useApp } from "./ui";
import { get, post, useGet } from "./api";
import { Search, Sheet } from "./pages";

/* ---------- Plugins that run through this app: 112 ready-made ones, and your own ---------- */
const PER = 12;
const Pager = ({ n, at, set }: any) =>
  n > PER && (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-[12px] text-mute">
      <span className="tabular-nums">
        {at * PER + 1} to {Math.min(n, (at + 1) * PER)} of {n}
      </span>
      <span className="flex gap-1">
        <Button size="sm" kind="quiet" disabled={!at} onClick={() => set(at - 1)}>
          Back
        </Button>
        <Button size="sm" disabled={(at + 1) * PER >= n} onClick={() => set(at + 1)}>
          Next
        </Button>
      </span>
    </nav>
  );
const Logo = ({ name, url }: any) => {
  const [bad, setBad] = useState(false);
  return url && !bad ? (
    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-1.5">
      <img src={url} alt="" onError={() => setBad(true)} className="max-h-full max-w-full" />
    </span>
  ) : (
    <Brand name={"c:" + name} size={36} />
  );
};
const RUNTIME: any = {
  node: "Node.js",
  npx: "Node.js",
  uvx: "uv (runs Python tools)",
  uv: "uv (runs Python tools)",
  docker: "Docker",
  git: "Git",
  python: "Python",
};

/* Setting one up: what it needs, then each thing the engine did, in plain sight. */
function Setup({ p, onDone, onBusy }: any) {
  const [v, setV] = useState<any>(() => Object.fromEntries((p.Fields || []).map((f: any) => [f.key, f.default ?? ""]))),
    [log, setLog] = useState<any[] | null>(null),
    [err, setErr] = useState(""),
    gone = useRef(false);
  useEffect(() => () => void (gone.current = true), []);
  const need = (p.Fields || []).filter((f: any) => f.required && !String(v[f.key] || "").trim());
  const go = async () => {
    setErr("");
    onBusy(true);
    setLog([
      {
        label: p.missing?.length ? `Installing ${p.missing.map((m: string) => RUNTIME[m] || m).join(" and ")}` : "Checking what it needs",
        busy: true,
      },
    ]);
    try {
      const got = await post(`/api/connectors/setup/${encodeURIComponent(p.id)}`, { values: v }).catch((e) => ({
        steps: [{ label: "Set-up", ok: false, detail: e.message }],
      }));
      const steps = got.steps || [];
      if (!gone.current) setLog([...steps, { label: `Starting ${p.name} and asking what it can do`, busy: true }]);
      const r = await post("/api/connectors/preset", { preset_id: p.id, values: v }),
        s = r.server || {};
      if (s.error || !["connected", "running"].includes(s.status)) throw new Error(s.error || `${p.name} was added, but it didn't answer.`);
      onDone(`${p.name} is ready with ${s.tools_count} ${s.tools_count === 1 ? "tool" : "tools"}.`);
    } catch (e: any) {
      if (gone.current) return;
      setLog((o) => (o || []).filter((x) => !x.busy));
      setErr(e.message);
      onDone(null);
    }
    onBusy(false);
  };
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-lg bg-s2 p-4 @min-[560px]:ml-[50px]">
      <p className="text-pretty text-soft">
        {p.requirements || (p.kind === "url" ? "You sign in on their own page." : "It runs on this PC, only while a chat needs it.")}
      </p>
      {p.detectable && (
        <p className={cn("flex items-start gap-2 text-[12px]", p.found ? "text-laurel" : "text-ochre")}>
          <Icon name={p.found ? "check" : "alert"} size={14} className="mt-0.5" />
          <span className="min-w-0 break-words">
            {p.found
              ? `Found on this PC: ${p.found}`
              : `${p.name} wasn't found on this PC. Install it first, or go on if it lives somewhere unusual.`}
          </span>
        </p>
      )}
      {p.missing?.length > 0 && (
        <p className="flex items-start gap-2 text-[12px] text-mute">
          <Icon name="download" size={14} className="mt-0.5" />
          It also needs {p.missing.map((m: string) => RUNTIME[m] || m).join(" and ")}. The app installs that for you.
        </p>
      )}
      {(p.Fields || []).map((f: any) =>
        f.type === "checkbox" ? (
          <label key={f.key} className="flex cursor-pointer items-center gap-3">
            <Switch on={!!v[f.key]} label={f.label} onChange={(x: any) => setV({ ...v, [f.key]: x })} />
            {f.label}
          </label>
        ) : (
          <Field
            key={f.key}
            label={f.label + (f.required ? "" : " (optional)")}
            hint={f.type === "password" ? "Stays on this PC." : undefined}
          >
            <input
              type={f.type === "password" ? "password" : "text"}
              autoComplete="off"
              value={v[f.key] ?? ""}
              placeholder={f.placeholder}
              onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
              className={inputCls}
            />
          </Field>
        ),
      )}
      {log && (
        <ol className="flex flex-col gap-2">
          {log.map((l, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="mt-0.5 grid w-4 place-items-center">
                {l.busy ? (
                  <Mark size={15} state="thinking" />
                ) : (
                  <Icon name={l.ok ? "check" : "x"} size={14} className={l.ok ? "text-laurel" : "text-ochre"} />
                )}
              </span>
              <span className="min-w-0 break-words">
                {l.label}
                {l.detail && <span className="block text-[12px] text-mute">{String(l.detail).slice(0, 240)}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {err && (
        <p role="alert" className="break-words text-ember">
          {err}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button kind="primary" size="sm" disabled={!!need.length || !!log?.some((l) => l.busy)} onClick={go}>
          {log?.some((l) => l.busy) ? "Setting it up" : err ? "Try again" : "Set it up"}
        </Button>
        {/^https:/.test(p.docs || "") && (
          <Button kind="quiet" size="sm" icon="external" onClick={() => window.open(p.docs, "_blank")}>
            Its own guide
          </Button>
        )}
        {need.length > 0 && <span className="text-[12px] text-mute">Fill in {need.map((f: any) => f.label).join(", ")} first.</span>}
      </div>
    </div>
  );
}
const SAYS: any = { connected: "Working", running: "Working", stopped: "Starts when needed", disabled: "Off", error: "Needs a look" };
function Own({ add }: any) {
  const { toast } = useApp(),
    [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [cmd, setCmd] = useState(""),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const save = async (e: any) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const url = /^https?:/.test(cmd.trim()),
        r = url
          ? await post("/api/connectors/preset", { preset_id: "remote_custom", values: { url: cmd.trim(), name: name.trim() } })
          : await post("/api/connectors/cli", {
              name: name
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9_-]+/g, "-"),
              command: cmd.trim(),
            });
      add(r);
      if (r.server?.error) throw new Error(r.server.error);
      toast(`${name} is ready.`);
      setOpen(false);
      setName("");
      setCmd("");
    } catch (x: any) {
      setErr(x.message);
    }
    setBusy(false);
  };
  if (!open)
    return (
      <Button icon="plus" className="mt-4 self-start" onClick={() => setOpen(true)}>
        Add one that isn't listed
      </Button>
    );
  return (
    <form onSubmit={save} className="mt-4 grid gap-3 rounded-lg bg-s2 p-4 @min-[560px]:grid-cols-[180px_minmax(0,1fr)]">
      <Field label="Name">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="my-tools" />
      </Field>
      <Field label="Command or web address" error={err} hint="Only add ones you trust. A command runs on this PC.">
        <input
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          className={cn(inputCls, "font-mono text-[12px]")}
          placeholder="npx -y some-mcp-server"
        />
      </Field>
      <div className="flex gap-2 @min-[560px]:col-span-2">
        <Button type="submit" kind="primary" size="sm" disabled={busy || !name.trim() || !cmd.trim()}>
          {busy ? "Testing it" : "Add and test"}
        </Button>
        <Button kind="quiet" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
function OnThisPC() {
  const { toast, E } = useApp(),
    [d, load, put] = useGet("/api/connectors"),
    [q, setQ] = useState(""),
    [where, setWhere] = useState("all"),
    [cat, setCat] = useState("All"),
    [at, setAt] = useState(0),
    [open, setOpen] = useState(""),
    [busy, setBusy] = useState(""),
    [out, setOut] = useState<string[]>([]);
  useEffect(() => setAt(0), [q, where, cat]);
  if (!d)
    return (
      <p className="flex items-center gap-3 text-mute">
        <Mark size={20} state="thinking" /> Reading what's on this PC
      </p>
    );
  if (d.error)
    return (
      <p role="alert" className="text-ember">
        {d.error}
      </p>
    );
  const mine = new Map<string, any>(
      (d.servers || []).filter((s: any) => !out.includes(s.name)).map((s: any) => [s.preset_id || s.name, s]),
    ),
    extra = [...mine.values()]
      .filter((s) => !d.presets.some((p: any) => p.id === s.preset_id))
      .map((s) => ({
        id: s.name,
        name: s.title,
        description: s.description || s.command_display,
        category: "Your own",
        kind: s.hosted ? "url" : "local",
        own: true,
      })),
    all = [...extra, ...d.presets],
    hosted = (p: any) => p.kind !== "local",
    hit = (p: any) =>
      (where === "all" || (where === "mine" ? mine.has(p.id) : where === "r" ? hosted(p) : !hosted(p))) &&
      `${p.name} ${p.description} ${p.category} ${p.vendor || ""}`.toLowerCase().includes(q.toLowerCase()),
    cats = ["All", ...new Set<string>(all.map((p) => p.category))],
    list = all.filter((p) => hit(p) && (cat === "All" || p.category === cat)).sort((a, b) => +mine.has(b.id) - +mine.has(a.id));
  const did = async (name: string, f: () => Promise<any>) => {
    setBusy(name);
    try {
      const r = await f();
      if (r?.presets) put(r);
      E.plugins().catch(() => {});
      return r;
    } catch (e: any) {
      toast(e.message);
      load();
    } finally {
      setBusy("");
    }
  };
  const U = (s: any, what: string) => `/api/connectors/${encodeURIComponent(s.name)}/${what}`;
  const drop = (s: any) => {
    setOut((o) => [...o, s.name]);
    const t = setTimeout(() => did(s.name, () => post(U(s, "delete"))).then(() => setOut((o) => o.filter((x) => x !== s.name))), 9000);
    toast(`${s.title} removed.`, "Undo", () => {
      clearTimeout(t);
      setOut((o) => o.filter((x) => x !== s.name));
    });
  };
  return (
    <div className="grid gap-8 @min-[740px]:grid-cols-[170px_minmax(0,1fr)]">
      <nav aria-label="Categories" className="flex flex-wrap content-start gap-px @min-[740px]:flex-col">
        {cats.map((c) => {
          const n = all.filter((p) => hit(p) && (c === "All" || p.category === c)).length;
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
              <span className="text-[12px] tabular-nums text-mute">{n}</span>
            </button>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-col">
        <div className="mb-2 flex flex-wrap gap-2">
          <Search value={q} onChange={setQ} placeholder={`Search ${d.presets.length} plugins`} />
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
        {d.config_error && (
          <p role="alert" className="my-2 rounded-lg bg-ember-subtle p-3 text-ember">
            Your plugin settings file can't be read: {d.config_error}
          </p>
        )}
        <ul>
          {list.slice(at * PER, (at + 1) * PER).map((p) => {
            const s = mine.get(p.id),
              on = open === p.id;
            return (
              <li key={p.id} className="border-b border-line-subtle">
                <div className="flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-1 py-2.5">
                  <Logo name={p.name} url={p.logo_url} />
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold">{p.name}</span>
                      <span className="shrink-0 text-[12px] text-mute">{hosted(p) ? "Hosted" : "On this PC"}</span>
                      {!s && p.found && <span className="shrink-0 text-[12px] text-laurel">Found on this PC</span>}
                    </div>
                    {s?.error && s.enabled ? (
                      <p className="line-clamp-2 text-ember">{s.error}</p>
                    ) : (
                      <p className="truncate text-soft">{p.description}</p>
                    )}
                  </div>
                  {s ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-mute">
                        {busy === s.name ? "Checking" : s.tools_count && s.enabled ? `${s.tools_count} tools` : SAYS[s.status] || s.status}
                      </span>
                      <Button
                        size="sm"
                        kind="quiet"
                        disabled={!!busy || !s.enabled}
                        onClick={() =>
                          did(s.name, () => post(U(s, "test"))).then(
                            (r) => r && toast(r.server?.error || `${s.title} works. It has ${r.server?.tools_count ?? 0} tools.`),
                          )
                        }
                      >
                        Test
                      </Button>
                      <Switch
                        on={s.enabled}
                        label={s.title}
                        onChange={(v: any) => did(s.name, () => post(U(s, "enabled"), { enabled: v }))}
                      />
                      <IconButton icon="trash" danger size={15} label={`Remove ${s.title}`} onClick={() => drop(s)} />
                    </div>
                  ) : (
                    <Button size="sm" aria-expanded={on} disabled={busy === p.id} onClick={() => setOpen(on ? "" : p.id)}>
                      {on ? "Close" : "Add"}
                    </Button>
                  )}
                </div>
                <AnimatePresence initial={false}>
                  {on && !s && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <Setup
                        p={p}
                        onBusy={(b: boolean) => setBusy(b ? p.id : "")}
                        onDone={(said: string | null) => {
                          if (said) (toast(said), setOpen(""), load());
                          E.plugins().catch(() => {});
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
        {!list.length && (
          <div className="py-10">
            <p className="text-soft">{where === "mine" && !q ? "You haven't set any up yet." : `Nothing matches "${q}".`}</p>
            <Button kind="quiet" size="sm" className="-ml-2.5 mt-1" onClick={() => (setQ(""), setCat("All"), setWhere("all"))}>
              Show everything
            </Button>
          </div>
        )}
        <Pager n={list.length} at={at} set={setAt} />
        <Own add={(r: any) => r?.presets && put(r)} />
      </div>
    </div>
  );
}

/* ---------- arena.ai's own connectors. They belong to your arena.ai account, and only Arena Agent uses them. ---------- */
export function useArenaConnect(onChange?: any) {
  const { toast } = useApp(),
    [wait, setWait] = useState(""),
    [link, setLink] = useState(""),
    stop = useRef(false);
  useEffect(() => () => void (stop.current = true), []);
  const connect = async (c: any) => {
    setWait(c.slug);
    setLink("");
    stop.current = false;
    try {
      const r = await post(`/api/arena-connectors/${encodeURIComponent(c.slug)}/connect`);
      if (r.auth_url) setLink(r.auth_url);
      for (;;) {
        await new Promise((ok) => setTimeout(ok, 2500));
        if (stop.current) return;
        const p = await get(`/api/arena-connectors/${encodeURIComponent(c.slug)}/connect/poll`);
        if (!p.done) continue;
        toast(
          p.connected
            ? `${c.name} is connected to your arena.ai account.`
            : `${c.name} wasn't approved in time. Try again when you're ready.`,
        );
        break;
      }
    } catch (e: any) {
      toast(e.message);
    }
    setWait("");
    onChange?.();
  };
  return { wait, link, connect, cancel: () => ((stop.current = true), setWait("")) };
}
function OnArena() {
  const { s, set, toast } = useApp(),
    [d, load] = useGet("/api/arena-connectors"),
    [q, setQ] = useState(""),
    [at, setAt] = useState(0),
    { wait, link, connect, cancel } = useArenaConnect(load);
  useEffect(() => setAt(0), [q]);
  useEffect(() => {
    load();
  }, [s.signedIn]);
  if (!s.signedIn)
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-soft">These belong to your arena.ai account, so sign in first.</p>
        <Button kind="primary" onClick={() => set({ dialog: "signin" })}>
          Sign in
        </Button>
      </div>
    );
  if (!d)
    return (
      <p className="flex items-center gap-3 text-mute">
        <Mark size={20} state="thinking" /> Asking arena.ai
      </p>
    );
  const list = (d.connectors || [])
    .filter((c: any) => (c.name + c.description).toLowerCase().includes(q.toLowerCase()))
    .sort((a: any, b: any) => +b.connected - +a.connected);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-pretty text-soft">
        Arena Agent uses these in arena.ai's own cloud. You approve each one in your browser, on their page.
      </p>
      {d.error ? (
        <div className="flex items-center gap-3">
          <p role="alert" className="text-ember">
            {d.error}
          </p>
          <Button size="sm" onClick={load}>
            Try again
          </Button>
        </div>
      ) : (
        <Search value={q} onChange={setQ} placeholder={`Search ${d.connectors.length} connectors`} />
      )}
      <ul>
        {list.slice(at * PER, (at + 1) * PER).map((c: any) => (
          <li key={c.slug} className="border-b border-line-subtle">
            <div className="flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-1 py-2.5">
              <Logo name={c.name} url={c.logo_url} />
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-semibold">{c.name}</p>
                <p className="truncate text-soft">
                  {c.auth_status === "unusable" ? "The sign-in ran out. Connect it again." : c.description}
                </p>
              </div>
              {wait === c.slug ? (
                <span className="flex items-center gap-2 text-[12px] text-soft">
                  <Mark size={16} state="thinking" /> Approve it in your browser
                  <Button size="sm" kind="quiet" onClick={cancel}>
                    Cancel
                  </Button>
                </span>
              ) : c.connected ? (
                <>
                  <span className="flex items-center gap-1.5 text-[12px] text-laurel">
                    <Icon name="check" size={13} /> Connected
                  </span>
                  <Button
                    size="sm"
                    kind="quiet"
                    onClick={() =>
                      post(`/api/arena-connectors/${encodeURIComponent(c.slug)}/disconnect`).then(
                        () => (toast(`${c.name} is disconnected.`), load()),
                        (e) => toast(e.message),
                      )
                    }
                  >
                    Disconnect
                  </Button>
                </>
              ) : (
                <Button size="sm" disabled={!!wait} onClick={() => connect(c)}>
                  Connect
                </Button>
              )}
            </div>
            {wait === c.slug && link && (
              <p className="pb-3 text-[12px] text-mute">
                No browser opened? Go to{" "}
                <a className="break-all text-sky underline" href={link} target="_blank" rel="noreferrer">
                  this page
                </a>
                .
              </p>
            )}
          </li>
        ))}
      </ul>
      <Pager n={list.length} at={at} set={setAt} />
    </div>
  );
}
export function RealPlugins({ Skills }: any) {
  const { s } = useApp(),
    [tab, setTab] = useState(s.tab || "connectors");
  return (
    <Sheet
      width={1040}
      title="Plugins"
      sub={
        tab === "skills"
          ? "Skills teach a model how you want something done. Type / in any chat to use one."
          : "Plugins give models tools, like your files, Blender or GitHub. You set one up once, and after that it's a switch."
      }
      actions={
        <Segmented
          value={tab}
          onChange={setTab}
          label="Plugin type"
          options={[
            ["connectors", "Plugins"],
            ["arena", "arena.ai's own"],
            ["skills", "Skills"],
          ]}
          className="border border-line"
        />
      }
    >
      {tab === "skills" ? <Skills /> : tab === "arena" ? <OnArena /> : <OnThisPC />}
    </Sheet>
  );
}

/* ---------- GitHub for Arena Agent ---------- */
export function GitHubHelp({ onDone }: any) {
  const [d, load] = useGet("/api/arena-connectors"),
    gh = d?.connectors?.find((c: any) => /github/i.test(c.slug)),
    { wait, link, connect, cancel } = useArenaConnect(load);
  useEffect(() => {
    if (gh?.connected) onDone?.();
  }, [gh?.connected]);
  if (!d) return <Mark size={22} state="thinking" />;
  if (!gh) return <p className="text-soft">{d.error || "arena.ai doesn't list GitHub for this account right now."}</p>;
  return gh.connected ? (
    <p className="flex items-center gap-2 text-laurel">
      <Icon name="check" /> GitHub is connected to your arena.ai account.
    </p>
  ) : wait ? (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2">
        <Mark size={18} state="thinking" /> Approve it in your browser
      </p>
      {link && (
        <a className="break-all text-[12px] text-sky underline" href={link} target="_blank" rel="noreferrer">
          Open the page
        </a>
      )}
      <Button size="sm" kind="quiet" className="self-start" onClick={cancel}>
        Cancel
      </Button>
    </div>
  ) : (
    <Button kind="primary" onClick={() => connect(gh)}>
      Connect GitHub in your browser
    </Button>
  );
}
