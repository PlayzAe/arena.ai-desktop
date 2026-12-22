import { useEffect, useRef } from "react";
import { get, LIVE, post, stream, upload } from "./api";
import { apply, cite, lane, saved, withQuote } from "./turns";
import { CATALOG, chosen, CONNECTORS, kindOf, MODELS, REPOS, SKILLS } from "./data";

/* The engine calls things by its own names. */
const MODE: any = { battle: "battle", direct: "direct", side: "side-by-side", merge: "merge", agent: "agent" };
const FROM: any = { "side-by-side": "side", battle: "battle", direct: "direct", merge: "merge", agent: "agent" };
const IDS = new Map<string, string>(); // model name -> the id the engine expects. arena.ai gives one model a different id for each kind
export const idOf = (name: string, kind = "text") => IDS.get(`${kind} ${name}`) || IDS.get(name);
const base = (p?: string) =>
  (p || "")
    .replace(/[\\/]+$/, "")
    .split(/[\\/]/)
    .pop() || "";
const up = (p?: string) => (p || "").replace(/[\\/]+$/, "").replace(/[\\/][^\\/]*$/, "");
const ago = (iso: string) => {
  const m = (Date.now() - new Date(iso).getTime()) / 60000;
  if (!isFinite(m)) return "";
  return m < 1
    ? "now"
    : m < 60
      ? `${Math.floor(m)} min ago`
      : m < 1440
        ? `${Math.floor(m / 60)} h ago`
        : m < 2880
          ? "Yesterday"
          : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
const put = (list: any[], next: any[]) => list.splice(0, list.length, ...next); // the screens hold on to these lists, so they are refilled in place

const chatOf = (c: any, old?: any) => ({
  turns: [],
  ...old,
  id: String(c.id),
  title: c.title || "New chat",
  mode: FROM[c.mode] || "direct",
  type: c.modality === "webdev" ? "code" : c.modality === "chat" || !c.modality ? "text" : c.modality,
  source: c.source === "byok" ? old?.source || "keys" : "arena",
  agentOn: c.mode === "agent" ? (c.agent_backend === "arena" ? "cloud" : old?.agentOn || "local") : undefined,
  folder: base(c.workspace) || null,
  path: c.workspace || "",
  arena: !!c.eval_id,
  group: old?.group ?? (c.pinned ? "pin" : undefined),
  when: ago(c.updated_at),
  ...(!old && c.needs_vote && { state: "vote" }),
  real: true,
});

/* Everything the screens can ask of the engine. It works on refs, so a long answer never holds on to old state. */
export function useEngine(app: any) {
  const now = useRef(app);
  now.current = app;
  const live = useRef<any>({});
  if (!live.current.api) live.current.api = LIVE ? make(now) : null;
  useEffect(() => (live.current.api ? live.current.api.start() : undefined), []);
  return live.current.api;
}

function make(now: any) {
  const A = () => now.current,
    set = (x: any) => A().set(x),
    toast = (...a: any[]) => A().toast(...a),
    oops = (e: any) => toast(e?.message || "That didn't work.");
  const running = new Map<string, any>(),
    chatPut = (id: string, p: any) =>
      set((o: any) => ({ chats: o.chats.map((c: any) => (c.id === id ? { ...c, ...(typeof p === "function" ? p(c) : p) } : c)) }));

  /* What the engine was last told, so a change on screen is sent once and an answer from it isn't sent back. */
  const told: any = { path: undefined, perm: undefined, who: undefined };
  const leaving = new Map<string, number>(); // deleted on screen, still on disk until "Undo" is gone

  const chats = async () => {
    const l = await get("/api/chats");
    set((o: any) => {
      const old = new Map(o.chats.map((c: any) => [c.id, c])),
        seats = { ...o.seats, ...Object.fromEntries(o.chats.filter((c: any) => c.real).map((c: any) => [c.id, c.group])) },
        order = [...o.chats.map((c: any) => c.id), ...Object.keys(o.seats || {})],
        rank = (c: any) => (c.group ? order.indexOf(c.id) : -1),
        mine = (l as any[])
          .filter((c) => !leaving.has(String(c.id)))
          .map((c) => {
            const id = String(c.id),
              x = chatOf(c, old.get(id));
            return {
              ...x,
              folder: x.folder || o.repoOf?.[id]?.split("/")[1] || null,
              group: id in seats ? seats[id] : x.group,
              title: o.names?.[id] || x.title,
            };
          })
          .sort((a, b) => rank(a) - rank(b)),
        ids = new Set(mine.map((c) => c.id));
      // A message that never got through isn't on disk. It stays on screen with its reason, ready to try again.
      return { chats: [...o.chats.filter((c: any) => !ids.has(c.id) && (running.has(c.id) || c.turns?.at(-1)?.error)), ...mine] };
    });
  };
  const status = async (fresh = false) => {
    const s = await get("/api/status" + (fresh ? "?refresh=1" : ""));
    const mode =
      ({ default: "ask", acceptEdits: "edits", auto: "auto", plan: "plan", bypass: "bypass", bypassPermissions: "bypass" } as any)[
        s.permission_mode
      ] || "ask";
    // The engine learns who is signed in a moment after it starts, and chats and models depend on that.
    const who = `${!!s.authenticated} ${s.current_account_id || ""}`;
    if (who !== told.who) {
      told.who = who;
      chats().catch(() => (told.who = undefined));
      if (s.authenticated) (models().catch(() => {}), github().catch(() => {}));
      credits();
    }
    if (s.authenticated && !A().s.credits) credits(); // arena.ai's page may not have been ready the first time
    const busy = new Set((s.generating_chat_ids || []).map(String)),
      pause = (s.accounts || []).find((a: any) => a.id === s.current_account_id)?.paused_until || 0;
    set((o: any) => ({
      // The pause belongs to the account, so it follows you when you restart or switch.
      limit: pause > Date.now() ? pause : told.paid !== s.current_account_id ? 0 : o.limit,
      signedIn: !!s.authenticated,
      me: s.authenticated ? { email: s.email || "", name: s.full_name || "", picture: s.avatar_url || "" } : null,
      accounts: s.accounts || [],
      net: {
        loading: !!(s.loading || s.engine_loading),
        offline: !!s.offline,
        trouble: s.arena_unavailable || "",
        state: s.arena_status || null,
      },
      challenge: s.engine?.challenge || told.check ? o.challenge || { message: "" } : null, // a waiting answer knows before the status does
      ...(mode !== told.perm && { perm: (told.perm = mode) }),
      version: s.app_version,
      chats: busy.size ? o.chats.map((c: any) => (busy.has(c.id) && !running.has(c.id) ? { ...c, state: "running" } : c)) : o.chats,
    }));
    told.paid = s.current_account_id;
    if (s.pending_permissions > 0)
      set({ asking: await get("/api/permissions").then((r) => (Array.isArray(r) ? r : r.pending || r.permissions || [])) });
    return s;
  };
  const models = async (force = false) => {
    const kinds = [
        ["text", "text"],
        ["code", "code"],
        ["search", "search"],
        ["image", "text-to-image"],
      ],
      lists = await Promise.all(kinds.map(([m]) => get(`/api/models?mode=direct&modality=${m}${force ? "&force=1" : ""}`).catch(() => []))),
      all = new Map<string, any>();
    lists.forEach((l, i) =>
      (Array.isArray(l) ? l : []).forEach((m: any) => {
        IDS.set(`${kinds[i][1]} ${m.name}`, m.id);
        if (m.name === "Max") return; // arena.ai's own picker; the menus add it by hand
        const cap = m.capabilities || {},
          on = (x: any) => Object.keys(x || {}).filter((k) => x[k]);
        const e = all.get(m.name) || {
          n: m.name,
          o: m.org,
          p: !!m.premium,
          k: {},
          i: on(cap.inputCapabilities),
          u: on(cap.outputCapabilities),
        };
        e.k[kinds[i][1]] = m.rank ?? null;
        all.set(m.name, e);
      }),
    );
    if (!all.size) return;
    put(CATALOG, [...all.values()]);
    put(
      MODELS.arena,
      CATALOG.filter((m) => m.k.text !== undefined).map((m) => [m.n, m.n, m.o, m]),
    );
    set((o: any) => ({
      modelsAt: Date.now(),
      ...(!all.has(o.a) && { a: MODELS.arena.find((m: any) => !m[3].p)?.[1] || o.a }),
      ...(!all.has(o.b) && { b: MODELS.arena.filter((m: any) => !m[3].p)[1]?.[1] || o.b }),
    }));
  };
  const isLocal = (p: any) => /127\.0\.0\.1|localhost/.test(p?.base_url || "");
  const keys = async (r?: any) => {
    r = r || (await get("/api/providers"));
    const by = new Map((r.providers || []).map((p: any) => [p.id, p])),
      row = (m: any) => (IDS.set(m.id, m.uid), [m.uid, m.id, m.provider_name || m.org || ""]);
    put(MODELS.keys, (r.models || []).filter((m: any) => !isLocal(by.get(m.provider))).map(row));
    put(MODELS.local, (r.models || []).filter((m: any) => isLocal(by.get(m.provider))).map(row));
    set({ providers: r.providers || [], presets: r.presets || [], own: r.onboarding });
    return r;
  };
  /* The folder on screen is the one the engine works in. On the very first start, the engine's saved folder wins. */
  const place = async () => {
    const g = await get("/api/workspace/git").catch(() => ({}));
    set({ git: g, ...(g.branch && { branch: g.branch }) });
  };
  const root = () =>
    get("/api/workspace").then(
      (w) => set({ root: w.panel_root }),
      () => {},
    ); // files are read by their place inside this
  const addFolder = (path: string) =>
    set((o: any) => {
      const known = o.folders.find((f: any) => f.path === path),
        name =
          known?.name ||
          (o.folders.some((f: any) => f.name === base(path)) ? `${base(path)} (${base(up(path)) || path})` : base(path) || path);
      return { folder: name, useRepo: false, need: null, folders: known ? o.folders : [{ name, at: up(path), path }, ...o.folders] };
    });
  const whereIs = (s: any) => s.folders.find((f: any) => f.name === s.folder)?.path || "";
  const tell = async () => {
    const { s } = A();
    if (told.path === undefined) return;
    const path = whereIs(s);
    if (path !== told.path) {
      const was = told.path;
      told.path = path;
      try {
        await post("/api/workspace/set", path ? { path } : { clear: true });
        place();
        root();
      } catch (e: any) {
        told.path = was;
        set((o: any) => ({
          folder: null,
          folders: e.status === 400 || e.status === 404 ? o.folders.filter((f: any) => f.path !== path) : o.folders,
        }));
        toast(e.message);
      }
    }
    if (told.perm !== undefined && s.perm !== told.perm) {
      told.perm = s.perm;
      post("/api/permission-mode", {
        mode: ({ ask: "default", edits: "acceptEdits", auto: "auto", plan: "plan", bypass: "bypassPermissions" } as any)[s.perm],
      }).catch(oops);
    }
  };
  const plugins = async () => {
    const r = await get("/api/connectors"),
      on = new Map((r.servers || []).map((s: any) => [s.preset_id || s.name, s]));
    set((o: any) => {
      const servers: any = {},
        real: any = {};
      (r.presets || []).forEach((p: any) => {
        const c = CONNECTORS.find((x) => x.name === p.name) as any,
          s: any = on.get(p.id);
        if (!c) return;
        c.preset = p;
        if (s) ((servers[c.id] = !!s.enabled), (real[c.id] = s));
      });
      return { ...o, servers, real };
    });
  };
  const skills = async () => {
    const r = await get("/api/skills?all=1"),
      l = Array.isArray(r) ? r : r.skills || [];
    put(
      SKILLS,
      l.map((k: any) => ({
        id: k.slug,
        name: k.name || k.slug,
        desc: k.description || "",
        size: k.chars ?? (k.tokens_est || 0) * 4,
        with: !!k.builtin,
        by: k.builtin ? "Arena Desktop" : k.source || "this PC",
      })),
    );
    set({ skills: Object.fromEntries(l.map((k: any) => [k.slug, k.enabled !== false])) });
  };
  /* Every repository arena.ai's agent may use, newest first. */
  const github = async () => {
    const r = await get("/api/coding?repos=1");
    if (r.status === "unknown") return r;
    put(
      REPOS,
      (r.repos || []).map((x: any) => ({ n: x.name, lock: x.private, id: x.id, branch: x.branch, about: x.about })),
    );
    set((o: any) => {
      const on = REPOS.map((x) => x.n);
      return {
        github: r.status === "connected",
        gh: { user: on[0]?.split("/")[0] || "", on },
        repo: o.repo === "none" || on.includes(o.repo) ? o.repo : on[0] || "",
      };
    });
    return r;
  };
  /* Branch, pull request, changed files and checks of an agent chat. Checks take a while, so it looks again until they end. */
  const coding = async (id: string, again = 40) => {
    const r = await get(`/api/chats/${encodeURIComponent(id)}/coding`).catch(() => null);
    if (!r?.repo) return;
    set((o: any) => ({ coding: { ...o.coding, [id]: r }, repoOf: { ...o.repoOf, [id]: r.repo } }));
    if (again && r.pr && (!r.checks.length || r.checks.some((c: any) => /pending|queued|in_progress/.test(c.state))))
      setTimeout(() => A().chat?.id === id && coding(id, r.checks.length ? again - 1 : Math.min(again - 1, 4)), 15000);
  };
  const credits = () =>
    get("/api/usage/pulse")
      .then((p) => set({ credits: p.ok ? { used: 100 - p.left, reset: p.reset } : null }))
      .catch(() => {});

  /* ---------- One answer, from send to done ---------- */
  async function send(q: string, a: string, b: string, { files = [], skills: use = [], quote }: any = {}) {
    const { s, chat } = A(),
      own = s.source !== "arena",
      cont = chat?.real && chat.source === s.source && (chat.mode === s.mode || s.mode === "direct") ? chat : null,
      mode = cont && chat.mode === "battle" && s.mode === "direct" ? "direct" : s.mode,
      two = ["battle", "side", "merge"].includes(mode),
      modality = mode === "agent" ? "text" : s.type === "auto" ? (mode === "battle" && !own ? "auto" : "text") : s.type,
      named = mode !== "battle";
    if (!own && !s.signedIn) return set({ dialog: "signin", draft: q });
    const turn: any = {
      kind: "real",
      quote,
      mode,
      q,
      skills: use,
      att: files,
      live: true,
      named,
      at: Date.now(),
      lanes: {
        a: lane(named && mode !== "agent" ? a : "", true),
        ...(two && { b: lane(named ? b : "", true) }),
        ...(mode === "merge" && { m: lane(a, true) }),
      },
    };
    let id = cont?.id;
    try {
      if (own && s.own !== "own") await post("/api/onboarding", { choice: "own" });
      if (!own && s.own === "own") await post("/api/onboarding", { choice: "arena" });
      set({ own: own ? "own" : "arena" });
      if (!id && s.home && (modality === "code" || (mode === "agent" && s.agentOn !== "cloud")) && whereIs(s) === s.home) {
        // In the default folder every project gets a folder of its own, so two of them never mix.
        told.path = (await post("/api/workspace/set", { new: q })).workspace;
        addFolder(told.path);
        root();
      }
      if (!id) {
        id = String((await post("/api/new")).chat_id);
        set((o: any) => ({
          route: { name: "chat", id },
          chats: [
            {
              id,
              title: q.length > 46 ? q.slice(0, 44).replace(/\s\S*$/, "") : q,
              source: o.source,
              mode,
              type: modality === "auto" ? "auto" : modality,
              agentOn: mode === "agent" ? o.agentOn : undefined,
              folder: o.folder,
              state: "running",
              when: "now",
              real: true,
              loaded: true,
              turns: [turn],
            },
            ...o.chats,
          ],
        }));
      } else chatPut(id, (c: any) => ({ mode, state: "running", cut: null, turns: [...c.turns, turn] }));
      const kind = mode === "agent" && s.agentOn === "cloud" ? "agent" : "evaluation",
        att = await Promise.all(files.filter((f: any) => f.file).map((f: any) => upload(f.file, kind, modality))),
        refs = files.filter((f: any) => f.work).map((f: any) => f.name),
        body: any = {
          message: `${use[0] ? `/${use[0]} ` : ""}${withQuote(q, quote)}${refs.length ? `\n\nFiles: ${refs.join(", ")}` : ""}`,
          chat_id: id,
          mode: MODE[mode],
          modality,
          tools: !!(s.sync && s.folder),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        };
      if (mode === "agent") body.agent_backend = s.agentOn === "cloud" && !own ? "arena" : "local";
      if (body.agent_backend === "arena" && !cont) {
        const r: any = REPOS.find((x) => x.n === s.repo);
        if (r) {
          body.repo = { id: r.id, name: r.n, branch: s.branches?.[r.n] || r.branch };
          set((o: any) => ({ repoOf: { ...o.repoOf, [id!]: r.n } }));
        }
      }
      if (att.length) body.attachments = att.map(({ ok: _, ...x }: any) => x.attachment || x);
      if (["direct", "side", "merge"].includes(mode) || (own && !two)) body.model_id = idOf(a, kindOf(modality));
      if (["side", "merge"].includes(mode)) body.model_id_b = idOf(b, kindOf(modality));
      await listen(id!, turn, body);
    } catch (e: any) {
      if (e?.name !== "AbortError") turn.error = turn.error || { t: "That didn't send", d: e.message };
      finish(id, turn);
    }
  }
  /* Events arrive faster than anyone can read, so the screen is redrawn a few times a second, not once per word. */
  async function listen(id: string, turn: any, body: any) {
    const stop = new AbortController();
    let due = 0;
    const draw = () => {
      due = 0;
      chatPut(id, (c: any) => ({
        turns: c.turns.map((t: any) =>
          t.at === turn.at
            ? {
                ...turn,
                lanes: Object.fromEntries(
                  Object.entries(turn.lanes).map(([k, l]: any) => [k, { ...l, parts: l.parts.map((p: any) => ({ ...p })) }]),
                ),
              }
            : t,
        ),
      }));
    };
    const soon = () => (due = due || window.setTimeout(draw, 70));
    running.set(id, { stop, turn });
    try {
      await stream(
        "/api/chat",
        (e) => {
          const r = apply(turn, e);
          soon();
          if (!r) return;
          if (r.limited) set({ limit: Date.now() + r.limited * 1000 });
          if (r.models) models(true).catch(() => {});
          if (r.permission) {
            const p = r.permission.permission || r.permission.data || r.permission;
            set((o: any) => ({ asking: [...o.asking.filter((x: any) => x.id !== p.id), { ...p, chat_id: String(p.chat_id || id) }] }));
            chatPut(id, { state: "ask" });
          }
          if (r.permission_done) settle("asking", r.permission_done.id ?? r.permission_done.permission_id, id);
          if (r.question)
            (set((o: any) => ({
              questions: [
                ...o.questions.filter((x: any) => x.id !== r.question.id),
                { ...r.question, chat_id: String(r.question.chat_id || id) },
              ],
            })),
              chatPut(id, { state: "ask" }));
          if (r.question_done) settle("questions", r.question_done.id, id);
          if (r.challenge) ((told.check = id), set({ challenge: { kind: r.challenge.kind, message: r.challenge.message || "" } }));
          if (r.challenge_done) ((told.check = undefined), set({ challenge: null }));
          if (r.title) chatPut(id, { title: r.title.title || r.title.text });
          if (r.usage) credits();
          if (r.chats_changed) chats().catch(() => {});
        },
        stop.signal,
        body,
      );
    } finally {
      clearTimeout(due);
      finish(id, turn);
    }
  }
  const settle = (list: string, x: any, id: string) => (
    set((o: any) => ({ [list]: o[list].filter((p: any) => String(p.id) !== String(x)) })),
    chatPut(id, { state: "running" })
  );
  function finish(id: string | undefined, turn: any) {
    turn.live = false;
    Object.values(turn.lanes).forEach((l: any) => ((l.live = false), cite(l)));
    if (!id) return void toast(turn.error?.d || "That didn't send.");
    if (told.check === id) ((told.check = undefined), set({ challenge: null }));
    running.delete(id);
    const { chat } = A(),
      empty = !turn.error && !turn.stopped && Object.values(turn.lanes).every((l: any) => !l.parts.length && !l.errors.length);
    if (empty) turn.error = { t: "Nothing came back", d: "The answer ended before it started. Try again." };
    const vote =
        turn.mode === "battle" &&
        !turn.error &&
        !turn.stopped &&
        turn.lanes.b &&
        !Object.values(turn.lanes).some((l: any) => l.errors.length),
      state = turn.error?.limit ? "limited" : turn.error ? "error" : vote ? "vote" : chat?.id === id ? null : "unread";
    chatPut(id, (c: any) => ({ state, turns: c.turns.map((t: any) => (t.at === turn.at ? { ...turn } : t)) }));
    if (document.hidden && !turn.stopped)
      post("/api/notify", { title: "Arena Desktop", text: turn.error ? "An answer didn't finish." : "Your answer is ready." }).catch(
        () => {},
      );
    chats().catch(() => {});
    if (turn.mode === "agent" && A().s.repoOf?.[id]) coding(id);
    // arena.ai writes a short title for a new chat a little later.
    [6, 20, 45, 100].forEach((n) => setTimeout(() => chats().catch(() => {}), n * 1000));
    credits();
  }

  return {
    start() {
      const go = (f: any) => f().catch(() => {});
      root();
      go(async () => {
        const [st, w] = [await get("/api/status"), await get("/api/workspace")];
        told.home = w.projects_dir;
        set({ home: w.projects_dir });
        if (st.workspace_chosen && w.exists) {
          told.path = w.workspace;
          if (!A().s.folder) addFolder(w.workspace);
        } else told.path = "";
        setTimeout(tell);
        // "Open in Arena Desktop" on a folder.
        (window as any).desktop?.folder?.((p: string) => (addFolder(p), set({ route: { name: "home" } })));
      });
      (go(status), go(models), go(keys), go(place), go(plugins), go(skills), credits());
      const t = setInterval(() => !document.hidden && go(status), 5000);
      return () => clearInterval(t);
    },
    github,
    coding,
    status,
    chats,
    models,
    keys,
    plugins,
    skills,
    place,
    send,
    async open(id: string) {
      const c = A().s.chats.find((x: any) => x.id === id);
      if ((c && (!c.real || c.loaded)) || running.has(id)) return;
      try {
        const d = await get(`/api/chats/${encodeURIComponent(id)}`);
        if (d.agent_backend === "arena") coding(id);
        chatPut(id, {
          loaded: true,
          turns: saved(d.messages || [], d.mode).map((t, i) => ({ ...t, at: t.at ?? i, named: FROM[d.mode] !== "battle" })),
          a: d.model_a,
          b: d.model_b,
        });
        // A chat brings its own folder along, so the next message works in the right place.
        if (d.workspace) addFolder(d.workspace);
        else set({ folder: null });
        // The message box continues this chat, in its own mode and with its own agent.
        const me = A().s.chats.find((x: any) => x.id === id);
        if (me && A().s.route.id === id)
          set({ mode: me.mode, type: me.type, source: me.source, ...(me.agentOn && { agentOn: me.agentOn }) });
      } catch (e) {
        chatPut(id, {
          loaded: true,
          turns: [{ kind: "real", at: 0, q: c?.title || "", lanes: {}, error: { t: "This chat didn't open", d: (e as Error).message } }],
        });
      }
    },
    /* A chat that so far only exists on arena.ai. The engine keeps a copy here, with its steps and pictures. */
    async openArena(e: any) {
      const r = await post(`/api/arena-chats/${encodeURIComponent(e.eval_id || e.id)}/open`, { type: e.type, title: e.title });
      await chats();
      A().go({ name: "chat", id: String(r.chat_id) });
    },
    /* The chat's project now lives in this folder. */
    async moved(id: string, path: string) {
      await chats();
      addFolder(path);
      chatPut(id, { path, folder: base(path) });
    },
    async stop(id: string) {
      const r = running.get(id);
      if (r) r.turn.stopped = true;
      await post("/api/stop", { chat_id: id }).catch(oops);
      setTimeout(() => running.get(id)?.stop.abort(), 4000);
    },
    /* Only ever called from a click: a vote goes into arena.ai's public rankings. */
    async vote(id: string, v: string) {
      const value = ({ a: "model_a", b: "model_b", tie: "tie", bad: "both_bad" } as any)[v];
      try {
        const r = await post(`/api/chats/${encodeURIComponent(id)}/vote`, { value });
        chatPut(id, (c: any) => ({
          state: null,
          turns: c.turns.map((t: any, i: number) =>
            t.lanes?.b
              ? {
                  ...t,
                  ...(i === c.turns.length - 1 && { vote: v }),
                  lanes: {
                    ...t.lanes,
                    a: { ...t.lanes.a, model: r.names?.a || t.lanes.a.model },
                    b: { ...t.lanes.b, model: r.names?.b || t.lanes.b.model },
                  },
                }
              : t,
          ),
        }));
        toast("Vote counted. Models are revealed.");
      } catch (e) {
        oops(e);
      }
    },
    decide: (p: any, d: string) =>
      post(`/api/permissions/${encodeURIComponent(p.id)}`, { decision: d })
        .then(() => settle("asking", p.id, p.chat_id))
        .catch(oops),
    answer: (p: any, text: string) =>
      post(`/api/questions/${encodeURIComponent(p.id)}`, { answer: text })
        .then(() => settle("questions", p.id, p.chat_id))
        .catch(oops),
    /* Removed from the list at once, from the disk when "Undo" is gone. */
    remove(id: string) {
      leaving.set(
        id,
        window.setTimeout(() => {
          post(`/api/chats/${encodeURIComponent(id)}/delete`)
            .catch(oops)
            .finally(() => leaving.delete(id));
        }, 9000),
      );
    },
    keep(id: string) {
      clearTimeout(leaving.get(id));
      leaving.delete(id);
    },
    pin: (id: string, pinned: boolean) => post(`/api/chats/${encodeURIComponent(id)}/pin`, { pinned }).catch(oops),
    async fork(id: string, end?: number) {
      const r = await post(`/api/chats/${encodeURIComponent(id)}/fork`, end === undefined ? {} : { message_index: end });
      await chats();
      return String(r.chat_id || r.id || "");
    },
    compact: (id: string) => post(`/api/chats/${encodeURIComponent(id)}/compact`),
    /* arena.ai can't shorten a chat, so going back makes a new one up to that point. The full chat stays in the list. */
    async rewind(c: any, i: number, what: string) {
      const later = c.turns.slice(i),
        points = later.flatMap((t: any) => Object.values(t.checkpoints || {})).reverse();
      if (what !== "chat") for (const id of points) await post(`/api/checkpoints/${encodeURIComponent(String(id))}/restore`);
      if (what === "files") return void toast("The files are back as they were before that message.");
      const q = c.turns[i].q;
      if (!i) A().go({ name: "home" });
      else {
        const r = await post(`/api/chats/${encodeURIComponent(c.id)}/fork`, { message_index: c.turns[i - 1].end });
        await chats();
        A().go({ name: "chat", id: String(r.chat_id) });
      }
      set({ draft: q });
      toast(
        i
          ? "You're back at that point, in a new chat. The full one is still in your list."
          : "A fresh start, with your first message ready to edit.",
      );
    },
    /* The same question again. A failed try is replaced, an answer stays. */
    again(c: any) {
      const t = c.turns.at(-1);
      if (!t) return;
      if (t.error) chatPut(c.id, (x: any) => ({ turns: x.turns.filter((y: any) => y !== t && y.at !== t.at) }));
      const { s } = A(),
        same = (k: "a" | "b") => (idOf(t.lanes[k]?.model, kindOf(s.type)) ? t.lanes[k].model : chosen(s, k));
      return send(t.q, same("a"), same("b"), {
        files: t.att,
        skills: t.skills,
        quote: t.quote,
      });
    },
    restore: (cid: string) => post(`/api/checkpoints/${encodeURIComponent(cid)}/restore`),
    tell,
    /* Your system's own folder window. */
    addFolder,
    async pick() {
      const p = await (window as any).desktop?.pickFolder?.();
      if (p) addFolder(p);
      return p;
    },
    /* No folder picked: a place of its own that installing, updating and removing the app never touch. */
    useHome() {
      const dir = A().s.home;
      if (dir) addFolder(dir);
    },
    /* Adding one keeps the account you're on: its session is saved, and `switchTo` brings it back. */
    login: (adding = false) => (adding ? post("/api/accounts/add") : post("/api/login", { method: "window" })),
    async switchTo(id: string) {
      try {
        await post("/api/accounts/switch", { id });
      } finally {
        await status(true).catch(() => {});
      }
    },
    loginPoll: () => get("/api/login/poll"),
    paste: (cookie: string) => post("/api/login", { method: "manual", cookie }),
    logout: () => post("/api/logout").then(() => status(true)),
    showArena: () => post("/api/engine/show").catch(oops),
    hideArena: () => ((told.check = undefined), post("/api/engine/hide").catch(() => {})),
  };
}
