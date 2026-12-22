import { get } from "./api";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Brand,
  Button,
  cn,
  EASE,
  Icon,
  IconButton,
  Item,
  Mark,
  Menu,
  MenuLabel,
  Pop,
  Rule,
  Segmented,
  Switch,
  useApp,
  ping,
  shortPath,
} from "./ui";
import {
  AGENTS,
  CAPS,
  CATALOG,
  choose,
  chosen,
  FILES,
  inRepo,
  kindOf,
  KINDS,
  MODELS,
  MODES,
  PERMS,
  PERSONA_NAMES,
  REPOS,
  SKILLS,
  TYPES,
  WORKFILES,
} from "./data";
import { RealStrip } from "./github";
import { UsageRing } from "./panel";
import { LimitLine } from "./limit";

export const LaneTag = ({ lane, className }: any) => (
  <span
    className={cn(
      "grid size-[18px] shrink-0 place-items-center rounded-[4px] font-display text-[12px] font-semibold",
      lane === "A" ? "bg-lane-a-subtle text-lane-a" : "bg-lane-b-subtle text-lane-b",
      className,
    )}
  >
    {lane}
  </span>
);
export const Caps = ({ m, max = 9 }: any) => (
  <span className="flex shrink-0 items-center gap-1.5 text-mute">
    {CAPS.filter((c) => c[3](m))
      .slice(0, max)
      .map(([id, n, i]) => (
        <span key={id} title={n}>
          <Icon name={i} size={13} />
        </span>
      ))}
  </span>
);
const infoOf = (n: string) => CATALOG.find((m) => m.n === n);
export const labOf = (n: string) =>
  infoOf(n)?.o ||
  ({ "deepseek-chat": "DeepSeek", "mistral-large-latest": "Mistral", "llama-3.3-70b-versatile": "Groq" } as any)[n] ||
  (/llama/i.test(n) ? "Llama" : /qwen/i.test(n) ? "Qwen" : /smol/i.test(n) ? "SmolLM" : n);
export const ModelIcon = ({ n, size = 15 }: any) =>
  n === "Max" ? <Icon name="spark" size={size} /> : <Brand name={labOf(n)} size={size} bare />;
const chars = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + "k" : n) + " characters",
  size = (b: number) => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");

