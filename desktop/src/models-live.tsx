import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bar, Brand, Button, cn, EASE, Field, Icon, IconButton, inputCls, Mark, Switch, useApp } from "./ui";
import { del, get, post, useGet } from "./api";
import { Search } from "./pages";
import { useMachine } from "./shell";

const H = ({ children, right }: any) => (
  <div className="flex items-baseline justify-between gap-4 pb-1">
    <h2 className="text-[15px] font-semibold">{children}</h2>
    {right && <span className="text-[12px] text-mute">{right}</span>}
  </div>
);
const Wait = ({ children }: any) => (
  <p className="flex items-center gap-3 text-mute">
    <Mark size={20} state="thinking" /> {children}
  </p>
);
const mine = (p: any) => /127\.0\.0\.1|localhost/.test(p.base_url || "");

/* ---------- Your own keys ---------- */
export function RealKeys() {
  const { E, toast, set, go } = useApp(),
    [d, , put] = useGet("/api/providers"),
    [srv, , putSrv] = useGet("/api/openai-server"),
    [open, setOpen] = useState(""),
    [add, setAdd] = useState<any>(null),
    [busy, setBusy] = useState(""),
    [err, setErr] = useState(""),
    [gone, setGone] = useState<string[]>([]);
  if (!d) return <Wait>Reading your providers</Wait>;
  if (d.error)
    return (
      <p role="alert" className="text-ember">
        {d.error}
      </p>
    );
  const rows = (d.providers || []).filter((p: any) => !mine(p) && !gone.includes(p.id)),
    took = (r: any) => (put((o: any) => ({ ...o, ...r })), E.keys());
  const did = async (id: string, f: () => Promise<any>) => {
    setBusy(id);
    try {
      return took(await f());
    } catch (e: any) {
      toast(e.message);
    } finally {
      setBusy("");
    }
  };
  const save = async () => {
    setErr("");
    setBusy("add");
    try {
      // The key is tried first, so a typo shows up here and not in the middle of a chat.
      const body = { preset: add.id, name: add.name, base_url: add.base_url, kind: add.kind || undefined, api_key: add.key.trim() },
        r = await post("/api/providers/test", body);
      if (!r.ok) throw new Error(r.error);
      took(await post("/api/providers", { ...body, key: body.api_key }));
      toast(`${add.name} works, with ${r.chat_count} ${r.chat_count === 1 ? "model" : "models"}.`);
      setAdd(null);
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy("");
  };
  const remove = (p: any) => {
    setGone((o) => [...o, p.id]);
    const back = () => setGone((o) => o.filter((x) => x !== p.id)),
      t = setTimeout(() => did(p.id, () => post(`/api/providers/${encodeURIComponent(p.id)}/delete`)).then(back), 9000);
    toast(`${p.name} removed.`, "Undo", () => (clearTimeout(t), back()));
  };
  const url = srv?.base_url || `http://127.0.0.1:${srv?.port || 20141}/v1`;
  return (
    <>
      <section>
        <H right={rows.length ? `${rows.length} connected` : ""}>Providers</H>
        {!rows.length && !add && (
          <p className="py-2 text-pretty text-soft">
            Bring a key from OpenAI, Google, Anthropic and others, and chat with their models here. You pay them directly, and the key stays
            encrypted on this PC.
          </p>
        )}
        <ul>
          {rows.map((p: any) => {
            const ms = (p.models || []).filter((m: any) => m.kind === "chat" && m.available !== "unavailable"),
              o = open === p.id;
            return (
              <li key={p.id} className="border-b border-line-subtle">
                <div className="flex min-h-15 items-center gap-3.5 py-2.5">
                  <button
                    type="button"
                    aria-expanded={o}
                    onClick={() => setOpen(o ? "" : p.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
                  >
                    <Brand name={d.presets?.find((x: any) => x.id === p.preset)?.name || p.name} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 font-semibold">
                        {p.name}
                        <Icon name="chevron-right" size={13} className={cn("text-mute transition-transform", o && "rotate-90")} />
                      </span>
                      <span className="block truncate font-mono text-[12px] text-mute">{p.key_hint || p.base_url}</span>
                    </span>
                  </button>
                  <span className="text-[12px] text-mute @max-[560px]:hidden">{busy === p.id ? "Working" : `${ms.length} models`}</span>
                  <Switch
                    on={p.enabled !== false}
                    label={p.name}
                    onChange={(v: any) => did(p.id, () => post("/api/providers", { id: p.id, enabled: v, refresh: false }))}
                  />
                  <IconButton icon="trash" danger label={`Remove ${p.name}`} onClick={() => remove(p)} />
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
                      <div className="flex flex-col items-start gap-3 pb-4 @min-[560px]:pl-[50px]">
                        <ul className="max-h-80 w-full overflow-y-auto rounded-lg bg-s2 px-3">
                          {ms.map((m: any) => (
                            <li key={m.id} className="flex h-10 items-center gap-3 border-b border-line-subtle last:border-0">
                              <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{m.id}</span>
                              {m.vision && <Icon name="image" size={14} className="text-mute" />}
                              {/yes|likely|verified/.test(m.tools || "") && <Icon name="terminal" size={14} className="text-mute" />}
                              <Button
                                size="sm"
                                kind="quiet"
                                onClick={() => (set({ source: "keys", mode: "direct", a: m.id }), go({ name: "home" }))}
                              >
                                Chat
                              </Button>
                            </li>
                          ))}
                          {!ms.length && <li className="py-3 text-mute">No models yet. Refresh the list.</li>}
                        </ul>
                        <Button
                          size="sm"
                          icon="refresh"
                          disabled={!!busy}
                          onClick={() => did(p.id, () => post(`/api/providers/${encodeURIComponent(p.id)}/models`))}
                        >
                          Refresh the list
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
        {!add ? (
          <Button
            icon="plus"
            className="mt-5"
            kind={rows.length ? "outline" : "primary"}
            onClick={() => (setErr(""), setAdd({ ...(d.presets.find((p: any) => p.id === "gemini") || d.presets[0]), key: "" }))}
          >
            Add a provider
          </Button>
        ) : (
          <div className="mt-5 rounded-lg bg-s2 p-5">
            <p className="mb-2 text-[12px] font-semibold">Provider</p>
            <div className="mb-4 grid max-h-52 grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-1 overflow-y-auto">
              {d.presets
                .filter((x: any) => !["ollama", "lmstudio"].includes(x.id))
                .map((x: any) => (
                  <button
                    key={x.id}
                    type="button"
                    aria-pressed={add.id === x.id}
                    onClick={() => (setAdd({ ...x, key: "" }), setErr(""))}
                    className={cn(
                      "flex h-10 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left",
                      add.id === x.id ? "bg-s4" : "hover:bg-s3",
                    )}
                  >
                    <Brand name={x.name} size={16} bare />
                    <span className="truncate">{x.name.replace(/ \(.*\)/, "")}</span>
                  </button>
                ))}
            </div>
            <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), save())}>
              {add.id === "custom" && (
                <Field label="Address" hint="Any service that works like OpenAI's.">
                  <input
                    value={add.base_url || ""}
                    onChange={(e) => setAdd({ ...add, base_url: e.target.value })}
                    className={cn(inputCls, "font-mono")}
                    placeholder="https://example.com/v1"
                  />
                </Field>
              )}
              <Field
                label={`API key${add.key_optional ? " (optional)" : ""}`}
                error={err}
                hint="Encrypted on this PC. It's never shown again."
              >
                <input
                  autoFocus
                  type="password"
                  autoComplete="off"
                  value={add.key}
                  onChange={(e) => (setAdd({ ...add, key: e.target.value }), setErr(""))}
                  className={cn(inputCls, "font-mono")}
                  placeholder="Paste your key"
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" kind="primary" disabled={busy === "add" || (!add.key.trim() && !add.key_optional)}>
                  {busy === "add" ? "Trying the key" : "Connect"}
                </Button>
                <Button kind="quiet" onClick={() => setAdd(null)}>
                  Cancel
                </Button>
                {/^https:/.test(add.keys_url || "") && (
                  <Button kind="quiet" icon="external" onClick={() => window.open(add.keys_url, "_blank")}>
                    Where do I get a key?
                  </Button>
                )}
              </div>
            </form>
          </div>
        )}
      </section>
      {srv && !srv.error && (
        <section className="flex flex-wrap items-center gap-4 border-t border-line-subtle pt-6">
          <div className="min-w-0 flex-1 basis-60">
            <H>Use your models in other apps</H>
            <p className="text-soft">Turn on the local address and point any OpenAI-compatible tool at it.</p>
            <code className="mt-1 block font-mono text-[12px] text-mute">{url}</code>
          </div>
          <Button
            size="sm"
            kind="quiet"
            icon="copy"
            onClick={() => navigator.clipboard.writeText(url).then(() => toast("Address copied."))}
          >
            Address
          </Button>
          {srv.key && (
            <Button
              size="sm"
              kind="quiet"
              icon="copy"
              onClick={() => navigator.clipboard.writeText(srv.key).then(() => toast("Key copied. Only apps on this PC can use it."))}
            >
              Its key
            </Button>
          )}
          <Switch
            on={!!srv.enabled}
            label="Local address"
            onChange={(v: any) => post("/api/openai-server", { enabled: v }).then(putSrv, (e) => toast(e.message))}
          />
        </section>
      )}
    </>
  );
}

/* ---------- Models that run on this PC ---------- */
const gb = (mb: number) => (mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`),
  FIT: any = {
    recommended: ["Runs well", "text-soft"],
    compatible: ["Runs", "text-soft"],
    tight: ["Slow", "text-ochre"],
    too_heavy: ["Too big", "text-ember"],
  };
const Spec = ({ k, v, sub, pct }: any) => (
  <div className="min-w-0">
    <div className="text-[12px] text-mute">{k}</div>
    <div className="font-display text-[22px] leading-7">{v}</div>
    <div className="truncate text-[12px] text-mute">{sub}</div>
    {pct !== undefined && <Bar value={pct / 100} tone="bg-sky" className="mt-2" />}
  </div>
);
export function RealLocal() {
  const { E, toast, set, go } = useApp(),
    [d, load] = useGet("/api/local-models"),
    [job, setJob] = useState<any>(null),
    [q, setQ] = useState(""),
    [hits, setHits] = useState<any>(null),
    [busy, setBusy] = useState(""),
    [all, setAll] = useState(false),
    m = useMachine(),
    now = m.now;
  useEffect(() => {
    if (d?.job?.active) setJob(d.job);
  }, [d]);
  useEffect(() => {
    if (!job?.active) return;
    const t = setTimeout(async () => {
      const j = await get("/api/local-models/job").catch(() => job);
      setJob(j);
      if (j.active) return;
      if (j.error && j.error !== "Cancelled.") toast(j.error);
      if (j.phase === "done") toast(j.label);
      load();
      E.keys();
    }, 900);
    return () => clearTimeout(t);
  }, [job]);
  if (!d) return <Wait>Looking at this PC</Wait>;
  if (d.error)
    return (
      <p role="alert" className="text-ember">
        {d.error}
      </p>
    );
  const hw = d.hardware || {},
    start = (body: any, path = "download") =>
      post(`/api/local-models/${path}`, { ...body, switch_to_own: false }).then(
        () => setJob({ active: true, label: "Starting", pct: 0 }),
        (e) => toast(e.message),
      );
  const chat = async (model: string, path?: string) => {
    if (path && !(d.llama_running && d.llama_active_model === model)) {
      await start({ path }, "run-gguf");
      for (let i = 0; i < 90; i++) {
        await new Promise((ok) => setTimeout(ok, 1000));
        const j = await get("/api/local-models/job");
        if (j.error) return toast(j.error);
        if (j.phase === "done") break;
      }
    } else if (!path) {
      setBusy(model);
      try {
        await post("/api/local-models/activate", { switch_to_own: false });
      } catch (e: any) {
        setBusy("");
        return toast(e.message);
      }
      setBusy("");
    }
    await E.keys();
    set({ source: "local", mode: "direct", a: model });
    go({ name: "home" });
  };
  const find = async (e: any) => {
    e.preventDefault();
    if (!q.trim()) return setHits(null);
    setBusy("search");
    setHits(await get("/api/local-models/search?limit=8&q=" + encodeURIComponent(q)).catch((x) => ({ error: x.message })));
    setBusy("");
  };
  const Card = ({ x, url }: any) => {
    const [fit, tone] = FIT[x.fit] || ["", ""],
      on = job?.active && (job.label || "").includes(x.name);
    return (
      <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line-subtle py-4">
        <div className="min-w-0 flex-1 basis-56">
          <p className="truncate text-[15px] font-semibold">{x.name}</p>
          <p className="text-pretty text-soft">{x.audience || [x.author, ...(x.traits || [])].filter(Boolean).join(", ")}</p>
          <p className="mt-0.5 text-[12px] text-mute" title={x.reason}>
            <span className={cn("font-medium", tone)}>{fit}</span>, {x.size_known === false ? "about " : ""}
            {gb(x.size_mb)} download, needs {x.needed_gb} GB of memory
          </p>
        </div>
        {on ? null : x.downloaded ? (
          <span className="flex items-center gap-1.5 text-[12px] text-laurel">
            <Icon name="check" size={13} /> On this PC
          </span>
        ) : !url && x.page_url ? (
          <Button size="sm" icon="external" onClick={() => window.open(x.page_url, "_blank")}>
            See its page
          </Button>
        ) : (
          <Button
            size="sm"
            icon="download"
            disabled={job?.active || x.fit === "too_heavy"}
            onClick={() => start(url ? { url: x.url } : { catalog_id: x.id })}
          >
            {x.fit === "too_heavy" ? "Won't fit" : "Download"}
          </Button>
        )}
      </li>
    );
  };
  const have = [
    ...(d.gguf_models || []).map((x: any) => ({ id: x.id || x.name, name: x.name, path: x.path, size: x.size_gb, by: "This app" })),
    ...(d.models || []).map((x: any) => ({ id: x.id, name: x.name, size: x.size_gb, by: "Ollama" })),
  ];
  return (
    <>
      <section className="rounded-lg bg-s2 p-5">
        <div className="grid grid-cols-2 gap-6 @min-[560px]:grid-cols-4">
          <Spec
            k="Graphics"
            v={hw.best_vram_gb ? `${hw.best_vram_gb} GB` : "Shared"}
            sub={hw.gpus?.[0]?.name || "No graphics card found"}
            pct={now?.card ? (100 * now.card.got) / now.card.all : undefined}
          />
          <Spec
            k="Memory"
            v={`${Math.round(hw.ram_total_gb || 0)} GB`}
            sub={now ? `${now.got.toFixed(1)} GB in use` : ""}
            pct={now ? (100 * now.got) / now.all : undefined}
          />
          <Spec k="Processor" v={`${hw.cores} cores`} sub={now ? `${Math.round(now.cpu)}% busy` : hw.cpu_name} pct={now?.cpu} />
          <Spec
            k="Models on this PC"
            v={have.length}
            sub={have.length ? gb(have.reduce((n, x) => n + (x.size || 0), 0) * 1024) : "None yet"}
          />
        </div>
      </section>
      {job?.active && (
        <section className="flex flex-wrap items-center gap-4 rounded-lg bg-s2 p-4">
          <Mark size={24} state="thinking" />
          <div className="min-w-0 flex-1 basis-56">
            <p className="truncate font-semibold">{job.label}</p>
            <Bar value={(job.pct || 0) / 100} tone="bg-sky" className="mt-2 h-1.5" />
            {job.total_bytes > 0 && (
              <p className="mt-1 text-[12px] tabular-nums text-mute">
                {gb(job.done_bytes / 1048576)} of {gb(job.total_bytes / 1048576)}
              </p>
            )}
          </div>
          {/download/.test(job.phase || "") && (
            <Button size="sm" kind="quiet" onClick={() => post("/api/local-models/cancel")}>
              Cancel
            </Button>
          )}
        </section>
      )}
      {have.length > 0 && (
        <section>
          <H right="Free, and they work offline">Ready to use</H>
          <ul>
            {have.map((x) => {
              const on = d.llama_running && x.path && [x.id, x.name].includes(d.llama_active_model);
              return (
                <li key={x.by + x.id} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-subtle py-2.5">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-semibold">{x.name}</p>
                    <p className="text-[12px] text-mute">
                      {x.by}
                      {x.size ? `, ${x.size} GB` : ""}
                      {on && <span className="text-laurel">, loaded</span>}
                    </p>
                  </div>
                  {on && (
                    <Button size="sm" onClick={() => post("/api/local-models/stop").then(load)}>
                      Unload
                    </Button>
                  )}
                  <Button size="sm" kind="primary" disabled={!!busy || job?.active} onClick={() => chat(x.id, x.path)}>
                    {busy === x.id ? "Starting Ollama" : "Chat"}
                  </Button>
                  {x.path?.startsWith(d.models_dir) && (
                    <IconButton
                      icon="trash"
                      danger
                      label={`Delete ${x.name}`}
                      onClick={() =>
                        toast(`Delete ${x.name} and free ${x.size} GB?`, "Delete", () =>
                          del(`/api/local-models/file/${encodeURIComponent(x.path.split(/[\\/]/).pop())}`).then(load, (e) =>
                            toast(e.message),
                          ),
                        )
                      }
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section>
        <H right="Checked against this PC">Picked for this PC</H>
        <ul>
          {(d.catalog || [])
            .filter((x: any) => all || x.fit !== "too_heavy")
            .map((x: any) => (
              <Card key={x.id} x={x} />
            ))}
        </ul>
        <div className="flex flex-wrap gap-2 pt-4">
          <Button
            icon="file"
            onClick={() =>
              post("/api/local-models/pick-gguf").then(
                (r) => r.path && start({ path: r.path }, "run-gguf"),
                (e) => toast(e.message),
              )
            }
          >
            Use a .gguf file you have
          </Button>
          <Button kind="quiet" onClick={() => setAll(!all)}>
            {all ? "Hide the ones that won't fit" : "Show the ones that won't fit"}
          </Button>
        </div>
      </section>
      <section>
        <H right="Hugging Face">Find another one</H>
        <form className="mt-1 flex gap-2" onSubmit={find}>
          <Search value={q} onChange={setQ} placeholder="Try qwen coder, or llama vision" />
          <Button type="submit" disabled={busy === "search"} className="h-9">
            {busy === "search" ? "Looking" : "Search"}
          </Button>
        </form>
        {hits?.error && (
          <p role="alert" className="mt-3 text-ember">
            {hits.error}
          </p>
        )}
        {hits?.results && (
          <ul>
            {hits.results.map((x: any) => (
              <Card key={x.id} x={x} url={x.url} />
            ))}
          </ul>
        )}
        {hits?.results?.length === 0 && <p className="mt-3 text-mute">Nothing found for "{hits.query}".</p>}
      </section>
    </>
  );
}
