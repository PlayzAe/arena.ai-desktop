import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Button, cn, Ctx, EASE, Icon, LogoCtx, Mark, useApp } from "./ui";
import { allowed, CHATS, CONNECTORS, GROUPS0, MODES, SOURCES, TEXT } from "./data";
import { DOCK0, DockGrid, fitOf, PARTS, RAIL, spotAt } from "./dock";
import { Panel, Terminal, TitleBar } from "./shell";
import { Sidebar } from "./sidebar";
import { Chat, Home, Rewind } from "./chat";
import { Installer } from "./installer";
import { FirstRun, GitHubConnect, Launch, PullDown, SignIn } from "./setup";
import { Automations, Models, Plugins } from "./pages";
import { Settings, SettingsNav } from "./settings";
import { accentOf, iconURL, modeOf, paintIcon, themeVars } from "./themes";
import { MARKS, markOf } from "./marks";
import { LIVE } from "./api";
import { useEngine } from "./live";
import { HumanCheck, RealSignIn } from "./real";
import { RealAutomations } from "./live-pages";
import { History } from "./history";
import { filesOf } from "./turns";
import { RealGitHub } from "./github";
export { Broken, Starting } from "./real";
import ActionSearchBar from "./vendor/kokonut/action-search-bar";
export { Installer };
export { MarkBoard } from "./marks";

const FONTS = {
  ui: '"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif',
  code: '"Cascadia Code","Cascadia Mono",Consolas,"SFMono-Regular","Liberation Mono",monospace',
};
const PREFS = {
  theme: "dark",
  accent: "",
  system: false,
  uiFont: "",
  codeFont: "",
  termFont: "",
  discord: true,
  discordNames: true,
  textSize: 15,
  zoom: 100,
  reduceMotion: false,
  smooth: true,
  reasoning: false,
  layout: "folders",
  starters: true,
  spell: true,
  followUp: "queue",
  keepPanel: false,
  background: true,
  login: false,
  meter: true,
  intro: true,
};
const at = (name: string, x: any = {}) => ({ route: { name, ...x } }),
  chatAt = (id: string, x: any = {}) => ({ route: { name: "chat", id }, ...x }),
  setAt = (page: string) => at("settings", { page });
const WAIT = 29 * 60000; // how long the sample pause lasts
/* Every board in the design file is this same app, opened at a different place. */
const SCREENS: any = {
  home: {},
  launch: { launch: 1 },
  small: { ...chatAt("search"), dock: { ...DOCK0, side: { ...DOCK0.side, w: RAIL } } },
  slash: { draft: "/" },
  answer: chatAt("search"),
  failed: chatAt("lost"),
  limited: chatAt("limited", { limit: Date.now() + WAIT }),
  files: chatAt("code", { panel: "files" }),
  pull: chatAt("repo", { dialog: { kind: "pull", repo: "PlayzAe/arena.ai-desktop", branch: true } }),
  skills: { ...at("plugins"), tab: "skills" },
  folders: setAt("folder"),
  agenthome: { mode: "agent", agentOn: "cloud", github: false },
  codehome: { type: "code", folder: null, need: "folder", draft: "Build a tip calculator I can use on my phone." },
  battle: chatAt("onions"),
  code: chatAt("code"),
  image: chatAt("boat"),
  side: chatAt("dinner"),
  direct: chatAt("lit"),
  merge: chatAt("script"),
  repo: chatAt("repo", { panel: "changes" }),
  agent: chatAt("auth", { panel: "context" }),
  preview: chatAt("timer", { panel: "preview" }),
  subagents: chatAt("mcp", { terminal: true }),
  rewind: chatAt("auth", { dialog: { kind: "rewind", i: 0 } }),
  ask: chatAt("lit", { panel: "ask", quote: "Group the studies by what they argue, not by who wrote them." }),
  snapped: chatAt("repo", {
    panel: "changes",
    terminal: true,
    dock: { side: { at: "right", w: 250, h: 264 }, panel: { at: "left", w: 470, h: 300 }, term: { at: "bottom", w: 420, h: 210 } },
  }),
  plugins: at("plugins"),
  automations: at("automations"),
  models: at("models"),
  keys: { ...at("models"), source: "keys" },
  local: { ...at("models"), source: "local" },
  appearance: setAt("appearance"),
  layout: setAt("layout"),
  settings: setAt("preferences"),
  persona: setAt("persona"),
  memory: setAt("memory"),
  updates: setAt("updates"),
  usage: setAt("usage"),
  permissions: setAt("permissions"),
  signin: { dialog: "signin", signedIn: false },
  github: { dialog: "github", mode: "agent", agentOn: "cloud", github: false },
  firstrun: { firstRun: true },
  palette: { palette: true },
};
const follow = (c: any) => {
  const t = c.turns[c.turns.length - 1] || {},
    open = t.kind !== "image" && t.kind !== "code";
  return {
    source: c.source,
    mode: c.mode,
    type: c.type || "auto",
    folder: c.folder,
    useRepo: false,
    need: null,
    ...(c.agentOn && { agentOn: c.agentOn }),
    ...(t.a?.model && open && (t.named || t.kind !== "lanes") && { a: t.a.model }),
    ...(t.b?.model && (t.named || t.kind === "merge") && { b: t.b.model }),
  };
};