/* ---------- Models ---------- */
function ModelsButton({ A, B }: any) {
  const { s, set, go, toast } = useApp(),
    [q, setQ] = useState(""),
    [slot, setSlot] = useState("a"),
    [kind, setKind] = useState(kindOf(s.type)),
    [free, setFree] = useState(false),
    two = s.mode === "side" || s.mode === "merge",
    arena = s.source === "arena",
    mode = MODES.find((m) => m.id === s.mode)!;
  useEffect(() => setKind(kindOf(s.type)), [s.type]);
  const all = arena
      ? CATALOG.filter((m) => m.n !== "Max" && m.k[kind] !== undefined && (!free || !m.p))
          .sort((x, y) => +x.p - +y.p || (x.k[kind] ?? 999) - (y.k[kind] ?? 999))
          .map((m) => [m.n, m.n, m.o, m])
      : MODELS[s.source],
    list = [
      ...(arena && kind === "text" && !two ? [["Max", "Max", "Picks a good model for each question", { i: [], u: [] }]] : []),
      ...all,
    ].filter((m: any) => (m[1] + m[2]).toLowerCase().includes(q.toLowerCase()));
  const pick = (n: string, m: any) => {
    if (m?.p) return toast("That model needs a paid arena.ai plan.");
    set((o: any) => (arena ? choose(o, two ? (slot as any) : "a", n, kind) : { [two ? slot : "a"]: n }));
    if (two) setSlot(slot === "a" ? "b" : "a");
  };
  return (
    <Menu
      side="top"
      align="end"
      width={380}
      role="dialog"
      className="min-w-0"
      label="Models"
      trigger={({ open, props }: any) => (
        <button
          type="button"
          {...props}
          className={cn(
            "flex h-8 min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] font-medium hover:bg-s3",
            open && "bg-s3",
          )}
        >
          {s.mode === "battle" ? (
            <>
              <Icon name="swords" size={14} />
              <span className="truncate @max-[520px]:hidden">Two hidden models</span>
            </>
          ) : two ? (
            <>
              {s.mode === "merge" && <Icon name="merge" size={14} />}
              <ModelIcon n={A} />
              <span className="max-w-[110px] truncate font-mono @max-[640px]:hidden">{A}</span>
              <span className="text-mute">{s.mode === "merge" ? "+" : "vs"}</span>
              <ModelIcon n={B} />
              <span className="max-w-[110px] truncate font-mono @max-[640px]:hidden">{B}</span>
            </>
          ) : (
            <>
              <ModelIcon n={A} />
              <span className="max-w-[180px] truncate font-mono @max-[460px]:hidden">{A}</span>
            </>
          )}
          <Icon name="chevron-down" size={12} className="text-mute" />
        </button>
      )}
    >
      {(close: any) => (
        <>
          <div className="grid grid-cols-4 gap-1 p-1" role="group" aria-label="How many models">
            {MODES.filter((m) => m.id !== "agent").map((m) => (
              <button
                key={m.id}
                type="button"
                data-item
                aria-pressed={s.mode === m.id}
                onClick={() => set({ mode: m.id })}
                className={cn(
                  "flex h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-md text-[11px] font-semibold transition-colors",
                  s.mode === m.id ? "bg-s4 text-ink" : "text-mute hover:bg-s3 hover:text-ink",
                )}
              >
                <Icon name={m.icon} size={17} />
                {m.name}
              </button>
            ))}
          </div>
          <p className="px-2.5 pb-2 pt-1 text-[12px] text-soft">{mode.desc}</p>
          {s.mode === "battle" ? (
            <p className="border-t border-line-subtle px-2.5 py-2.5 text-[12px] text-mute">
              Works for text, code, search, images and video. In a code battle each model builds in its own folder, and you keep the one you
              like.
            </p>
          ) : (
            <>
              {two && (
                <div className="flex gap-1 px-1 pb-1.5">
                  {[
                    ["a", A, "A"],
                    ["b", B, "B"],
                  ].map(([k, n, L]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={slot === k}
                      onClick={() => setSlot(k)}
                      className={cn(
                        "flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md border px-2",
                        slot === k ? "border-line-strong" : "border-line",
                      )}
                    >
                      <LaneTag lane={L} />
                      <span className="truncate font-mono text-[12px]">{n}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2 border-y border-line-subtle px-2 py-1.5">
                <Icon name="search" size={14} className="text-mute" />
                <input
                  data-autofocus
                  data-item
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Search models"
                  placeholder="Search models"
                  className="bare h-7 min-w-0 flex-1 bg-transparent outline-none placeholder:text-mute"
                />
                {arena && (
                  <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-mute">
                    Free only
                    <Switch on={free} onChange={setFree} label="Free only" />
                  </label>
                )}
              </div>
              {arena && (
                <div className="flex gap-0.5 px-1 pt-1.5" role="group" aria-label="Type">
                  {KINDS.slice(0, 4).map(([id, n, i]) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={n}
                      title={n}
                      aria-pressed={kind === id}
                      onClick={() => setKind(id)}
                      className={cn(
                        "grid h-7 flex-1 cursor-pointer place-items-center rounded-md",
                        kind === id ? "bg-s4 text-ink" : "text-mute hover:bg-s3 hover:text-ink",
                      )}
                    >
                      <Icon name={i} size={14} />
                    </button>
                  ))}
                </div>
              )}
              <div className="max-h-60 overflow-y-auto pt-1">
                {list.map(([id, n, lab, m]: any) => {
                  const on = two ? (slot === "a" ? A : B) === n : A === n;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-item
                      onClick={() => {
                        pick(n, m);
                        if (!two && !m?.p) close();
                      }}
                      className={cn(
                        "flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-[4px] px-2 text-left [content-visibility:auto] [contain-intrinsic-size:auto_36px] hover:bg-s3",
                        m?.p && "opacity-60",
                      )}
                    >
                      <ModelIcon n={n} size={16} />
                      <span className="min-w-0 flex-1 truncate font-mono text-[12px]">
                        {n}
                        {n === "Max" && <span className="ml-2 font-ui text-mute">{lab}</span>}
                      </span>
                      {m && <Caps m={m} max={3} />}
                      {m?.p && <Icon name="lock" size={13} className="text-mute" />}
                      {on && <Icon name="check" size={14} />}
                    </button>
                  );
                })}
                {!list.length && <p className="p-3 text-mute">No model matches.</p>}
              </div>
            </>
          )}
          <Rule />
          <Item
            icon="cpu"
            title="All models"
            onClick={() => {
              close();
              go({ name: "models" });
            }}
          />
        </>
      )}
    </Menu>
  );
}
function ModelsSingle({ A }: any) {
  const { s, set } = useApp(),
    list = MODELS[s.source].filter((m: any) => !m[3]?.p && (!m[3] || m[3].k.code !== undefined));
  return (
    <Menu
      side="top"
      align="end"
      width={290}
      label="Model"
      className="min-w-0"
      trigger={({ props }: any) => (
        <button
          type="button"
          {...props}
          className="flex h-8 min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] hover:bg-s3"
        >
          <ModelIcon n={A} />
          <span className="max-w-[150px] truncate font-mono @max-[520px]:hidden">{A}</span>
          <Icon name="chevron-down" size={12} className="text-mute" />
        </button>
      )}
    >
      {(close: any) =>
        list.map(([id, n, , m]: any) => (
          <Item
            key={id}
            glyph={<ModelIcon n={n} size={16} />}
            title={<span className="font-mono text-[12px]">{n}</span>}
            right={m && <Caps m={m} max={3} />}
            checked={A === n}
            onClick={() => {
              set({ a: n });
              close();
            }}
          />
        ))
      }
    </Menu>
  );
}
function AgentButton() {
  const { s, set } = useApp(),
    a = AGENTS[s.agentOn];
  return (
    <Menu
      side="top"
      align="end"
      width={330}
      label="Where the agent runs"
      trigger={({ open, props }: any) => (
        <button
          type="button"
          {...props}
          className={cn(
            "flex h-8 min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] font-medium hover:bg-s3",
            open && "bg-s3",
          )}
        >
          <Icon name={a.icon} size={14} />
          <span className="whitespace-nowrap @max-[460px]:hidden">{a.name}</span>
          <Icon name="chevron-down" size={12} className="text-mute" />
        </button>
      )}
    >
      {(close: any) =>
        Object.entries(AGENTS).map(([id, x]: any) => (
          <Item
            key={id}
            icon={x.icon}
            title={x.name}
            desc={x.desc}
            checked={s.agentOn === id}
            onClick={() => {
              set({ agentOn: id, need: null });
              close();
            }}
          />
        ))
      }
    </Menu>
  );
}

/* ---------- Folder, GitHub or neither. Some chats can't start without one, and this is where they ask. ---------- */
export function PlaceMenu({ children, side = "top" }: any) {
  const { s, set, toast, E } = useApp(),
    cloud = s.mode === "agent" && s.agentOn === "cloud",
    [q, setQ] = useState(""),
    repos = REPOS.filter((r) => s.gh.on.includes(r.n) && inRepo(r.n, q));
  const pick = (r: any, close: any) => {
    set({ repo: r.n, useRepo: !cloud, need: null });
    close();
    if (!E && r.lock && !s.pulled[r.n])
      toast(`${r.n} is private and only on GitHub.`, "Copy it to this PC", () => set({ dialog: { kind: "pull", repo: r.n } }));
  };
  return (
    <Menu side={side} width={310} label="Where to work" trigger={children}>
      {(close: any) => (
        <>
          {!cloud && (
            <>
              <MenuLabel>Folders on this PC</MenuLabel>
              {s.folders.map((f: any) => (
                <Item
                  key={f.name}
                  icon="folder"
                  title={f.name}
                  desc={shortPath(f.at, 38)}
                  tip={f.path || f.at}
                  checked={s.folder === f.name && !s.useRepo}
                  onClick={() => {
                    set({ folder: f.name, useRepo: false, need: null });
                    close();
                  }}
                />
              ))}
              <Item
                icon="folder-plus"
                title="Add a folder from anywhere"
                onClick={() => {
                  if (E) E.pick();
                  else toast("Your system's folder picker opens in the built app.");
                  close();
                }}
              />
              <Rule />
            </>
          )}
          {s.github ? (
            <>
              <div className="flex items-center justify-between pr-1">
                <MenuLabel>GitHub, {s.gh.user}</MenuLabel>
                <IconButton
                  icon="settings"
                  size={13}
                  label="Manage GitHub"
                  className="size-6"
                  onClick={() => {
                    set({ dialog: "github" });
                    close();
                  }}
                />
              </div>
              {s.gh.on.length > 4 && (
                <input
                  data-item
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Search repositories"
                  placeholder="Search repositories"
                  className="bare mb-1 h-8 w-full border-b border-line-subtle bg-transparent px-2 outline-none placeholder:text-mute"
                />
              )}
              {repos.map((r) => (
                <Item
                  key={r.n}
                  glyph={<Brand name="github" size={16} bare />}
                  title={r.n}
                  right={
                    r.lock && (
                      <span title="Private">
                        <Icon name="lock" size={13} className="text-mute" />
                      </span>
                    )
                  }
                  checked={(cloud || s.useRepo) && s.repo === r.n}
                  onClick={() => pick(r, close)}
                />
              ))}
              <Item
                icon="plus"
                title="Add repositories"
                onClick={() => {
                  set({ dialog: "github" });
                  close();
                }}
              />
            </>
          ) : (
            <Item
              glyph={<Brand name="github" size={16} bare />}
              title="Connect GitHub"
              desc="Pick which repositories it may use"
              onClick={() => {
                set({ dialog: "github" });
                close();
              }}
            />
          )}
          {!cloud && (
            <>
              <Rule />
              <Item
                icon="message"
                title="No folder, just chat"
                checked={!s.folder && !s.useRepo}
                onClick={() => {
                  set({ folder: null, useRepo: false, need: null });
                  close();
                }}
              />
            </>
          )}
        </>
      )}
    </Menu>
  );
}
export const needOf = (s: any) =>
  s.mode === "agent" && s.agentOn === "cloud"
    ? (s.github || s.repo === "none") && s.repo
      ? null
      : "repo"
    : (s.mode === "agent" || s.type === "code") && !s.folder && !s.useRepo
      ? "folder"
      : null;
function NeedPlace({ need }: any) {
  const { s, set, E } = useApp(),
    repo = need === "repo";
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.24, ease: EASE }}
      className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-ochre-line bg-ochre-subtle p-3.5"
    >
      <Mark size={26} state="ask" />
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-semibold">{repo ? "Arena Agent needs a GitHub repository" : "Where should the files go?"}</p>
        <p className="text-[12px] text-soft">
          {repo
            ? "It works on a copy of your project and sends the changes back as a pull request."
            : "This chat builds real files, so it needs a folder before it starts. Any folder will do."}
        </p>
      </div>
      <div className="flex gap-2">
        {repo && !s.github ? (
          <Button size="sm" kind="primary" onClick={() => set({ dialog: "github" })}>
            Connect GitHub
          </Button>
        ) : (
          <PlaceMenu>
            {({ props }: any) => (
              <Button size="sm" kind="primary" {...props}>
                {repo ? "Pick a repository" : "Pick a folder"}
              </Button>
            )}
          </PlaceMenu>
        )}
        {!repo && E && s.home && (
          <Button size="sm" title={s.home} onClick={() => E.useHome()}>
            Use my Arena Desktop folder
          </Button>
        )}
        {!repo && (
          <Button size="sm" kind="quiet" onClick={() => set({ need: null, type: "auto", mode: s.mode === "agent" ? "direct" : s.mode })}>
            Just chat
          </Button>
        )}
      </div>
    </motion.div>
  );
}

