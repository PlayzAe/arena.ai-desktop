import React, { useEffect, useMemo, useState } from "react";
import { Bar, Menu, Brand, Button, cn, Code, Icon, IconButton, Segmented, shortPath, useApp } from "./ui";
import { get, pageLink, post } from "./api";
import { contentsOf, filesOf } from "./turns";
import { FileTree } from "./files";
import { Grip } from "./dock";
import AITodo from "./vendor/kokonut/ai-todo";

/* ---------- The side panel, about the open chat only ---------- */
const PAGE = /\.html?$/i,
  PICTURE = /\.(png|jpe?g|webp|gif|svg|avif)$/i;
/* The engine reads files by their place inside the current folder. */
const inside = (f: any, root: string) => {
  const p = String(f.abs || "").replace(/\\/g, "/"),
    r = (root || "").replace(/\\/g, "/").replace(/\/$/, "") + "/";
  return f.abs && r.length > 1 && p.toLowerCase().startsWith(r.toLowerCase()) ? p.slice(r.length) : f.path;
};
function Peek({ f, onClose }: any) {
  const { s, chat } = useApp(),
    kept = useMemo(() => contentsOf(chat?.turns).get(f.path), [chat?.turns, f.path]),
    rel = inside(f, s.root),
    page = PAGE.test(f.path),
    [view, setView] = useState(page ? "page" : "code"),
    [got, setGot] = useState<any>(null);
  useEffect(() => {
    setGot(null);
    if (PICTURE.test(f.path)) return;
    let off = false;
    get("/api/workspace/file?path=" + encodeURIComponent(rel)).then(
      (r) => off || setGot({ text: r.content }),
      (e) =>
        off ||
        setGot({
          why: e.status === 404 ? "This file isn't in the folder any more. It may have been moved, renamed or deleted." : e.message,
        }),
    );
    return () => {
      off = true;
    };
  }, [rel]);
  return (
    <section aria-label={f.path} className="flex min-w-0 flex-col gap-2">
      <div className="flex h-8 items-center gap-1">
        <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{f.path}</span>
        {page && !got?.why && (
          <Segmented
            small
            value={view}
            label="Show"
            onChange={setView}
            options={[
              ["page", "Page"],
              ["code", "Code"],
            ]}
          />
        )}
        <IconButton icon="x" size={14} label="Close this file" className="size-7" onClick={onClose} />
      </div>
      {got?.why ? (
        <>
          {kept !== undefined ? (
            <>
              <p className="text-[12px] text-mute">Not on this PC. This is how the chat left it.</p>
              <div className="max-h-[520px] overflow-y-auto">
                <Code lang={f.path.split(".").pop()} code={kept} />
              </div>
            </>
          ) : (
            <p className="rounded-lg bg-s2 p-3 text-soft">{got.why}</p>
          )}
          {kept === undefined && f.diffs?.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-line">
              <p className="px-3 py-2 text-[12px] text-mute">What this chat wrote in it</p>
              {f.diffs.map((d: string, i: number) => (
                <Diff key={i} text={d} />
              ))}
            </div>
          )}
        </>
      ) : PICTURE.test(f.path) ? (
        <img src={pageLink(rel)} alt={f.path} className="max-h-[420px] rounded-lg border border-line object-contain" />
      ) : view === "page" ? (
        <iframe
          title={f.path}
          src={pageLink(rel)}
          sandbox="allow-scripts allow-modals"
          className="h-[420px] w-full rounded-lg border border-line bg-white"
        />
      ) : got ? (
        <div className="max-h-[520px] overflow-y-auto">
          <Code lang={f.path.split(".").pop()} code={got.text} />
        </div>
      ) : (
        <p className="text-mute">Opening</p>
      )}
    </section>
  );
}
const Empty = ({ children }: any) => <p className="px-1 pt-2 text-pretty text-mute">{children}</p>;
function Diff({ text }: any) {
  return (
    <pre className="overflow-x-auto bg-s0 py-1.5 font-mono text-[12px] leading-[19px]">
      {text
        .split("\n")
        .filter((l: string) => !/^(---|\+\+\+)( |$)/.test(l))
        .map((l: string, i: number) => (
          <span
            key={i}
            className={cn(
              "block w-max min-w-full px-3",
              l[0] === "+" ? "bg-laurel-subtle" : l[0] === "-" ? "bg-ember-subtle" : l.startsWith("@@") ? "text-sky" : "text-mute",
            )}
          >
            {l || " "}
          </span>
        ))}
    </pre>
  );
}
/* An agent's changes live on its branch on GitHub. Each file's difference is fetched when you open it. */
function CloudChanges({ c }: any) {
  const { chat } = useApp(),
    [open, setOpen] = useState<any>({}),
    [got, setGot] = useState<any>({});
  const flip = async (path: string) => {
    setOpen((o: any) => ({ ...o, [path]: !o[path] }));
    if (got[path]) return;
    const r = await get(
      `/api/chats/${encodeURIComponent(chat.id)}/coding/file?node=${encodeURIComponent(c.node)}&path=${encodeURIComponent(path)}`,
    ).catch((e) => ({ why: e.message }));
    setGot((o: any) => ({
      ...o,
      [path]: r.patch
        ? { v: r.patch.slice(Math.max(0, r.patch.indexOf("@@"))) }
        : { why: r.why || (r.binary ? "A picture or other file without text." : "Nothing to show.") },
    }));
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-mute">
        These are on the branch {c.branch}. Your project changes only when you merge the pull request.
      </p>
      {c.files.map((f: any) => (
        <section key={f.path} aria-label={f.path} className="overflow-hidden rounded-lg border border-line-subtle bg-s2">
          <button
            type="button"
            aria-expanded={!!open[f.path]}
            onClick={() => flip(f.path)}
            className="flex h-10 w-full cursor-pointer items-center gap-1.5 px-2 text-left"
          >
            <Icon name="chevron-right" size={14} className={cn("text-mute transition-transform", open[f.path] && "rotate-90")} />
            <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{f.path}</span>
            <span className="shrink-0 font-mono text-[12px]">
              <span className="text-laurel">+{f.add}</span> <span className="text-ember">−{f.cut}</span>
            </span>
          </button>
          {open[f.path] &&
            (got[f.path]?.v ? (
              <Diff text={got[f.path].v} />
            ) : (
              <p className="px-3 pb-3 text-[12px] text-mute">{got[f.path]?.why || "Opening"}</p>
            ))}
        </section>
      ))}
    </div>
  );
}
const CHECK: any = {
  success: ["check", "text-laurel", "Passed"],
  failure: ["x", "text-ember", "Failed"],
  timed_out: ["x", "text-ember", "Timed out"],
  cancelled: ["x", "text-mute", "Cancelled"],
  skipped: ["minus", "text-mute", "Skipped"],
  neutral: ["minus", "text-mute", "Skipped"],
};
function Changes({ files }: any) {
  const { chat, E, toast } = useApp(),
    [open, setOpen] = useState<any>({}),
    [busy, setBusy] = useState(false),
    points = chat.turns.flatMap((t: any) => Object.values(t.checkpoints || {}));
  const back = async () => {
    setBusy(true);
    try {
      // Newest first, so every file ends up as it was before this chat's first change.
      for (const id of points.slice().reverse()) await E.restore(String(id));
      toast("The files are back as they were before this chat.");
    } catch (e: any) {
      toast(e.message);
    }
    setBusy(false);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <span className="font-semibold">
          {files.length} {files.length === 1 ? "file" : "files"} changed
        </span>
        <span className="font-mono text-[12px]">
          <span className="text-laurel">+{files.reduce((n: number, f: any) => n + f.add, 0)}</span>{" "}
          <span className="text-ember">−{files.reduce((n: number, f: any) => n + f.cut, 0)}</span>
        </span>
        <span className="flex-1" />
        {points.length > 0 && (
          <Button size="sm" kind="quiet" icon="undo" disabled={busy} onClick={back}>
            {busy ? "Putting back" : "Put all back"}
          </Button>
        )}
      </div>
      {files.map((f: any) => (
        <section key={f.path} aria-label={f.path} className="overflow-hidden rounded-lg border border-line-subtle bg-s2">
          <button
            type="button"
            aria-expanded={!!open[f.path]}
            disabled={!f.diffs.length}
            onClick={() => setOpen({ ...open, [f.path]: !open[f.path] })}
            className="flex h-10 w-full cursor-pointer items-center gap-1.5 px-2 text-left disabled:cursor-default"
          >
            <Icon
              name="chevron-right"
              size={14}
              className={cn("text-mute transition-transform", open[f.path] && "rotate-90", !f.diffs.length && "opacity-0")}
            />
            <span className="min-w-0 flex-1 truncate font-mono text-[12px]">{f.path}</span>
            <span className="shrink-0 font-mono text-[12px]">
              <span className="text-laurel">+{f.add}</span> <span className="text-ember">−{f.cut}</span>
            </span>
          </button>
          {open[f.path] && f.diffs.map((d: string, i: number) => <Diff key={i} text={d} />)}
        </section>
      ))}
    </div>
  );
}
const Row = ({ icon, k, v }: any) => (
  <div className="flex h-8 items-center gap-2.5">
    <Icon name={icon} className="text-mute" />
    <span className="shrink-0">{k}</span>
    <span className="ml-auto truncate pl-3 text-[12px] text-mute">{v}</span>
  </div>
);
const PARTS: any = [
  ["messages", "Messages", "bg-sky"],
  ["mcp", "Plugins", "bg-lane-b"],
  ["skills", "Skills", "bg-ochre"],
  ["memory", "Memory", "bg-laurel"],
  ["system_tools", "File tools", "bg-mute"],
  ["system", "Instructions", "bg-line-strong"],
];
export function Room({ id }: any) {
  const { E, toast, chat } = useApp(),
    [c, setC] = useState<any>(null),
    load = () => get(id ? `/api/chats/${encodeURIComponent(id)}/context` : "/api/context").then(setC, () => {});
  useEffect(() => {
    load();
  }, [id, chat?.state]);
  if (!c) return null;
  const used = c.total_tokens || 0,
    limit = used + (c.free_tokens || 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <span className="font-display text-[28px] font-[350] leading-8">{Math.round(c.pct_used || 0)}%</span>
        <span className="pb-1 text-[12px] tabular-nums text-mute">
          {Math.round(used / 1000)}k of {Math.round(limit / 1000)}k tokens
        </span>
      </div>
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-s4">
        {PARTS.map(
          ([k, , tone]: any) =>
            c.breakdown?.[k] > 0 && <span key={k} className={cn("h-full", tone)} style={{ flexGrow: c.breakdown[k] }} />,
        )}
        <span style={{ flexGrow: c.free_tokens || 1 }} />
      </div>
      <ul className="flex flex-col gap-1.5">
        {PARTS.map(
          ([k, name, tone]: any) =>
            c.breakdown?.[k] > 0 && (
              <li key={k} className="flex items-center gap-2 text-[12px]">
                <span className={cn("size-2 rounded-[2px]", tone)} />
                <span className="flex-1 text-soft">{name}</span>
                <span className="tabular-nums text-mute">{(c.breakdown[k] / 1000).toFixed(1)}k</span>
              </li>
            ),
        )}
      </ul>
      {id && (
        <Button size="sm" className="self-start" onClick={() => E.compact(id).then(load, (e: any) => toast(e.message))}>
          Make room now
        </Button>
      )}
    </div>
  );
}
/* The two things that run out: this chat, and today's credits. */
const Limit = ({ name, pct, right, say }: any) => (
  <div>
    <div className="flex items-baseline justify-between gap-4">
      <span className="font-semibold">{name}</span>
      <span className="text-[12px] text-mute">
        {right && <span className="mr-2">{right}</span>}
        <span className="font-semibold tabular-nums text-ink">{pct}%</span>
      </span>
    </div>
    <Bar value={pct / 100} tone={pct >= 85 ? "bg-ochre" : "bg-[var(--accent)]"} className="mt-1.5 h-1.5" />
    <p className="mt-1.5 text-pretty text-[12px] text-mute">{say}</p>
  </div>
);
export function UsageRing({ push }: any) {
  const { s, chat, go } = useApp(),
    [full, setFull] = useState(0),
    id = chat?.real ? chat.id : "",
    used = s.credits?.used ?? null,
    most = Math.max(full, used ?? 0),
    r = s.credits?.reset && new Date(s.credits.reset * 1000);
  useEffect(() => {
    setFull(0);
    if (id)
      get(`/api/chats/${encodeURIComponent(id)}/context`).then(
        (c) => setFull(Math.min(100, Math.round(c.pct_used || 0))),
        () => {},
      );
  }, [id, chat?.state, chat?.turns?.length]);
  return (
    <Menu
      label="Usage"
      role="dialog"
      side="top"
      align="end"
      width={330}
      className={push ? "ml-auto" : ""}
      trigger={({ open, props }: any) => (
        <button
          type="button"
          {...props}
          aria-label={`Usage: this chat is ${full}% full${used === null ? "" : `, ${used}% of today's credits used`}`}
          className={cn(
            "flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] font-semibold tabular-nums text-soft hover:bg-s3 hover:text-ink",
            open && "bg-s3 text-ink",
          )}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
            <circle cx="10" cy="10" r="7.5" fill="none" stroke="var(--s4)" strokeWidth="3" />
            <circle
              cx="10"
              cy="10"
              r="7.5"
              fill="none"
              stroke={most >= 85 ? "var(--ochre)" : "var(--accent)"}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${(most / 100) * 47.1} 48`}
              transform="rotate(-90 10 10)"
              className="transition-[stroke-dasharray] duration-500"
            />
          </svg>
          {used !== null && `${used}%`}
        </button>
      )}
    >
      {(close: any) => (
        <div className="flex flex-col gap-4 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-mute">Usage on arena.ai</span>
            <Button size="sm" kind="quiet" className="-mr-1.5" onClick={() => (close(), go({ name: "settings", page: "usage" }))}>
              See all
            </Button>
          </div>
          <Limit
            name="This chat"
            pct={full}
            say={
              id
                ? full >= 85
                  ? "Nearly full. Soon arena.ai will ask you to start a new chat. You can also make room in the side panel."
                  : "How full it is. When it's full, arena.ai asks you to start a new chat."
                : "A new chat starts empty."
            }
          />
          {used !== null && (
            <Limit
              name="Today's credits"
              pct={used}
              right={
                r
                  ? `Resets ${r.toLocaleDateString("en-GB", { weekday: "short" })} ${r.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
                  : ""
              }
              say={
                r
                  ? "Shared by all your chats and the agent. The agent uses the most."
                  : "They refill 24 hours after your first message of the day."
              }
            />
          )}
        </div>
      )}
    </Menu>
  );
}
/* A chat whose files aren't on this PC says so, and offers to put them there. */
function Missing({ files }: any) {
  const { chat, E, toast } = useApp(),
    texts = useMemo(() => contentsOf(chat?.turns), [chat?.turns]),
    [gone, setGone] = useState(false),
    [busy, setBusy] = useState(false),
    first = files.find((f: any) => texts.has(f.path)) || files[0],
    { s } = useApp();
  useEffect(() => {
    setGone(false);
    if (!first) return;
    let off = false;
    get("/api/workspace/file?path=" + encodeURIComponent(inside(first, s.root))).catch((e) => off || setGone(e.status === 404));
    return () => {
      off = true;
    };
  }, [chat?.id, chat?.path, s.root, first?.path]);
  if (!gone) return null;
  const pull = chat.arena && chat.type === "code",
    n = pull ? files.length : texts.size;
  const save = async () => {
    const path = await (window as any).desktop?.pickFolder?.();
    if (!path) return;
    setBusy(true);
    try {
      const at = `/api/chats/${encodeURIComponent(chat.id)}`,
        r = pull
          ? await post(`${at}/sync-project`, { path })
          : await post(`${at}/save-files`, { path, files: [...texts].map(([path, content]) => ({ path, content })) });
      await E.moved(chat.id, r.folder);
      toast(`${r.written} ${r.written === 1 ? "file" : "files"} saved in ${shortPath(r.folder, 44)}.`);
    } catch (e: any) {
      toast(e.message);
    }
    setBusy(false);
  };
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-ochre-line bg-ochre-subtle p-3">
      <div className="min-w-0 flex-1 basis-44">
        <p className="font-semibold">These files aren't on this PC</p>
        <p className="text-[12px] text-soft">
          {n
            ? "The chat remembers what's in them. Pick a folder and they'll be saved there."
            : "They were moved or deleted, and the chat only kept what changed."}
        </p>
      </div>
      {n > 0 && (
        <Button size="sm" kind="primary" icon="download" disabled={busy} onClick={save}>
          {busy ? "Saving" : "Save to this PC"}
        </Button>
      )}
    </div>
  );
}
function Info({ todos }: any) {
  const { s, chat, go } = useApp(),
    cloud = s.coding?.[chat?.id],
    on = Object.values(s.real || {}).filter((x: any) => x.enabled) as any[];
  return (
    <div className="flex flex-col gap-6 px-1">
      <section>
        <Row
          icon="cpu"
          k="Runs on"
          v={
            chat?.agentOn === "cloud"
              ? "arena.ai's cloud"
              : s.source === "arena"
                ? "arena.ai"
                : s.source === "keys"
                  ? "Your key"
                  : "This PC"
          }
        />
        {cloud ? (
          <>
            <Row icon="folder" k="Repository" v={cloud.repo} />
            <Row icon="git-branch" k="Branch" v={cloud.branch || "Not made yet"} />
            <Row
              icon="pr"
              k="Pull request"
              v={cloud.pr ? `Number ${cloud.pr}, ${cloud.status === "merged" ? "merged" : "open"}` : "None yet"}
            />
          </>
        ) : (
          <>
            <Row icon="folder" k="Folder" v={chat ? shortPath(chat.path, 34) || "None" : s.folder || "None"} />
            <Row icon="git-branch" k="Branch" v={s.git?.branch || "None"} />
          </>
        )}
      </section>
      {cloud?.pr && (
        <section>
          <h3 className="mb-1 font-semibold">Checks on GitHub</h3>
          {cloud.checks.length ? (
            cloud.checks.map((c: any, i: number) => {
              const [icon, tone, say] = CHECK[c.state] || ["clock", "text-ochre", "Running"];
              return (
                <div key={i} className="flex h-8 items-center gap-2.5">
                  <Icon name={icon} size={14} className={tone} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-[12px] text-mute">{say}</span>
                </div>
              );
            })
          ) : (
            <p className="text-[12px] text-mute">This repository has no checks for it.</p>
          )}
        </section>
      )}
      {todos?.length > 0 && (
        <section>
          <p className="mb-2 text-[12px] text-mute">The model's own plan for this task. It ticks things off as it goes.</p>
          <div className="kk">
            <AITodo
              title="Plan"
              todos={todos.map((t: any, i: number) => ({
                id: String(i),
                content: t.text,
                activeForm: t.text,
                status: t.state === "done" ? "completed" : t.state === "doing" ? "in_progress" : "pending",
              }))}
            />
          </div>
        </section>
      )}
      <section>
        <div className="mb-1 flex items-center">
          <h3 className="flex-1 font-semibold">Plugins that are on</h3>
          <IconButton icon="plus" size={14} label="Add a plugin" className="size-7" onClick={() => go({ name: "plugins" })} />
        </div>
        {on.length ? (
          on.map((x) => (
            <div key={x.name} className="flex h-9 items-center gap-2.5">
              <Brand name={"c:" + x.name} size={20} bare />
              <span className="flex-1 truncate">{x.title || x.name}</span>
              <span className="text-[12px] text-mute">
                {x.status === "connected" ? `${x.tool_count ?? x.tools?.length ?? ""} tools` : x.status}
              </span>
            </div>
          ))
        ) : (
          <p className="text-[12px] text-mute">None yet.</p>
        )}
      </section>
      <section>
        <h3 className="mb-2 font-semibold">Room left in this chat</h3>
        <Room id={chat?.real ? chat.id : ""} />
      </section>
    </div>
  );
}
export function RealPanel() {
  const { s, set, chat } = useApp(),
    [on, setOn] = useState<any>(null),
    cloud = s.coding?.[chat?.id],
    files: any[] = useMemo(
      () => (cloud?.files?.length ? cloud.files.map((f: any) => ({ ...f, diffs: [] })) : filesOf(chat?.turns)),
      [chat?.turns, cloud],
    ),
    links = useMemo(
      () => [
        ...new Set<string>(
          (chat?.turns || []).flatMap((t: any) =>
            Object.values(t.lanes || {}).flatMap((l: any) => l.parts.filter((p: any) => p.t === "link").map((p: any) => p.url)),
          ),
        ),
      ],
      [chat?.turns],
    ),
    pages = files.filter((f) => PAGE.test(f.path)),
    todos = [...(chat?.turns || [])].reverse().find((t: any) => t.todos?.length)?.todos,
    view = ["context", "changes", "files", "preview"].includes(s.panel) ? s.panel : "context";
  useEffect(() => setOn(null), [chat?.id]);
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-[10px] bg-s1">
      <div className="flex h-11 shrink-0 items-center gap-1 pl-1.5 pr-2">
        <Grip id="panel" />
        <Segmented
          small
          tight
          value={view}
          label="Side panel"
          onChange={(v: string) => set({ panel: v })}
          options={[
            ["context", "Info"],
            ["changes", "Changes"],
            ["files", "Files"],
            ["preview", "Preview"],
          ]}
          className="min-w-0 flex-1"
        />
        <IconButton icon="x" label="Close the side panel" onClick={() => set({ panel: null })} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 pt-1">
        {view === "context" && <Info todos={todos} />}
        {view === "changes" &&
          (cloud?.files?.length ? (
            <CloudChanges c={cloud} />
          ) : files.length ? (
            <>
              <Missing files={files} />
              <Changes files={files} />
            </>
          ) : (
            <Empty>This chat hasn't changed any files. When a model edits one, you see exactly what it changed here.</Empty>
          ))}
        {view === "files" &&
          (files.length ? (
            <div className="flex flex-col gap-4">
              {!cloud && <Missing files={files} />}
              <FileTree key={chat?.id} files={files} onOpen={(f: any) => (cloud ? set({ panel: "changes" }) : setOn(f))} />
              {on && <Peek key={on.path} f={files.find((f) => f.path === on.path) || on} onClose={() => setOn(null)} />}
            </div>
          ) : (
            <Empty>Files this chat writes show up here. Files from other chats stay with those chats.</Empty>
          ))}
        {view === "preview" &&
          (pages.length || links.length ? (
            <div className="flex flex-col gap-4">
              {links.map((u) => (
                <Button key={u} icon="external" className="self-start" onClick={() => window.open(u, "_blank")}>
                  Open {u.startsWith("https://") ? new URL(u).host : "the page"}
                </Button>
              ))}
              {pages.slice(0, 3).map((f) => (
                <Peek key={f.path} f={f} onClose={() => set({ panel: "files" })} />
              ))}
            </div>
          ) : (
            <Empty>Pages and sites a model builds in this chat open here.</Empty>
          ))}
      </div>
    </div>
  );
}