/* A page keeps its own chat while it fades out, even after the app has moved on or the chat was deleted. */
function ChatPage({ id }: any) {
  const app = useApp(),
    keep = useRef<any>(null),
    now = app.s.chats.find((c: any) => c.id === id);
  if (now) keep.current = now;
  return (
    keep.current && (
      <Ctx.Provider value={{ ...app, chat: keep.current }}>
        <Chat />
      </Ctx.Provider>
    )
  );
}
/* If one page breaks, the rest of the app stays usable. */
class Guard extends React.Component<any, any> {
  state = { broke: false };
  static getDerivedStateFromError() {
    return { broke: true };
  }
  render() {
    if (!this.state.broke) return this.props.children;
    return (
      <div role="alert" className="grid h-full place-items-center rounded-[10px] bg-s1 p-6">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <Mark size={44} state="error" />
          <h1 className="text-[17px] font-semibold">This page stopped working</h1>
          <p className="text-soft">Your chats are safe. Try the page again, or reload the app with Ctrl R.</p>
          <Button kind="primary" onClick={() => this.setState({ broke: false })}>
            Try again
          </Button>
        </div>
      </div>
    );
  }
}

/* What Discord may show: the kind of work, and the project and file unless you turn names off. Never what you wrote. */
export const doingNow = (s: any, chat: any) => {
  if (!s.prefs.discord) return null;
  const c = s.chats.find((x: any) => x.state === "running") || (s.route.name === "chat" ? chat : null),
    names = s.prefs.discordNames,
    project = names && (s.repoOf?.[c?.id] || c?.folder),
    file = names && c?.state === "running" && filesOf(c.turns?.slice(-1)).at(-1)?.path.split("/").pop(),
    kind = !c
      ? "Between chats"
      : c.mode === "agent"
        ? "Working with an agent"
        : c.mode === "battle"
          ? "Judging an AI battle"
          : c.type === "image"
            ? "Making pictures"
            : c.type === "code"
              ? "Building something"
              : c.type === "search"
                ? "Searching the web"
                : c.mode === "side"
                  ? "Comparing two models"
                  : "Chatting with AI";
  return {
    details: project && c.mode !== "battle" ? `${kind === "Building something" ? "Building" : kind + " on"} ${project}` : kind,
    state: file ? `Editing ${file}` : c?.state === "running" ? "Waiting for the answer" : undefined,
  };
};
/* What the app remembers between starts. Chats and settings that matter to the engine live with the engine. */
const KEEP = [
  "picks",
  "prefs",
  "dock",
  "logo",
  "groups",
  "folders",
  "folder",
  "persona",
  "source",
  "mode",
  "type",
  "a",
  "b",
  "agentOn",
  "sync",
  "setUp",
  "names",
  "repo",
  "repoOf",
  "branches",
  "personas",
];
const remembered = () => {
  try {
    return JSON.parse((window as any).desktop?.saved || "{}");
  } catch {
    return {};
  }
};
const fresh = () => {
  const m = remembered();
  return {
    chats: [],
    groups: [{ id: "pin", name: "Pinned", top: true }],
    signedIn: false,
    me: null,
    github: false,
    gh: { user: "", on: [] },
    repo: "",
    pulled: {},
    folder: null,
    folders: [],
    servers: {},
    skills: {},
    asking: [],
    questions: [],
    providers: [],
    net: { loading: true },
    launch: 1,
    ...m,
    prefs: { ...PREFS, background: false, ...m.prefs },
    firstRun: !m.setUp,
    need: null,
  };
};