/* ---------- The repository strip Arena Agent chats carry on top of the message box ---------- */
function RepoStrip() {
  const { s, set, chat, patchChat, toast } = useApp(),
    t = chat.turns[chat.turns.length - 1],
    ready = t.step === 2 && t.files,
    pr = chat.pr,
    live = chat.state === "running",
    [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  /* Merging changes the real project, so it takes a second press. */
  const go = () => {
    if (pr === "open") {
      if (!sure) return setSure(true);
      patchChat(chat.id, { pr: "merged" });
      return toast(`Merged into main on ${s.repo}.`);
    }
    patchChat(chat.id, { pr: "busy" });
    setTimeout(() => {
      patchChat(chat.id, { pr: "open" });
      toast("Pull request opened.");
    }, 1300);
  };
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5 border-b border-line-subtle px-2 py-1.5 text-[12px]">
      <span className="flex min-w-0 flex-1 basis-40 items-center gap-1.5 px-1.5">
        <Brand name="github" size={14} bare />
        <span className="truncate font-medium">{s.repo.split("/")[1]}</span>
        <Icon name="git-branch" size={13} className="ml-1.5 shrink-0 text-mute" />
        <span className="truncate font-mono text-[11px] text-mute">arena/saved-sign-in</span>
      </span>
      <Button size="sm" kind="quiet" disabled={!ready} onClick={() => set({ panel: "changes" })} className="font-mono">
        {ready ? (
          <>
            <span className="text-laurel">+6</span>
            <span className="text-ember">−5</span>
          </>
        ) : (
          "No changes yet"
        )}
      </Button>
      <Button
        size="sm"
        kind="quiet"
        icon="pull"
        disabled={!ready || live}
        title="Bring this branch into a folder on this PC"
        onClick={() => set({ dialog: { kind: "pull", repo: s.repo, branch: true } })}
      >
        <span className="@max-[520px]:hidden">{s.pulled[s.repo] ? "Update my copy" : "Copy to this PC"}</span>
      </Button>
      {pr === "merged" ? (
        <span className="flex h-7 items-center gap-1.5 px-2.5 font-semibold text-sky">
          <Icon name="merge" size={14} />
          Merged
        </span>
      ) : (
        <Button size="sm" icon={pr === "open" ? "merge" : "pr"} disabled={!ready || live || pr === "busy"} onClick={go}>
          {pr === "busy" ? "Opening" : pr === "open" ? (sure ? `Merge into ${s.branch}?` : "Merge") : "Open pull request"}
        </Button>
      )}
    </div>
  );
}

