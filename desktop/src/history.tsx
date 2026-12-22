import React, { useEffect, useState } from "react";
import { Button, cn, Icon, Mark, ModeGlyph, Segmented, shortPath, useApp } from "./ui";
import { del, get, post } from "./api";
import { Search, Sheet } from "./pages";

/* ---------- Every chat on your arena.ai account, also the ones that were never on this PC ---------- */
const KIND = (e: any) =>
  e.mode === "agent" ? "agent" : e.modality === "code" ? "code" : ["image", "video"].includes(e.modality) ? "image" : "text";
const NAME: any = {
  battle: "Battle",
  side: "Side by side",
  "side-by-side": "Side by side",
  direct: "Direct",
  merge: "Merge",
  agent: "Arena Agent",
};
export function History() {
  const { s, set, E, toast } = useApp(),
    [rows, setRows] = useState<any[] | null>(null),
    [next, setNext] = useState<string | null>(null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(""),
    [kind, setKind] = useState("all"),
    [q, setQ] = useState("");
  const more = async (cursor = "") => {
    setErr("");
    setBusy("list");
    try {
      const r = await get("/api/arena-chats?limit=50" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
      setRows((o) => [...(cursor ? o || [] : []), ...(r.entries || [])]);
      setNext(r.pagination?.hasMore ? r.pagination.cursor : null);
    } catch (e: any) {
      setErr(e.message);
      setRows((o) => o || []);
    }
    setBusy("");
  };
  useEffect(() => {
    if (s.signedIn) more();
  }, [s.signedIn]);
  const open = async (e: any) => {
    setBusy(e.id);
    try {
      await E.openArena(e);
    } catch (x: any) {
      toast(x.message);
    }
    setBusy("");
  };
  const list = (rows || []).filter((e) => (kind === "all" || KIND(e) === kind) && (e.title || "").toLowerCase().includes(q.toLowerCase()));
  let head = "";
  return (
    <Sheet
      title="Your arena.ai chats"
      sub="Everything on your account, also from before you had this app. Open one to read it here, with its pictures, steps and live preview."
    >
      {!s.signedIn ? (
        <Button kind="primary" className="self-start" onClick={() => set({ dialog: "signin" })}>
          Sign in to see them
        </Button>
      ) : !rows ? (
        <p className="flex items-center gap-3 text-mute">
          <Mark size={20} state="thinking" /> Asking arena.ai
        </p>
      ) : (
        <div className="flex flex-col">
          <div className="mb-2 flex flex-wrap gap-2">
            <Search value={q} onChange={setQ} placeholder="Search titles" />
            <Segmented
              value={kind}
              onChange={setKind}
              label="Kind"
              options={[
                ["all", "All"],
                ["text", "Text"],
                ["code", "Code"],
                ["image", "Pictures"],
                ["agent", "Agent"],
              ]}
              className="border border-line"
            />
          </div>
          {err && (
            <div className="my-3 flex items-center gap-3">
              <p role="alert" className="text-ember">
                {err}
              </p>
              <Button size="sm" onClick={() => more()}>
                Try again
              </Button>
            </div>
          )}
          <ul>
            {list.map((e) => {
              const t = new Date(e.updated_at || e.created_at || 0),
                month = t.getTime() ? t.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "",
                first = month !== head;
              head = month;
              return (
                <li key={e.id}>
                  {first && <h2 className="pb-1 pt-5 text-[12px] font-medium text-mute">{month}</h2>}
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => open(e)}
                    className="flex h-12 w-full cursor-pointer items-center gap-3 border-b border-line-subtle px-1 text-left hover:bg-s2 disabled:cursor-default"
                  >
                    {busy === e.id ? (
                      <Mark size={18} state="thinking" />
                    ) : (
                      <ModeGlyph mode={e.mode === "side-by-side" ? "side" : e.mode} size={16} className="text-mute" />
                    )}
                    <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
                    {KIND(e) === "code" && (
                      <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-soft">
                        <Icon name="code" size={13} /> Has a project
                      </span>
                    )}
                    {e.local_chat_id && <span className="shrink-0 text-[12px] text-laurel @max-[560px]:hidden">On this PC</span>}
                    <span className="w-24 shrink-0 text-right text-[12px] text-mute @max-[560px]:hidden">{NAME[e.mode] || ""}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!list.length && !err && <p className="py-6 text-mute">{rows.length ? "Nothing matches." : "No chats on this account yet."}</p>}
          {next && (
            <Button className="mt-4 self-center" disabled={busy === "list"} onClick={() => more(next)}>
              {busy === "list" ? "Getting more" : "Show older chats"}
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}

/* ---------- A project a model built on arena.ai: put it on this PC, install what it needs, run it ---------- */
export function Project({ lane }: any) {
  const { chat, E, toast, s, go } = useApp(),
    [st, setSt] = useState<any>({ at: "idle" }),
    mine = !!chat.path,
    two = !!chat.turns.at(-1)?.lanes?.b,
    [side, setSide] = useState(lane || (["a", "b"].includes(chat.turns.at(-1)?.vote) ? chat.turns.at(-1).vote : "a"));
  const folder = st.folder || chat.path;
  const run = async (path: string) => {
    setSt((o: any) => ({ ...o, at: "starting", folder: path }));
    try {
      let r = await post("/api/workspace/run-local", { path });
      for (let i = 0; i < 90 && r.running && !r.urls?.length; i++) {
        await new Promise((ok) => setTimeout(ok, 1500));
        r = { ...r, ...(await get(`/api/workspace/run-local/${r.id}`)) };
      }
      if (!r.urls?.length)
        throw new Error(
          `It stopped before it was ready. ${
            String(r.log || "")
              .trim()
              .split("\n")
              .pop() || ""
          }`,
        );
      setSt((o: any) => ({ ...o, at: "live", id: r.id, url: r.urls[0] }));
    } catch (e: any) {
      setSt((o: any) => ({ ...o, at: "ready", err: e.message, node: /npm_missing|npm_broken/.test(e.body?.code || "") }));
    }
  };
  const pull = async () => {
    const path = await (window as any).desktop?.pickFolder?.();
    if (!path) return;
    setSt({ at: "pulling" });
    try {
      const r = await post(`/api/chats/${encodeURIComponent(chat.id)}/sync-project`, { path, lane: side });
      await E.moved(chat.id, r.folder);
      setSt({
        at: "ready",
        folder: r.folder,
        n: r.written,
        runs: r.runs,
        err: r.setup?.ok === false ? r.setup.error : "",
        node: r.setup?.missing,
        lost: r.images_missing?.length,
      });
      // In Bypass nothing asks again. In every other mode the last step, a live server, is yours to start.
      if (r.runs && s.perm === "bypass" && r.setup?.ok !== false) run(r.folder);
    } catch (e: any) {
      setSt({ at: "idle", err: e.message });
    }
  };
  const busy = ["pulling", "starting"].includes(st.at);
  return (
    <section aria-label="Project" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-s2 p-4">
      <Mark size={28} state={busy ? "thinking" : st.at === "live" ? "done" : "idle"} />
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">
          {st.at === "pulling"
            ? "Getting the files and installing what they need"
            : st.at === "starting"
              ? "Starting it on this PC"
              : st.at === "live"
                ? "It's running on this PC"
                : st.at === "ready"
                  ? "The project is on this PC"
                  : mine
                    ? "This project is in a folder on this PC"
                    : "This project is still only on arena.ai"}
        </p>
        <p title={folder || undefined} className={cn("break-words text-[12px]", st.err ? "text-ember" : "text-soft")}>
          {st.err ||
            (st.at === "pulling"
              ? "This can take a minute or two the first time."
              : st.at === "live"
                ? st.url
                : folder
                  ? shortPath(folder, 60) + (st.lost ? `. ${st.lost} pictures are no longer on arena.ai.` : "")
                  : "Pick a folder and the app sets it all up: files, packages, everything. It asks before it starts a live server.")}
        </p>
      </div>
      {!busy && two && !folder && (
        <Segmented
          small
          value={side}
          label="Which one"
          onChange={setSide}
          options={[
            ["a", "Answer A"],
            ["b", "Answer B"],
          ]}
          className="border border-line"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {st.node && (
          <Button size="sm" kind="primary" onClick={() => go({ name: "settings", page: "components" })}>
            Get Node.js
          </Button>
        )}
        {st.at === "live" ? (
          <>
            <Button
              size="sm"
              kind="quiet"
              onClick={() =>
                del(`/api/workspace/run-local/${st.id}`).then(
                  () => setSt((o: any) => ({ ...o, at: "ready" })),
                  (e) => toast(e.message),
                )
              }
            >
              Stop
            </Button>
            <Button size="sm" kind="primary" icon="external" onClick={() => window.open(st.url, "_blank")}>
              Open it
            </Button>
          </>
        ) : (
          !busy && (
            <>
              {folder && (st.runs ?? true) && !st.node && (
                <Button size="sm" kind="primary" icon="play" onClick={() => run(folder)}>
                  Run it on this PC
                </Button>
              )}
              <Button size="sm" kind={folder ? "quiet" : "primary"} icon="download" onClick={pull}>
                {folder ? "Download again" : "Download to this PC"}
              </Button>
            </>
          )
        )}
      </div>
    </section>
  );
}