export function App({ screen = "home", theme, logo = "a", layout }: any) {
  const [s, setS] = useState<any>(() => {
    const p = SCREENS[screen] || {},
      route = p.route || { name: "home" },
      first: any = CHATS.find((c: any) => c.id === route.id),
      on = CONNECTORS.filter((c) => ["Filesystem", "Git", "GitHub"].includes(c.name));
    return {
      hist: [route],
      hi: 0,
      source: "arena",
      signedIn: true,
      chats: CHATS,
      groups: GROUPS0,
      mode: "battle",
      type: "auto",
      agentOn: "cloud",
      github: true,
      gh: { user: "PlayzAe", on: ["PlayzAe/arena.ai-desktop", "PlayzAe/playz_anime", "PlayzAe/test"] },
      repo: "PlayzAe/arena.ai-desktop",
      branch: "main",
      pulled: { "PlayzAe/arena.ai-desktop": "arena.ai-desktop" },
      a: "gemini-3.8-flash-high",
      b: "claude-sonnet-5-5-high",
      folder: "arena.ai-desktop",
      folders: [
        { name: "arena.ai-desktop", at: "Desktop" },
        { name: "tip-calculator", at: "D:\\code" },
        { name: "shop-api", at: "Documents\\work" },
      ],
      perm: "ask",
      sync: true,
      persona: "Default",
      logo,
      dock: DOCK0,
      sidebar: layout !== "tabs" && window.innerWidth >= 640,
      panel: null,
      terminal: false,
      shells: { tabs: [], on: null },
      limit: 0,
      review: {},
      asks: {},
      palette: false,
      dialog: null,
      need: null,
      draft: "",
      toasts: [],
      budget: 20,
      servers: Object.fromEntries(on.map((c, i) => [c.id, i !== 1])),
      skills: { ponytail: true, "final-year-project": true, "universal-deep-research": true },
      prefs: { ...PREFS, ...(theme && { theme }), ...(layout && { layout }) },
      ...(first && follow(first)),
      ...p,
      ...(window.innerWidth < 640 && route.name === "chat" && !["ask", "agent", "preview", "repo"].includes(screen) && { panel: null }),
      route,
      ...(LIVE && fresh()),
    };
  });
  const root = useRef<HTMLDivElement>(null),
    bodyRef = useRef<HTMLDivElement>(null),
    [W, setW] = useState(() => Math.round(window.innerWidth / (s.prefs.zoom / 100))),
    [sys, setSys] = useState("dark");
  const set = (x: any) =>
    setS((o: any) => {
      const p = typeof x === "function" ? x(o) : x;
      if (p.route && !p.hist) {
        const hist = [...o.hist.slice(0, o.hi + 1), p.route].slice(-40);
        return allowed({ ...o, ...p, hist, hi: hist.length - 1 }, o);
      }
      return allowed({ ...o, ...p }, o);
    });
  const setPref = (k: string, v: any) =>
      setS((o: any) => ({ ...o, prefs: { ...o.prefs, [k]: v }, ...(k === "layout" && { sidebar: v !== "tabs" }) })),
    step = (d: number) =>
      setS((o: any) => {
        const hi = Math.min(o.hist.length - 1, Math.max(0, o.hi + d));
        return { ...o, hi, route: o.hist[hi] };
      });
  const toast = (text: string, act?: string, fn?: any) => {
    const id = Math.random(),
      off = () => setS((o: any) => ({ ...o, toasts: o.toasts.filter((t: any) => t.id !== id) }));
    setS((o: any) => ({
      ...o,
      toasts: [
        ...o.toasts.slice(-2),
        {
          id,
          text,
          act,
          fn: () => {
            off();
            fn?.();
          },
        },
      ],
    }));
    setTimeout(off, act ? 7000 : 4000);
  };
  const r = s.route.name,
    settings = r === "settings",
    pane = r === "chat" || r === "home",
    open = { side: settings ? W >= 640 : s.sidebar, panel: !!s.panel && pane, term: s.terminal && pane },
    fit = fitOf(W, s.dock, open);
  const chat = r === "chat" ? s.chats.find((c: any) => c.id === s.route.id) : null;
  const patchChat = (id: string, p: any) => set((o: any) => ({ chats: o.chats.map((c: any) => (c.id === id ? { ...c, ...p } : c)) }));
  const patchTurn = (id: string, p: any, state?: any) =>
    set((o: any) => ({
      chats: o.chats.map((c: any) =>
        c.id !== id
          ? c
          : {
              ...c,
              ...(state !== undefined && { state }),
              turns: c.turns.map((t: any, i: number) => (i === c.turns.length - 1 ? { ...t, ...p } : t)),
            },
      ),
    }));
  const E = useEngine({ s, set, toast, chat, go: (r: any) => goto(r) });
  useEffect(() => {
    if (!LIVE) return;
    const t = setTimeout(
      () =>
        (window as any).desktop?.save?.(
          JSON.stringify({
            ...Object.fromEntries(KEEP.map((k) => [k, s[k]])),
            seats: s.chats.length ? Object.fromEntries(s.chats.filter((c: any) => c.group).map((c: any) => [c.id, c.group])) : s.seats,
          }),
        ),
      600,
    );
    return () => clearTimeout(t);
  }, [...KEEP.map((k) => s[k]), s.chats]);
  useEffect(() => void E?.tell(), [s.folder, s.perm, s.folders]);
  useEffect(() => {
    if (LIVE) (window as any).desktop?.life?.(s.prefs);
  }, [s.prefs.login, s.prefs.background]);
  const doing = E && doingNow(s, chat);
  useEffect(() => {
    if (LIVE) (window as any).desktop?.activity?.(doing && { ...doing, logo: markOf(s.logo) });
  }, [JSON.stringify(doing), s.logo]);
  const goto = (route: any) => {
    if (E && route.name === "chat") E.open(route.id);
    const c = route.name === "chat" && s.chats.find((x: any) => x.id === route.id);
    set((o: any) => ({
      route,
      palette: false,
      need: null,
      ...(!E && c?.state === "limited" && o.limit < Date.now() && { limit: Date.now() + WAIT }),
      ...(fit.small && { sidebar: false }),
      ...(c && {
        ...follow(c),
        chats: o.chats.map((x: any) => (x.id === c.id && x.state === "unread" ? { ...x, state: null } : x)),
        panel: fit.small ? null : c.panel || (o.prefs.keepPanel ? o.panel : null),
      }),
    }));
  };
  const send = (q: string, A: string, B: string, { files = [], skills = [], quote }: any = {}) => {
    if (E) return void E.send(q, A, B, { files, skills, quote });
    const foot = s.source === "keys" ? "About $0.0006" : s.source === "local" ? "31 words a second on your graphics card" : undefined,
      a = { model: A, text: TEXT.previewA, foot },
      b = { model: B, text: TEXT.previewB, foot },
      code = s.type === "code" && s.mode !== "agent" && s.mode !== "direct";
    const turn: any = code
      ? {
          kind: "code",
          files: 2,
          a: { model: s.mode === "battle" ? "claude-sonnet-5-5-high" : A },
          b: { model: s.mode === "battle" ? "deepseek-v4.1-flash-max" : B },
          named: s.mode !== "battle",
        }
      : {
          battle: { kind: "lanes", a, b },
          side: { kind: "lanes", named: true, a, b },
          direct: { kind: "single", a: { ...a, text: TEXT.previewA.split("\n\n")[0] } },
          merge: { kind: "merge", stage: 0, a, b, m: { model: A, text: TEXT.previewM } },
          agent: { kind: "agent", script: "new", step: 2 },
        }[s.mode as string];
    Object.assign(turn, { q, att: files, skills, live: s.mode !== "agent", fresh: true });
    const paused = s.source === "arena" && s.limit > Date.now();
    if (paused) Object.assign(turn, { live: false, error: { limit: true } });
    const state = paused ? "limited" : turn.live ? "running" : null;
    if (chat && (chat.mode === s.mode || s.mode === "direct"))
      return patchChat(chat.id, {
        mode: s.mode,
        state,
        cut: null,
        filesBack: 0,
        turns: [...chat.turns.map((t: any) => ({ ...t, live: false })), turn],
      });
    const id = "n" + Date.now();
    set((o: any) => ({
      route: { name: "chat", id },
      chats: [
        {
          id,
          title: q.length > 46 ? q.slice(0, 44).replace(/\s\S*$/, "") : q,
          source: o.source,
          folder: o.mode === "agent" || code ? o.folder : null,
          mode: o.mode,
          type: o.type,
          agentOn: o.mode === "agent" ? o.agentOn : undefined,
          state,
          when: "now",
          turns: [turn],
        },
        ...o.chats,
      ],
    }));
  };
  const dragPart = (d: any) => {
    if (!d) return set({ drag: null });
    const { id, x, y, drop } = d,
      b = bodyRef.current?.getBoundingClientRect();
    if (!b) return;
    const over = spotAt(b, x, y, PARTS[id].spots);
    set((o: any) => (drop ? { drag: null, dock: { ...o.dock, [id]: { ...o.dock[id], at: over } } } : { drag: { id, x, y, over } }));
  };
  useEffect(() => {
    const m = matchMedia("(prefers-color-scheme: light)"),
      f = () => setSys(m.matches ? "light" : "dark");
    f();
    m.addEventListener("change", f);
    let small = window.innerWidth < 640;
    const o = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width),
        n = w < 640;
      setW(w);
      if (n && !small) setS((x: any) => ({ ...x, sidebar: false, panel: null }));
      if (!n && small) setS((x: any) => ({ ...x, sidebar: x.prefs.layout !== "tabs" }));
      small = n;
    });
    root.current && o.observe(root.current);
    return () => {
      m.removeEventListener("change", f);
      o.disconnect();
    };
  }, []);
  /* Shortcuts work wherever the focus is. */
  const keys = useRef<any>(null);
  keys.current = (e: any) => {
    if (e.key === "Escape" && chat?.state === "running" && !s.dialog && !s.palette && !e.defaultPrevented)
      return patchChat(chat.id, { stop: true });
    const f =
      e.key === "F5"
        ? () => set({ launch: Date.now() })
        : (e.ctrlKey || e.metaKey) &&
          !e.shiftKey &&
          !e.altKey &&
          (
            {
              k: () => set({ palette: !s.palette }),
              b: () => set({ sidebar: !s.sidebar }),
              n: () => goto({ name: "home" }),
              r: () => set({ launch: Date.now() }),
              "`": () => set({ terminal: !s.terminal }),
              ",": () => goto({ name: "settings", page: "appearance" }),
            } as any
          )[e.key.toLowerCase()];
    if (f) {
      e.preventDefault();
      f();
    }
  };
  useEffect(() => {
    const f = (e: any) => keys.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
  const th = s.prefs.system ? sys : s.prefs.theme,
    accent = accentOf(th, s.prefs.accent);
  /* The built app swaps its taskbar and desktop icon whenever the logo or its colour changes. */
  useEffect(() => {
    const d = (window as any).desktop;
    if (d?.icon)
      paintIcon(iconURL(MARKS[markOf(s.logo)], accent, "#1a1a18", "#f4f1ea")).then(
        (png) => d.icon(png, markOf(s.logo) === "a" && accent === accentOf("dark")),
        () => {},
      );
  }, [s.logo, accent]);
  const commands = useMemo(
    () =>
      [
        ...s.chats.map((c: any) => ({ id: "chat:" + c.id, label: c.title, group: "Chats", keywords: [c.mode, SOURCES[c.source].name] })),
        ...MODES.map((m) => ({
          id: "mode:" + m.id,
          label: m.id === "agent" ? "Start an agent" : `New chat, ${m.name.toLowerCase()}`,
          group: "Start",
        })),
        ...[
          ["models", "Models"],
          ["plugins", "Plugins"],
          ["automations", "Automations"],
        ].map(([id, label]) => ({ id: "go:" + id, label, group: "Go to" })),
        ...[
          ["appearance", "Themes, fonts and logo"],
          ["layout", "Move and resize panels"],
          ["persona", "Persona"],
          ["memory", "Memory"],
          ["permissions", "Permissions"],
          ["folder", "Folders and GitHub"],
          ["updates", "Versions and updates"],
          ["shortcuts", "Shortcuts"],
        ].map(([id, label]) => ({ id: "set:" + id, label, group: "Settings" })),
      ].map((x) => ({
        ...x,
        icon: <Icon name={({ chat: "message", mode: "plus", go: "chevron-right", set: "settings" } as any)[x.id.split(":")[0]]} />,
      })),
    [s.chats],
  );
  const run = (i: any) => {
    const [k, id] = i.id.split(":");
    set({ palette: false });
    if (k === "chat") goto({ name: "chat", id });
    if (k === "mode") {
      goto({ name: "home" });
      set({ mode: id });
    }
    if (k === "go") goto({ name: id });
    if (k === "set") goto({ name: "settings", page: id });
  };
  const D = s.dialog,
    close = () => set({ dialog: null });
  return (
    <Ctx.Provider value={{ s, set, setPref, go: goto, step, toast, chat, send, patchTurn, patchChat, dragPart, bodyRef, fit, E }}>
      <LogoCtx.Provider value={s.logo}>
        <MotionConfig reducedMotion={s.prefs.reduceMotion ? "always" : "user"}>
          <div
            ref={root}
            tabIndex={-1}
            data-theme={modeOf(th)}
            data-motion={s.prefs.reduceMotion ? "reduce" : undefined}
            className={cn(
              "arena @container/app relative flex w-full flex-col overflow-clip outline-none",
              (s.sizing || s.drag) && "select-none",
            )}
            style={
              {
                ...themeVars(th),
                "--accent": accent,
                background: "var(--s0)",
                height: `calc(100vh / ${s.prefs.zoom / 100})`,
                zoom: s.prefs.zoom / 100,
                "--msg": s.prefs.textSize + "px",
                "--ui-font": s.prefs.uiFont ? `"${s.prefs.uiFont}",${FONTS.ui}` : FONTS.ui,
                "--code-font": s.prefs.codeFont ? `"${s.prefs.codeFont}",${FONTS.code}` : FONTS.code,
                "--term-font": s.prefs.termFont ? `"${s.prefs.termFont}",${FONTS.code}` : "var(--code-font)",
              } as any
            }
          >
            <TitleBar />
            <DockGrid open={open} parts={{ side: settings ? <SettingsNav /> : <Sidebar />, panel: <Panel />, term: <Terminal /> }}>
              <main className="h-full min-w-0">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={r === "chat" ? s.route.id : settings ? "settings" : r}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="h-full min-h-0"
                  >
                    <Guard>
                      {r === "home" || (r === "chat" && !chat) ? (
                        <Home />
                      ) : r === "chat" ? (
                        <ChatPage id={s.route.id} />
                      ) : r === "plugins" ? (
                        <Plugins />
                      ) : r === "automations" ? (
                        E ? (
                          <RealAutomations />
                        ) : (
                          <Automations />
                        )
                      ) : r === "history" ? (
                        <History />
                      ) : r === "models" ? (
                        <Models />
                      ) : (
                        <Settings page={s.route.page} />
                      )}
                    </Guard>
                  </motion.div>
                </AnimatePresence>
              </main>
            </DockGrid>
            <AnimatePresence>
              {s.palette && (
                <motion.div
                  key="palette"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="absolute inset-0 z-[60] px-3 pt-[12vh]"
                  style={{ background: "var(--scrim)" }}
                  onPointerDown={(e: any) => e.target === e.currentTarget && set({ palette: false })}
                  onKeyDown={(e: any) => e.key === "Escape" && set({ palette: false })}
                >
                  <div className="kk pal mx-auto max-w-[600px]">
                    <ActionSearchBar
                      defaultOpen
                      items={commands}
                      defaultRecent={["chat:auth", "chat:onions"]}
                      onSelect={run}
                      label="Search"
                      placeholder="Search chats, settings and commands"
                      className="max-w-none"
                    />
                  </div>
                </motion.div>
              )}
              {s.firstRun && <FirstRun key="first" onDone={() => set({ firstRun: false, setUp: true })} />}
              {D === "signin" && (E ? <RealSignIn key="signin" onClose={close} /> : <SignIn key="signin" onClose={close} />)}
              {D === "github" && (E ? <RealGitHub key="gh" onClose={close} /> : <GitHubConnect key="gh" onClose={close} />)}
              {D?.kind === "pull" && <PullDown key="pull" {...D} onClose={close} />}
              {E && s.challenge && <HumanCheck key="check" />}
              {D?.kind === "rewind" && chat && <Rewind key="rw" i={D.i} onClose={close} />}
              {s.launch && s.prefs.intro && <Launch key={"launch" + s.launch} onDone={() => set({ launch: 0 })} />}
            </AnimatePresence>
            <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-14 z-[75] flex flex-col items-center gap-2 px-3">
              <AnimatePresence>
                {s.toasts.map((t: any) => (
                  <motion.div
                    key={t.id}
                    layout
                    initial={{ opacity: 0, y: -14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: EASE }}
                    className="pointer-events-auto flex min-h-10 max-w-full items-center gap-3 rounded-lg border border-line bg-s2 py-1 pl-3.5 pr-2 shadow-float"
                  >
                    <span className="min-w-0 pr-1.5">{t.text}</span>
                    {t.act && (
                      <Button size="sm" kind="quiet" onClick={t.fn}>
                        {t.act}
                      </Button>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </MotionConfig>
      </LogoCtx.Provider>
    </Ctx.Provider>
  );
}