/* ---------- "/" and "@" ---------- */
function useSlash({ menu, setMenu, take, A, addFile, addSkill }: any) {
  const { s, set, setPref, go, chat, toast, E } = useApp(),
    [found, setFound] = useState<string[]>([]),
    v = menu?.view || "root",
    q = menu?.q || "",
    files = !!E && !!s.folder && menu?.k === "@";
  useEffect(() => {
    if (!files) return setFound([]);
    let on = true;
    const t = setTimeout(
      () =>
        get(`/api/workspace/find?q=${encodeURIComponent(q)}`).then(
          (r) => on && setFound(r.files),
          () => {},
        ),
      120,
    );
    return () => ((on = false), clearTimeout(t));
  }, [files, q]);
  const to = (view: string) => () => setMenu({ ...menu, view, q: "" }),
    done = (f: any) => () => {
      take();
      setMenu(null);
      f?.();
    },
    sub = <Icon name="chevron-right" size={13} className="text-mute" />;
  const skills = SKILLS.filter((k) => s.skills[k.id]).map((k) => ({
    id: "s:" + k.id,
    label: k.id,
    mono: true,
    hint: chars(k.size),
    find: k.name + k.desc,
    run: () => {
      take();
      setMenu(null);
      addSkill(k);
    },
  }));
  const place = s.useRepo ? s.repo : s.folder || "No folder",
    perm = PERMS.find((p) => p.id === s.perm)!,
    type = TYPES.find((t) => t[0] === s.type)!,
    opt = (id: string, label: string, on: boolean, run: any, x: any = {}) => ({ id, label, on, run: done(run), ...x });
  const cmds = [
    { id: "model", label: "Model", hint: s.mode === "battle" ? "Hidden" : A, more: sub, run: to("model") },
    { id: "mode", label: "Mode", hint: MODES.find((m) => m.id === s.mode)!.name, more: sub, run: to("mode") },
    { id: "type", label: "What to make", hint: type[1], more: sub, run: to("type"), find: "code image video search" },
    { id: "perm", label: "Permission mode", hint: perm.name, more: sub, run: to("perm"), find: "ask bypass plan" },
    { id: "folder", label: "Folder", hint: place, more: sub, run: to("folder"), find: "place github" },
    { id: "persona", label: "Persona", hint: s.persona, more: sub, run: to("persona") },
    {
      id: "compact",
      label: "Compact this chat",
      hint: "Frees up space",
      off: !chat,
      run: done(() => {
        set({ compacted: true });
        toast("Older messages summarised.");
      }),
    },
    { id: "new", label: "New chat", hint: "Ctrl N", run: done(() => go({ name: "home" })), find: "clear" },
    {
      id: "rewind",
      label: "Rewind",
      off: !chat,
      run: done(() => set({ dialog: { kind: "rewind", i: chat.turns.length - 1 } })),
      find: "undo",
    },
    { id: "terminal", label: "Terminal", hint: "Ctrl `", run: done(() => set({ terminal: true })) },
    { id: "usage", label: "Usage", run: done(() => go({ name: "settings", page: "usage" })), find: "tokens cost credits" },
    { id: "memory", label: "Memory", run: done(() => go({ name: "settings", page: "memory" })) },
    { id: "theme", label: "Theme", run: done(() => go({ name: "settings", page: "appearance" })), find: "colour logo" },
    { id: "plugins", label: "Plugins and skills", run: done(() => go({ name: "plugins" })), find: "mcp connector" },
    { id: "reload", label: "Reload the app", hint: "Ctrl R", run: done(() => set({ launch: Date.now() })) },
  ].filter((c: any) => !c.off);
  const back = (title: string) => ({ id: "back", label: title, back: true, run: () => setMenu({ ...menu, view: "root", q: "" }) });
  if (menu?.k === "@") {
    const m = (
        s.source === "arena"
          ? CATALOG.filter((x) => !x.p && x.k[kindOf(s.type)] !== undefined).map((x) => x.n)
          : MODELS[s.source].map((x: any) => x[1])
      ).filter((n: string) => n.toLowerCase().includes(q)),
      f = E ? found : (s.folder ? WORKFILES : []).filter((x: string) => x.toLowerCase().includes(q));
    return [
      ...(f.length
        ? [
            { head: `Files in ${s.folder}` },
            ...f
              .slice(0, 5)
              .map((x: string) => ({ id: x, label: x, mono: true, icon: "file-code", run: done(() => addFile({ name: x, work: true })) })),
          ]
        : []),
      ...(m.length
        ? [
            { head: "Ask a model. Pick a second one to compare" },
            ...m.slice(0, 6).map((n: string) => ({
              id: n,
              label: n,
              mono: true,
              glyph: <ModelIcon n={n} size={15} />,
              run: done(() =>
                set((o: any) =>
                  o.mode === "direct" && A !== n ? { mode: "side", ...choose(o, "b", n) } : { mode: "direct", ...choose(o, "a", n) },
                ),
              ),
            })),
          ]
        : []),
    ];
  }
  if (v === "skills")
    return [
      back("All skills"),
      ...skills,
      {
        id: "manage",
        label: "Add or remove skills",
        icon: "layers",
        run: done(() => {
          go({ name: "plugins" });
        }),
      },
    ];
  if (v === "model")
    return [
      back("Model"),
      ...(s.source === "arena"
        ? CATALOG.filter((x) => !x.p && x.k[kindOf(s.type)] !== undefined).map((x) => x.n)
        : MODELS[s.source].map((x: any) => x[1])
      ).map((n: string) =>
        opt(n, n, A === n, () => set((o: any) => ({ ...choose(o, "a", n), ...(o.mode === "battle" && { mode: "direct" }) })), {
          mono: true,
          glyph: <ModelIcon n={n} size={15} />,
        }),
      ),
    ];
  if (v === "mode")
    return [back("Mode"), ...MODES.map((m) => opt(m.id, m.name, s.mode === m.id, () => set({ mode: m.id }), { icon: m.icon }))];
  if (v === "type")
    return [
      back("What to make"),
      ...TYPES.map(([id, n, i]) => opt(id, n, s.type === id, () => set({ type: id, need: null }), { icon: i })),
    ];
  if (v === "perm")
    return [
      back("Permission mode"),
      ...PERMS.map((p) => opt(p.id, p.name, s.perm === p.id, () => set({ perm: p.id }), { icon: p.icon, hint: p.desc })),
    ];
  if (v === "folder")
    return [
      back("Folder"),
      ...s.folders.map((f: any) =>
        opt(f.name, f.name, s.folder === f.name && !s.useRepo, () => set({ folder: f.name, useRepo: false, need: null }), {
          icon: "folder",
          hint: f.at,
        }),
      ),
      opt("none", "No folder, just chat", !s.folder && !s.useRepo, () => set({ folder: null, useRepo: false }), { icon: "message" }),
    ];
  if (v === "persona")
    return [
      back("Persona"),
      ...(s.personas ? Object.keys(s.personas) : PERSONA_NAMES).map((n: string) => opt(n, n, s.persona === n, () => set({ persona: n }))),
    ];
  if (v === "all") return [back("All commands"), ...cmds];
  if (q) {
    const hit = (x: any) => (x.label + (x.find || "")).toLowerCase().includes(q);
    const a = skills.filter(hit),
      b = cmds.filter(hit),
      rank = (l: any[]) => l.sort((x, y) => +y.label.toLowerCase().startsWith(q) - +x.label.toLowerCase().startsWith(q));
    return [...(a.length ? [{ head: "Skills" }, ...rank(a)] : []), ...(b.length ? [{ head: "Commands" }, ...rank(b)] : [])];
  }
  return [
    { head: "Skills" },
    ...skills.slice(0, 3),
    { id: "all-s", label: "All skills", more: sub, dim: true, run: to("skills") },
    { rule: true },
    ...cmds.slice(0, 7),
    { rule: true },
    { id: "all-c", label: "All commands", more: sub, dim: true, run: to("all") },
  ];
}

