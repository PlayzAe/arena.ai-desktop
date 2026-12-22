import React, { useEffect, useRef, useState } from "react";
import { Brand, Button, cn, Dialog, Icon, IconButton, Mark, Select, shortPath, useApp } from "./ui";
import { get, post } from "./api";
import { REPOS } from "./data";
import { textOf } from "./turns";
import { Search } from "./pages";

/* ---------- GitHub, for arena.ai's agent. The account and the list both come from arena.ai. ---------- */
export function RealGitHub({ onClose }: any) {
  const { s, set, E, toast } = useApp(),
    [st, setSt] = useState(s.github ? "connected" : "ask"),
    [q, setQ] = useState(""),
    [branches, setBranches] = useState<any>({}),
    [err, setErr] = useState(""),
    wait = useRef(false);
  useEffect(() => {
    E.github().then(
      (r: any) => r.status === "connected" && setSt("connected"),
      () => {},
    );
    return () => {
      if (wait.current) E.hideArena();
      wait.current = false;
    };
  }, []);
  const go = async (manage = false) => {
    setErr("");
    setSt("wait");
    wait.current = true;
    try {
      await post("/api/coding/connect", { manage });
      for (let i = 0; i < 200 && wait.current; i++) {
        await new Promise((ok) => setTimeout(ok, 2500));
        const r = await get("/api/coding").catch(() => ({ status: "waiting" }));
        if (r.status !== "connected" || (manage && i < 3)) continue;
        await E.github();
        wait.current = false;
        setSt("connected");
        if (!manage) toast("GitHub is connected.");
      }
      if (wait.current) throw new Error("GitHub wasn't approved in time. Try again when you're ready.");
    } catch (e: any) {
      setErr(e.message);
      setSt(s.github ? "connected" : "ask");
    }
    wait.current = false;
  };
  const list = REPOS.filter((r) => r.n.split("/").pop()!.toLowerCase().includes(q.trim().toLowerCase())),
    pick = async (r: any) => {
      set({ repo: r.n, need: null });
      if (branches[r.n]) return;
      const b = await get(`/api/coding/branches/${r.id}`).catch(() => null);
      if (b?.branches) setBranches((o: any) => ({ ...o, [r.n]: b.branches }));
    };
  return (
    <Dialog label="GitHub" onClose={onClose} width={500}>
      <div className="flex flex-col gap-5 p-5 @min-[420px]:p-6">
        <div className="flex items-center gap-3">
          <Mark size={30} state={st === "wait" ? "thinking" : "idle"} />
          <span className="h-px w-8 bg-line-strong" />
          <Brand name="github" size={30} bare />
          <IconButton icon="x" label="Close" onClick={onClose} className="-mr-2 ml-auto" />
        </div>
        {st === "connected" ? (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Pick a repository</h2>
              <p className="mt-1 text-soft">
                Arena Agent works on a copy and sends its changes back as a pull request. Nothing changes in your project until you merge
                it.
              </p>
            </div>
            <Search value={q} onChange={setQ} placeholder={`Search ${REPOS.length} repositories`} />
            <ul className="-mx-2 max-h-[300px] overflow-y-auto">
              {list.map((r: any) => (
                <li key={r.n}>
                  <button
                    type="button"
                    aria-pressed={s.repo === r.n}
                    onClick={() => pick(r)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left",
                      s.repo === r.n ? "bg-s3" : "hover:bg-s3",
                    )}
                  >
                    <Icon name={r.lock ? "lock" : "folder"} size={15} className="text-mute" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[12px] font-semibold">{r.n}</span>
                      {r.about && <span className="block truncate text-[12px] text-mute">{r.about}</span>}
                    </span>
                    {s.repo === r.n && <Icon name="check" size={14} />}
                  </button>
                  {s.repo === r.n && branches[r.n]?.length > 1 && (
                    <label className="flex items-center gap-2 px-2 pb-2 pl-10 text-[12px] text-mute">
                      Start from
                      <Select
                        value={s.branches?.[r.n] || r.branch}
                        onChange={(e: any) => set((o: any) => ({ branches: { ...o.branches, [r.n]: e.target.value } }))}
                        className="h-7 text-[12px]"
                      >
                        {branches[r.n].map((b: string) => (
                          <option key={b}>{b}</option>
                        ))}
                      </Select>
                    </label>
                  )}
                </li>
              ))}
              {!list.length && (
                <li className="px-2 py-3 text-mute">
                  {REPOS.length ? "Nothing matches." : "arena.ai may not use any repository yet. Choose some below."}
                </li>
              )}
            </ul>
            {err && (
              <p role="alert" className="text-ember">
                {err}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button kind="primary" disabled={!s.repo || s.repo === "none"} onClick={onClose}>
                Use this one
              </Button>
              <Button kind="quiet" onClick={() => go(true)}>
                Choose which ones it may use
              </Button>
              <Button
                kind="quiet"
                onClick={() =>
                  post("/api/coding/disconnect").then(
                    () => (E.github(), setSt("ask")),
                    (e) => setErr(e.message),
                  )
                }
              >
                Disconnect
              </Button>
            </div>
          </>
        ) : st === "wait" ? (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Approve it on GitHub</h2>
              <p className="mt-1 text-soft">
                GitHub's page is open in the arena.ai window. Pick your account there, or sign in to another one, and choose which
                repositories it may use.
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => E.showArena()}>I can't see it</Button>
              <Button kind="quiet" onClick={() => ((wait.current = false), E.hideArena(), setSt("ask"))}>
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="font-display text-[22px] leading-7">Connect GitHub</h2>
              <p className="mt-1 text-soft">
                Arena Agent needs it to work on your projects. You approve it on GitHub's own page and can take it back at any time.
              </p>
            </div>
            {err && (
              <p role="alert" className="text-ember">
                {err}
              </p>
            )}
            {s.signedIn ? (
              <div className="flex flex-wrap gap-2">
                <Button kind="primary" size="lg" data-autofocus onClick={() => go()}>
                  Connect GitHub
                </Button>
                <Button kind="quiet" size="lg" onClick={() => (set({ repo: "none", need: null }), onClose())}>
                  Work without a repository
                </Button>
              </div>
            ) : (
              <Button kind="primary" size="lg" onClick={() => set({ dialog: "signin" })}>
                Sign in to arena.ai first
              </Button>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}

/* ---------- What the agent sent back ---------- */
const PULL = /https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/;
export const pullOf = (chat: any) => {
  for (const t of [...(chat?.turns || [])].reverse())
    for (const l of Object.values(t.lanes || {}) as any[]) {
      const m = (textOf(l) + " " + l.parts.map((p: any) => `${p.out || ""} ${p.url || ""}`).join(" ")).match(PULL);
      if (m) return { url: m[0], repo: m[1], n: +m[2] };
    }
  return null;
};
/* The repository or pull request, as a folder on this PC. */
export function useCopy() {
  const { E, toast } = useApp(),
    [st, setSt] = useState<any>({ at: "idle" });
  const copy = async (repo: string, pr?: number) => {
    const path = await (window as any).desktop?.pickFolder?.();
    if (!path) return;
    setSt({ at: "busy" });
    try {
      const r = await post("/api/coding/copy", { repo, pr, path });
      E.addFolder(r.folder);
      setSt({ at: "done", folder: r.folder });
      toast(`${repo.split("/")[1]} is on this PC, in ${shortPath(r.folder, 50)}.`);
    } catch (e: any) {
      setSt({ at: "idle", err: e.message });
    }
  };
  return { ...st, copy };
}
export function PullCard({ pr }: any) {
  const { at, folder, err, copy } = useCopy();
  return (
    <section aria-label="Pull request" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-s2 p-4">
      <Mark size={28} state={at === "busy" ? "thinking" : "done"} />
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">
          Pull request {pr.n} on {pr.repo.split("/")[1]}
        </p>
        <p title={folder} className={cn("break-words text-[12px]", err ? "text-ember" : "text-soft")}>
          {err ||
            (folder
              ? shortPath(folder, 60)
              : at === "busy"
                ? "Bringing it to this PC"
                : "The agent's changes wait there. Look at them, or try them on this PC before you merge.")}
        </p>
      </div>
      <Button size="sm" kind="quiet" icon="download" disabled={at === "busy"} onClick={() => copy(pr.repo, pr.n)}>
        {folder ? "Update my copy" : "Try it on this PC"}
      </Button>
      <Button size="sm" kind="primary" icon="external" onClick={() => window.open(pr.url, "_blank")}>
        Open on GitHub
      </Button>
    </section>
  );
}
export function RealStrip() {
  const { s, set, chat } = useApp(),
    c = s.coding?.[chat.id],
    name = c?.repo || s.repoOf?.[chat.id];
  if (!name) return null;
  const sum = (k: string) => (c?.files || []).reduce((n: number, f: any) => n + f[k], 0);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line-subtle py-1.5 pl-3.5 pr-2 text-[12px]">
      <Brand name="github" size={14} bare />
      <span className="truncate font-medium">{name.split("/")[1]}</span>
      {c?.branch && (
        <span className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-mute">
          <Icon name="git-branch" size={13} />
          <span className="truncate">{c.branch}</span>
        </span>
      )}
      <span className="flex-1" />
      {c?.files?.length > 0 ? (
        <Button size="sm" kind="quiet" className="font-mono" onClick={() => set({ panel: "changes" })}>
          <span className="text-laurel">+{sum("add")}</span> <span className="text-ember">−{sum("cut")}</span>
        </Button>
      ) : (
        <span className="h-7 content-center px-2 text-mute">Works on its own copy</span>
      )}
      {c?.url && (
        <Button size="sm" icon={c.status === "merged" ? "merge" : "pr"} onClick={() => window.open(c.url, "_blank")}>
          {c.status === "merged" ? "Merged" : `Pull request ${c.pr}`}
        </Button>
      )}
    </div>
  );
}