const DRAFTS = new Map<string, any>(); // what you were typing in each chat, kept while you look at other pages
const TAKE: any = { png: 1, jpg: 1, jpeg: 1, webp: 1, gif: 1, svg: 1 };
export const Attachment = ({ f, onRemove }: any) => (
  <span
    className={cn(
      "group/f relative flex shrink-0 items-center overflow-hidden rounded-md bg-s3 text-[12px]",
      f.url ? "size-14" : "h-9 gap-2 pl-2.5",
      !f.url && !onRemove && "pr-2.5",
    )}
  >
    {f.url ? (
      <img src={f.url} alt={f.name} title={f.name} className="size-full object-cover" />
    ) : (
      <>
        <Icon name={f.work ? "file-code" : /pdf$/i.test(f.name) ? "file-text" : "file"} size={14} className="text-mute" />
        <span className="max-w-[180px] truncate">{f.name}</span>
        {f.size ? <span className="text-mute">{size(f.size)}</span> : null}
      </>
    )}
    {onRemove && (
      <button
        type="button"
        aria-label={`Remove ${f.name}`}
        onClick={onRemove}
        className={cn(
          "grid cursor-pointer place-items-center text-mute hover:text-ink",
          f.url ? "absolute right-0.5 top-0.5 size-5 rounded-[4px] bg-s0/80" : "size-8",
        )}
      >
        <Icon name="x" size={11} />
      </button>
    )}
  </span>
);

export function Composer({ home }: any) {
  const { s, set, send, chat, toast, patchChat, E } = useApp(),
    key = chat?.id || "home",
    saved = DRAFTS.get(key) || {};
  const [text, setText] = useState(s.draft || saved.text || ""),
    [files, setFiles] = useState<any[]>(saved.files || []),
    [skills, setSkills] = useState<any[]>(saved.skills || []),
    [menu, setMenu] = useState<any>(null),
    [at, setAt] = useState(0),
    [over, setOver] = useState(false),
    [bad, setBad] = useState<any>(null);
  const ref = useRef<HTMLTextAreaElement>(null),
    box = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null),
    list = useRef<HTMLDivElement>(null);
  const busy = chat?.state === "running",
    type = TYPES.find((t) => t[0] === s.type)!,
    agent = s.mode === "agent",
    cloud = agent && s.agentOn === "cloud";
  const A = chosen(s, "a"),
    B = chosen(s, "b"),
    perm = PERMS.find((p) => p.id === s.perm)!,
    rule = s.source !== "arena" ? FILES.own : cloud ? FILES.agent : agent ? FILES.own : FILES.chat;
  useEffect(() => {
    DRAFTS.set(key, { text, files, skills });
  }, [text, files, skills]);
  useEffect(() => {
    if (s.draft === null) {
      setText("");
      set({ draft: "" });
    }
    if (s.draft) {
      setText(s.draft);
      set({ draft: "" });
      ref.current?.focus();
    }
  }, [s.draft]);
  useEffect(() => {
    if (!bad) return;
    const t = setTimeout(() => setBad(null), 9000);
    return () => clearTimeout(t);
  }, [bad]);

  /* arena.ai's own rules, checked before anything is sent */
  const add = (l: File[]) => {
    const no: string[] = [],
      ok: any[] = [];
    let zip = "";
    for (const f of l) {
      const ext = (f.name.split(".").pop() || "").toLowerCase();
      if (/^(zip|rar|7z|tar|gz)$/.test(ext) && rule.ext) zip = f.name;
      else if (rule.ext && !rule.ext.includes(ext)) no.push(`${f.name} isn't a type ${rule.who} accepts.`);
      else if (f.size > rule.mb * 1048576) no.push(`${f.name} is ${size(f.size)}. The limit is ${rule.mb} MB.`);
      else ok.push({ name: f.name, size: f.size, file: f, url: TAKE[ext] ? URL.createObjectURL(f) : undefined });
    }
    if (ok.length) setFiles((o) => [...o, ...ok.filter((f) => !o.some((x) => x.name === f.name && x.size === f.size))]);
    setBad(
      zip
        ? { t: `arena.ai doesn't open archives like ${zip}.`, d: "Unpack it here and send the files inside that fit.", zip }
        : no.length
          ? { t: no[0], d: rule.say, more: no.length - 1 }
          : null,
    );
  };
  const addFile = (f: any) => setFiles((o) => (o.some((x) => x.name === f.name) ? o : [...o, f])),
    addSkill = (k: any) => setSkills((o) => (o.some((x) => x.id === k.id) ? o : [...o, k]));
  const take = () => {
    const el = ref.current!,
      p = el.selectionStart,
      cut = text.slice(0, p).replace(/(^|\s)[/@][\w.\-/]*$/, "$1");
    setText(cut + text.slice(p));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cut.length, cut.length);
    });
  };
  const items: any[] = useSlash({ menu, setMenu, take, A, addFile, addSkill }),
    pickable = items.filter((x) => x.run),
    cur = Math.min(at, pickable.length - 1);
  useEffect(() => {
    setAt(menu?.view && menu.view !== "root" ? 1 : 0);
  }, [menu?.view, menu?.q, menu?.k]);
  useEffect(() => {
    list.current?.querySelector("[data-on]")?.scrollIntoView({ block: "nearest" });
  }, [cur, menu?.view]);
  const sense = (el: HTMLTextAreaElement) => {
    const m = el.value.slice(0, el.selectionStart).match(/(?:^|\s)([/@])([\w.\-/]*)$/);
    setMenu(m ? { k: m[1], q: m[2].toLowerCase(), view: menu?.view && m[2] === "" ? menu.view : "root" } : null);
  };
  const go = () => {
    if ((!text.trim() && !files.length) || busy) return;
    const need = needOf(s);
    if (need) {
      ping(s.prefs.sound); // it asks even in Bypass: nothing is written until there's a place for it
      return set({ need });
    }
    send(text.trim() || "Look at this.", A, B, { files, skills: skills.map((k) => k.id), quote: E && s.quote });
    if (E && s.quote) set({ quote: null });
    setText("");
    setFiles([]);
    setSkills([]);
    setMenu(null);
  };
  const keys = (e: any) => {
    if (menu && pickable.length) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        return setAt((cur + (e.key === "ArrowDown" ? 1 : pickable.length - 1)) % pickable.length);
      }
      if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
        e.preventDefault();
        return pickable[cur].run();
      }
    }
    if (e.key === "Escape" && menu) {
      e.stopPropagation();
      return menu.view !== "root" ? setMenu({ ...menu, view: "root" }) : setMenu(null);
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      go();
    }
  };
  const need = s.need || (cloud && !s.github && s.repo !== "none" && !chat ? "repo" : null),
    locked = need === "repo" && !s.github && s.repo !== "none",
    total = skills.reduce((n, k) => n + k.size, 0),
    quiet = "flex h-7 min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[12px] text-mute hover:bg-s3 hover:text-ink";
  const ph = locked
    ? "Connect GitHub first, then describe what to build or fix"
    : agent
      ? "Describe what to build or fix"
      : chat
        ? "Ask a follow-up"
        : (
            {
              code: "Describe the page or app you want",
              image: "Describe the image you want",
              video: "Describe the video you want",
              search: "Ask something that needs the web",
            } as any
          )[s.type] || "Ask anything, or type / for skills";
  let n = -1;
  return (
    <div className="@container relative z-30 mx-auto w-full max-w-[760px]">
      {s.source === "arena" && s.limit > 0 && <LimitLine />}
      <AnimatePresence initial={false}>
        {need && <NeedPlace key="need" need={need} />}
        {bad && (
          <motion.div
            key="bad"
            role="alert"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-s2 p-3"
          >
            <Icon name="warn" className="text-ochre" />
            <p className="min-w-0 flex-1 basis-52">
              <span className="block font-semibold">
                {bad.t}
                {bad.more > 0 && ` ${bad.more} more like it.`}
              </span>
              <span className="text-[12px] text-soft">{bad.d}</span>
            </p>
            {bad.zip && (
              <Button
                size="sm"
                onClick={() => {
                  setBad(null);
                  E
                    ? toast("arena.ai doesn't take zip files. Unpack it, then add the files inside.")
                    : toast("The built app unpacks it on this PC first.");
                }}
              >
                Unpack it
              </Button>
            )}
            <IconButton icon="x" size={13} label="Dismiss" className="size-7" onClick={() => setBad(null)} />
          </motion.div>
        )}
      </AnimatePresence>
      <div
        ref={box}
        onDragOver={(e) => {
          if (locked || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as any) && setOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setOver(false);
          add([...e.dataTransfer.files]);
        }}
        className={cn(
          "relative rounded-xl border bg-s2 transition-colors focus-within:border-line-strong",
          over ? "border-ink" : "border-line",
        )}
      >
        {chat?.agentOn === "cloud" && (E ? <RealStrip /> : <RepoStrip />)}
        {over && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-xl bg-s2 text-center">
            <p>
              <span className="block font-semibold">Drop to attach</span>
              <span className="text-[12px] text-mute">{rule.say}</span>
            </p>
          </div>
        )}
        {E && s.quote && (
          <div className="flex items-start gap-2.5 px-3 pt-3">
            <div className="flex min-w-0 flex-1 items-start gap-2 rounded-md bg-s3 py-1.5 pl-2.5 pr-1 text-[12px]">
              <Icon name="ask" size={14} className="mt-0.5 shrink-0 text-mute" />
              <span className="line-clamp-2 min-w-0 flex-1 text-soft">
                <span className="font-semibold text-ink">Asking about </span>
                {s.quote}
              </span>
              <IconButton icon="x" size={11} label="Remove the quote" className="size-6" onClick={() => set({ quote: null })} />
            </div>
          </div>
        )}
        {(files.length > 0 || skills.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3">
            {skills.map((k) => (
              <span key={k.id} title={k.desc} className="flex h-9 items-center gap-2 rounded-md bg-s3 pl-2.5 text-[12px]">
                <Icon name="layers" size={14} className="text-mute" />
                <span className="font-mono">/{k.id}</span>
                <span className="text-mute @max-[460px]:hidden">{chars(k.size)}</span>
                <button
                  type="button"
                  aria-label={`Remove ${k.id}`}
                  onClick={() => setSkills(skills.filter((x) => x.id !== k.id))}
                  className="grid size-8 cursor-pointer place-items-center text-mute hover:text-ink"
                >
                  <Icon name="x" size={11} />
                </button>
              </span>
            ))}
            {files.map((f, i) => (
              <Attachment key={f.name + i} f={f} onRemove={() => setFiles(files.filter((_, k) => k !== i))} />
            ))}
          </div>
        )}
        {total > 10000 && s.source === "arena" && (
          <p className="px-4 pt-2 text-[12px] text-ochre">
            {chars(total)} of skills. arena.ai gets the parts that match your question, up to 10k.
          </p>
        )}
        <textarea
          ref={ref}
          value={text}
          disabled={locked}
          rows={home ? 2 : 1}
          aria-label="Message"
          aria-expanded={!!menu}
          spellCheck={s.prefs.spell}
          placeholder={ph}
          onChange={(e) => {
            setText(e.target.value);
            sense(e.target);
          }}
          onClick={(e) => menu && sense(e.currentTarget)}
          onKeyDown={keys}
          onBlur={() => setTimeout(() => !list.current?.contains(document.activeElement) && setMenu(null), 120)}
          onPaste={(e) => {
            const f = [...e.clipboardData.files];
            if (f.length) {
              e.preventDefault();
              add(f);
            }
          }}
          className="bare msg block max-h-52 w-full resize-none bg-transparent px-4 pb-1 pt-3.5 outline-none [field-sizing:content] placeholder:text-mute disabled:cursor-not-allowed"
        />
        <div className="flex items-center gap-0.5 p-2">
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept={rule.ext?.map((x: string) => "." + x).join(",")}
            onChange={(e) => {
              add([...(e.target.files || [])]);
              e.target.value = "";
            }}
          />
          <Menu
            side="top"
            width={250}
            label="Add"
            trigger={({ open, props }: any) => (
              <IconButton icon="plus" label="Add files, skills or connectors" active={open} disabled={locked} {...props} />
            )}
          >
            {(close: any) => {
              const type1 = (c: string) => {
                close();
                setText((t: string) => (t && !/\s$/.test(t) ? t + " " : t) + c);
                requestAnimationFrame(() => {
                  const el = ref.current!;
                  el.focus();
                  el.setSelectionRange(el.value.length, el.value.length);
                  sense(el);
                });
              };
              return (
                <>
                  <Item
                    icon="clip"
                    title="Photos and files"
                    desc={rule.say}
                    onClick={() => {
                      close();
                      input.current?.click();
                    }}
                  />
                  {s.folder && !cloud && <Item icon="at" title="A file from this folder" onClick={() => type1("@")} />}
                  <Item icon="layers" title="A skill" onClick={() => type1("/")} />
                  <Rule />
                  <Item
                    icon="plug"
                    title="Connectors"
                    onClick={() => {
                      close();
                      set({ route: { name: "plugins" } });
                    }}
                  />
                </>
              );
            }}
          </Menu>
          <Segmented
            small
            label="Mode"
            value={agent ? "agent" : "chat"}
            onChange={(v: string) =>
              set({
                mode: v === "agent" ? "agent" : s.source === "arena" ? "battle" : "direct",
                need: null,
                ...(v === "agent" && s.source !== "arena" && { agentOn: "local" }),
              })
            }
            options={[
              ["chat", "Chat"],
              ["agent", "Agent"],
            ]}
            className="bg-s1"
          />
          {!agent && s.source === "arena" && (
            <Menu
              side="top"
              width={270}
              label="What to make"
              trigger={({ open, props }: any) => (
                <button
                  type="button"
                  {...props}
                  title={`Makes: ${type[1]}`}
                  aria-label={`What to make: ${type[1]}`}
                  className={cn(
                    "ml-0.5 flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-soft hover:bg-s3 hover:text-ink",
                    open && "bg-s3",
                  )}
                >
                  <Icon name={type[2]} size={15} />
                  <span className="@max-[520px]:hidden">{type[1]}</span>
                  <Icon name="chevron-down" size={12} className="text-mute" />
                </button>
              )}
            >
              {(close: any) =>
                TYPES.map(([id, t, i, d]) => (
                  <Item
                    key={id}
                    icon={i}
                    title={t}
                    desc={d}
                    checked={s.type === id}
                    onClick={() => {
                      set({ type: id, need: null });
                      close();
                      ref.current?.focus();
                    }}
                  />
                ))
              }
            </Menu>
          )}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-0.5">
            {agent && s.source === "arena" ? <AgentButton /> : null}
            {!cloud && !agent && <ModelsButton A={A} B={B} />}
            {agent && !cloud && <ModelsSingle A={A} />}
            <button
              type="button"
              aria-label={busy ? "Stop" : "Send"}
              title={busy ? "Stop (Esc)" : "Send"}
              disabled={!busy && !text.trim() && !files.length}
              onClick={busy ? () => patchChat(chat.id, { stop: true }) : go}
              className="ml-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-md bg-inverse text-on-inverse transition-[transform,background-color,opacity] hover:bg-inverse-hover active:translate-y-px disabled:cursor-default disabled:opacity-30"
            >
              <Icon name={busy ? "square" : "arrow-up"} size={busy ? 13 : 17} />
            </button>
          </div>
        </div>
      </div>
      {(E || chat?.agentOn !== "cloud") && (
        <div className="flex flex-wrap items-center px-1 pt-1.5">
          {chat?.agentOn !== "cloud" && (
            <PlaceMenu>
              {({ props }: any) => (
                <button type="button" {...props} className={quiet}>
                  {cloud || s.useRepo ? <Brand name="github" size={13} bare /> : <Icon name="folder" size={13} />}
                  <span className="truncate">
                    {cloud
                      ? s.repo === "none"
                        ? "No repository"
                        : s.github
                          ? s.repo
                          : "Connect GitHub"
                      : s.useRepo
                        ? s.repo
                        : s.folder || "No folder"}
                  </span>
                </button>
              )}
            </PlaceMenu>
          )}
          {E && !chat && cloud && s.github && s.repo !== "none" && (
            <button type="button" className={quiet} onClick={() => set({ dialog: "github" })}>
              <Icon name="git-branch" size={13} />
              {s.branches?.[s.repo] || (REPOS.find((r) => r.n === s.repo) as any)?.branch || "main"}
            </button>
          )}
          {E && !cloud && s.folder && s.git?.branch && (
            <span className="flex h-7 items-center gap-1.5 px-2 text-[12px] text-mute">
              <Icon name="git-branch" size={13} />
              {s.git.branch}
            </span>
          )}
          {!E && (cloud ? s.github : s.folder || s.useRepo) && (
            <Menu
              side="top"
              width={220}
              label="Branch"
              trigger={({ props }: any) => (
                <button type="button" {...props} className={quiet}>
                  <Icon name="git-branch" size={13} />
                  {s.branch}
                </button>
              )}
            >
              {(close: any) => (
                <>
                  <MenuLabel>Start from</MenuLabel>
                  {["main", "develop"].map((b) => (
                    <Item
                      key={b}
                      icon="git-branch"
                      title={b}
                      checked={s.branch === b}
                      onClick={() => {
                        set({ branch: b });
                        close();
                      }}
                    />
                  ))}
                </>
              )}
            </Menu>
          )}
          {cloud ? (
            <span className="ml-auto truncate px-2 text-[12px] text-mute">Works on a copy, then opens one pull request</span>
          ) : (
            s.folder && (
              <>
                <Menu
                  side="top"
                  width={300}
                  label="Permissions"
                  trigger={({ props }: any) => (
                    <button type="button" {...props} className={cn(quiet, perm.danger && "text-ember hover:text-ember")}>
                      <Icon name={perm.icon} size={13} />
                      {perm.name}
                    </button>
                  )}
                >
                  {(close: any) =>
                    PERMS.map((p) => (
                      <Item
                        key={p.id}
                        icon={p.icon}
                        title={p.name}
                        desc={p.desc}
                        danger={p.danger}
                        checked={s.perm === p.id}
                        onClick={() => {
                          set({ perm: p.id });
                          close();
                        }}
                      />
                    ))
                  }
                </Menu>
                {s.source === "arena" && (
                  <label className="ml-auto flex h-7 cursor-pointer items-center gap-2 px-2 text-[12px] text-mute hover:text-ink">
                    <span className="truncate">Workspace Sync</span>
                    <Switch on={s.sync} onChange={(v: any) => set({ sync: v })} label="Workspace Sync" />
                  </label>
                )}
              </>
            )
          )}
          {E && s.source === "arena" && s.signedIn && <UsageRing push={!cloud && !s.folder} />}
        </div>
      )}
      <Pop
        at={box}
        open={!!menu && items.length > 0}
        side="top"
        width={340}
        boxRef={list}
        role="listbox"
        aria-label="Commands"
        onPointerDown={(e: any) => e.preventDefault()}
      >
        {items.map((x, i) => {
          if (x.head) return <MenuLabel key={i}>{x.head}</MenuLabel>;
          if (x.rule) return <Rule key={i} />;
          n++;
          const k = n,
            on = k === cur;
          return (
            <button
              key={x.id + i}
              type="button"
              role="option"
              aria-selected={on}
              data-on={on || undefined}
              tabIndex={-1}
              onPointerMove={() => at !== k && setAt(k)}
              onClick={x.run}
              className={cn(
                "flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-[4px] px-2 text-left",
                on && "bg-s3",
                x.dim && "text-soft",
                x.back && "font-semibold",
              )}
            >
              {x.back ? (
                <Icon name="back" size={14} className="text-mute" />
              ) : (
                x.glyph || (x.icon && <Icon name={x.icon} size={15} className="text-mute" />)
              )}
              <span className={cn("shrink-0 truncate", x.mono && "font-mono text-[12px]")}>{x.label}</span>
              <span className="min-w-0 flex-1 truncate text-right text-[12px] text-mute">{x.hint}</span>
              {x.more}
              {x.on && <Icon name="check" size={14} />}
            </button>
          );
        })}
      </Pop>
    </div>
  );
}
