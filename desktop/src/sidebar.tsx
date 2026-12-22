import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn, EASE, Icon, IconButton, Item, Kbd, Mark, Menu, MenuLabel, ModeGlyph, Rule, Segmented, useApp } from "./ui";
import { SOURCES } from "./data";
import { Grip } from "./dock";

/* ---------- Where a chat sits. "f:" groups are project folders, everything else is a folder someone made. ---------- */
const homeOf = (c: any) => c.group || "f:" + (c.folder || "");
export function groupsOf(s: any) {
  const known = new Set(s.groups.map((g: any) => g.id)),
    mine = s.chats.filter((c: any) => c.source === s.source);
  const all = [...s.groups, ...[...new Set(mine.map(homeOf))].filter((id) => !known.has(id)).map((id) => ({ id }))];
  return [...all.filter((g) => g.top), ...all.filter((g) => !g.top)]
    .map((g) => ({
      ...g,
      own: !String(g.id).startsWith("f:"),
      label: g.name || g.id.slice(2) || "No folder",
      chats: mine.filter((c: any) => homeOf(c) === g.id),
    }))
    .filter((g) => g.chats.length || (g.own && g.id !== "pin" && (!g.source || g.source === s.source)));
}
const keepAll = (o: any) => {
  const ids = new Set(o.groups.map((g: any) => g.id));
  return [
    ...o.groups,
    ...groupsOf(o)
      .filter((g: any) => !ids.has(g.id))
      .map((g: any) => ({ id: g.id })),
  ];
};
/* Drop a chat into a group, before or after another chat. A project folder also becomes the folder the chat works in. */
export const moveChat = (id: string, to: string, near?: string, after?: boolean) => (o: any) => {
  const c = o.chats.find((x: any) => x.id === id),
    rest = o.chats.filter((x: any) => x.id !== id),
    project = to.startsWith("f:"),
    next = { ...c, group: project ? undefined : to, ...(project && { folder: to.slice(2) || null }) };
  const i = near ? rest.findIndex((x: any) => x.id === near) + (after ? 1 : 0) : 0;
  return { groups: keepAll(o), chats: [...rest.slice(0, i), next, ...rest.slice(i)] };
};
const moveGroup = (id: string, near: string, after: boolean) => (o: any) => {
  const g = keepAll(o),
    a = g.find((x: any) => x.id === id),
    b = g.find((x: any) => x.id === near),
    rest = g.filter((x: any) => x.id !== id),
    i = rest.indexOf(b) + (after ? 1 : 0);
  return { groups: [...rest.slice(0, i), { ...a, top: b.top }, ...rest.slice(i)] };
};

/* ---------- The logo tells you how each chat is doing ---------- */
export const SAYS: any = {
  running: ["Working", "text-sky"],
  ask: ["Approve", "text-ochre"],
  vote: ["Vote", "text-ochre"],
  unread: ["Done", "text-laurel"],
  error: ["Failed", "text-ember"],
  limited: ["Paused", "text-ochre"],
};
export function StateDot({ c, size = 16 }: any) {
  const st = ({ running: "thinking", ask: "ask", vote: "ask", unread: "done", error: "error" } as any)[c.state];
  if (st) return <Mark size={size} state={st} className={st === "ask" ? "text-ochre" : st === "done" ? "text-laurel" : ""} />;
  if (c.state === "limited") return <Icon name="clock" size={size - 2} className="text-ochre" />;
  if (c.pr)
    return <Icon name={c.pr === "merged" ? "merge" : "pr"} size={size - 2} className={c.pr === "merged" ? "text-sky" : "text-laurel"} />;
  return <ModeGlyph mode={c.mode} size={size - 2} className="text-mute" />;
}

function ChatMenu({ c, close, rename }: any) {
  const { s, set, go, toast, chat, E } = useApp(),
    [move, setMove] = useState(false),
    pinned = c.group === "pin",
    to = (id: string) => {
      set(moveChat(c.id, id));
      close();
    };
  if (move)
    return (
      <>
        <Item icon="back" title="Move to" onClick={() => setMove(false)} />
        <Rule />
        {groupsOf(s)
          .filter((g: any) => g.id !== "pin")
          .map((g: any) => (
            <Item key={g.id} icon={g.own ? "layers" : "folder"} title={g.label} checked={homeOf(c) === g.id} onClick={() => to(g.id)} />
          ))}
        <Item
          icon="folder-plus"
          title="New folder"
          onClick={() => {
            const id = "g" + Date.now();
            set((o: any) => ({ groups: [...o.groups, { id, name: "New folder" }], naming: id }));
            to(id);
          }}
        />
      </>
    );
  return (
    <>
      <Item
        icon="pin"
        title={pinned ? "Unpin" : "Pin to the top"}
        onClick={() => {
          set(
            pinned
              ? (o: any) => ({ chats: o.chats.map((x: any) => (x.id === c.id ? { ...x, group: undefined } : x)) })
              : moveChat(c.id, "pin"),
          );
          close();
        }}
      />
      <Item
        icon="folder"
        title="Move to a folder"
        right={<Icon name="chevron-right" size={13} className="text-mute" />}
        onClick={() => setMove(true)}
      />
      <Item
        icon="pencil"
        title="Rename"
        onClick={() => {
          close();
          rename();
        }}
      />
      <Rule />
      <Item
        icon="trash"
        danger
        title="Delete"
        onClick={() => {
          close();
          const i = s.chats.findIndex((x: any) => x.id === c.id);
          set((o: any) => ({ chats: o.chats.filter((x: any) => x.id !== c.id) }));
          if (chat?.id === c.id) go({ name: "home" });
          E?.remove(c.id);
          toast(
            "Chat deleted.",
            "Undo",
            () => (E?.keep(c.id), set((o: any) => ({ chats: [...o.chats.slice(0, i), c, ...o.chats.slice(i)] }))),
          );
        }}
      />
    </>
  );
}
const Rename = ({ value, onDone }: any) => {
  const [v, setV] = useState(value);
  return (
    <input
      autoFocus
      aria-label="Name"
      value={v}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => onDone(v.trim() || value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onDone(v.trim() || value);
        if (e.key === "Escape") {
          e.stopPropagation();
          onDone(value);
        }
      }}
      className="h-6 min-w-0 flex-1 rounded-[4px] border border-line-strong bg-s1 px-1.5 outline-none"
    />
  );
};
const Line = ({ at }: any) => (
  <span
    className={cn(
      "pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-full bg-[var(--accent)]",
      at === "before" ? "-top-px" : "-bottom-px",
    )}
  />
);

function ChatRow({ c, dnd }: any) {
  const { chat, go, set } = useApp(),
    on = chat?.id === c.id,
    [edit, setEdit] = useState(false),
    says = SAYS[c.state],
    over = dnd.over?.id === c.id && dnd.over.pos;
  return (
    <Menu
      label={`${c.title}, actions`}
      width={210}
      align="end"
      trigger={({ open, props }: any) => (
        <div
          {...(!edit && dnd.source("chat", c.id))}
          {...dnd.target("chat", c.id)}
          onContextMenu={(e) => {
            e.preventDefault();
            props.onClick();
          }}
          className={cn(
            "group relative flex h-8 items-center rounded-md transition-colors duration-[120ms]",
            on ? "bg-s4 text-ink" : "text-soft hover:bg-s3 hover:text-ink",
            open && !on && "bg-s3",
            dnd.drag?.id === c.id && "opacity-40",
          )}
        >
          {over && <Line at={over} />}
          {edit ? (
            <span className="flex min-w-0 flex-1 items-center gap-2 px-2">
              <StateDot c={c} />
              <Rename
                value={c.title}
                onDone={(title: string) => {
                  setEdit(false);
                  set((o: any) => ({
                    names: { ...o.names, [c.id]: title },
                    chats: o.chats.map((x: any) => (x.id === c.id ? { ...x, title } : x)),
                  }));
                }}
              />
            </span>
          ) : (
            <button
              type="button"
              onClick={() => go({ name: "chat", id: c.id })}
              onDoubleClick={() => setEdit(true)}
              aria-current={on ? "page" : undefined}
              title={c.title}
              className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md pl-2.5 pr-2 text-left"
            >
              <span className="grid w-4 shrink-0 place-items-center">
                <StateDot c={c} />
              </span>
              <span className={cn("fade-end min-w-0 flex-1", c.state === "unread" && "font-semibold text-ink")}>{c.title}</span>
              {says ? (
                <span className={cn("shrink-0 text-[11px] font-medium group-hover:hidden", says[1])}>{says[0]}</span>
              ) : (
                <span className="hidden shrink-0 text-[11px] tabular-nums text-mute group-hover:block">{c.when}</span>
              )}
            </button>
          )}
          {!edit && (
            <button
              type="button"
              {...props}
              aria-label={`Actions for ${c.title}`}
              className={cn(
                "mr-1 size-6 shrink-0 cursor-pointer place-items-center rounded-[4px] text-mute hover:bg-s4 hover:text-ink focus-visible:grid group-hover:grid",
                open ? "grid" : "hidden",
              )}
            >
              <Icon name="more" size={14} />
            </button>
          )}
        </div>
      )}
    >
      {(close: any) => <ChatMenu c={c} close={close} rename={() => setEdit(true)} />}
    </Menu>
  );
}
function Group({ g, dnd }: any) {
  const { s, set, toast } = useApp(),
    edit = s.naming === g.id,
    over = dnd.over?.id === g.id && dnd.over.pos,
    put = (p: any) => set((o: any) => ({ groups: keepAll(o).map((x: any) => (x.id === g.id ? { ...x, ...p } : x)) }));
  const waits = g.shut ? g.chats.filter((c: any) => c.state === "ask" || c.state === "vote").length : 0;
  return (
    <section
      className={cn(
        "relative mb-2.5 rounded-md",
        over === "in" && "bg-s3 ring-1 ring-inset ring-[var(--accent)]",
        dnd.drag?.id === g.id && "opacity-40",
      )}
    >
      <Menu
        label={`${g.label}, actions`}
        width={200}
        align="end"
        trigger={({ open, props }: any) => (
          <div
            {...(!edit && dnd.source("group", g.id))}
            {...dnd.target("group", g.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              props.onClick();
            }}
            className="group relative flex h-7 items-center text-mute"
          >
            {over && over !== "in" && <Line at={over} />}
            {edit ? (
              <span className="flex min-w-0 flex-1 px-1.5">
                <Rename
                  value={g.label}
                  onDone={(name: string) => {
                    put({ name });
                    set({ naming: null });
                  }}
                />
              </span>
            ) : (
              <button
                type="button"
                aria-expanded={!g.shut}
                onClick={() => put({ shut: !g.shut })}
                title={g.own ? "Drag to reorder" : "A project folder on this PC. Drag to reorder"}
                className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-left text-[11px] font-medium hover:text-ink"
              >
                <Icon name={g.id === "pin" || g.top ? "pin" : g.own ? "layers" : g.id === "f:" ? "message" : "folder"} size={12} />
                <span className="truncate">{g.label}</span>
                <Icon
                  name="chevron-right"
                  size={11}
                  className={cn("transition-[transform,opacity]", !g.shut && "rotate-90 opacity-0 group-hover:opacity-100")}
                />
                {waits > 0 && <span className="ml-auto text-ochre">{waits} waiting</span>}
              </button>
            )}
            {!edit && g.id !== "pin" && (
              <button
                type="button"
                {...props}
                aria-label={`Actions for ${g.label}`}
                className={cn(
                  "mr-1 size-6 shrink-0 cursor-pointer place-items-center rounded-[4px] hover:bg-s3 hover:text-ink focus-visible:grid group-hover:grid",
                  open ? "grid" : "hidden",
                )}
              >
                <Icon name="more" size={14} />
              </button>
            )}
          </div>
        )}
      >
        {(close: any) => (
          <>
            <Item
              icon="pin"
              title={g.top ? "Unpin folder" : "Pin folder to the top"}
              onClick={() => {
                put({ top: !g.top });
                close();
              }}
            />
            {g.own && (
              <Item
                icon="pencil"
                title="Rename"
                onClick={() => {
                  set({ naming: g.id });
                  close();
                }}
              />
            )}
            {g.own && (
              <>
                <Rule />
                <Item
                  icon="trash"
                  danger
                  title="Remove folder"
                  onClick={() => {
                    close();
                    const gs = s.groups,
                      ids = g.chats.map((c: any) => c.id);
                    set((o: any) => ({
                      groups: o.groups.filter((x: any) => x.id !== g.id),
                      chats: o.chats.map((c: any) => (c.group === g.id ? { ...c, group: undefined } : c)),
                    }));
                    toast("Folder removed. Its chats are still here.", "Undo", () =>
                      set((o: any) => ({ groups: gs, chats: o.chats.map((c: any) => (ids.includes(c.id) ? { ...c, group: g.id } : c)) })),
                    );
                  }}
                />
              </>
            )}
          </>
        )}
      </Menu>
      <AnimatePresence initial={false}>
        {!g.shut && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="flex flex-col gap-px overflow-hidden"
          >
            {g.chats.map((c: any) => (
              <ChatRow key={c.id} c={c} dnd={dnd} />
            ))}
            {!g.chats.length && <p className="px-2.5 pb-1.5 text-[12px] text-mute">Drag chats in here</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
/* One small drag and drop for chats and folders. A chat goes before or after a chat, or into a folder. A folder goes before or after a folder. */
function useDnd() {
  const { set, toast } = useApp(),
    [drag, setDrag] = useState<any>(null),
    [over, setOver] = useState<any>(null);
  const source = (kind: string, id: string) => ({
    draggable: true,
    onDragStart: (e: any) => {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
      setTimeout(() => setDrag({ kind, id }));
    },
    onDragEnd: () => {
      setDrag(null);
      setOver(null);
    },
  });
  const target = (kind: string, id: string) => ({
    onDragOver: (e: any) => {
      if (!drag || drag.id === id || (drag.kind === "group" && kind === "chat")) return;
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect(),
        pos = drag.kind === "chat" && kind === "group" ? "in" : (e.clientY - r.top) / r.height < 0.5 ? "before" : "after";
      if (over?.id !== id || over.pos !== pos) setOver({ id, pos });
    },
    onDragLeave: (e: any) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOver(null);
    },
    onDrop: (e: any) => {
      if (!drag || !over) return;
      e.preventDefault();
      const { id: from, kind: k } = drag,
        { pos } = over;
      setDrag(null);
      setOver(null);
      if (k === "group") return set(moveGroup(from, id, pos === "after"));
      set((o: any) => {
        const to = kind === "group" ? id : homeOf(o.chats.find((c: any) => c.id === id)),
          c = o.chats.find((x: any) => x.id === from),
          project = to.startsWith("f:") && to.slice(2) !== (c.folder || "");
        if (project) setTimeout(() => toast(to === "f:" ? "This chat has no folder now." : `This chat works in ${to.slice(2)} now.`));
        return moveChat(from, to, kind === "chat" ? id : undefined, pos === "after")(o);
      });
    },
  });
  return { drag, over, source, target };
}

const NAV = [
  ["plus", "New chat", "home", "Ctrl N"],
  ["search", "Search", "search", "Ctrl K"],
  ["cpu", "Models", "models"],
  ["plug", "Plugins", "plugins"],
  ["clock", "Automations", "automations"],
];
/* Saved accounts you aren't using right now. */
export const others = (s: any) => (s.accounts || []).filter((a: any) => a.email !== s.me?.email);
function Account({ rail }: any) {
  const { s, set, go, E, toast } = useApp(),
    who = E ? s.me?.email || "arena.ai" : "Signed in",
    used = E ? (s.credits ? `${s.credits.used}% of today's credits` : "Signed in") : "19% of today's credits";
  return (
    <Menu
      side="top"
      width={248}
      label="Account"
      className={rail ? "" : "min-w-0 flex-1"}
      trigger={({ props }: any) => (
        <button
          type="button"
          {...props}
          aria-label="Account"
          className={cn(
            "flex cursor-pointer items-center gap-2.5 rounded-md text-left hover:bg-s3",
            rail ? "size-9 justify-center" : "h-10 w-full px-2",
          )}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-inverse text-[12px] font-semibold text-on-inverse">
            {s.signedIn ? who[0].toUpperCase() : "?"}
          </span>
          {!rail && (
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold leading-4">
                {s.signedIn ? who : E && s.net.loading ? "Checking" : "Not signed in"}
              </span>
              <span className="block truncate text-[11px] leading-4 text-mute">{s.signedIn ? used : "Sign in to use arena.ai"}</span>
            </span>
          )}
        </button>
      )}
    >
      {(close: any) => {
        const to = (page: string) => () => {
          close();
          go({ name: "settings", page });
        };
        return (
          <>
            {s.signedIn && <Item icon="user" title={who} checked />}
            {E &&
              others(s).map((a: any) => (
                <Item
                  key={a.id}
                  icon="user"
                  title={a.email || a.name}
                  desc={a.expired ? "Sign in again" : "Switch to this account"}
                  onClick={() => {
                    close();
                    a.expired ? set({ dialog: "signin" }) : E.switchTo(a.id).catch((x: any) => toast(x.message));
                  }}
                />
              ))}
            <Item
              icon="login"
              title={s.signedIn ? "Add another account" : "Sign in"}
              onClick={() => {
                close();
                set({ dialog: "signin" });
              }}
            />
            <Rule />
            <Item icon="mask" title="Persona" onClick={to("persona")} />
            <Item icon="chart" title="Usage" onClick={to("usage")} />
            <Item icon="clock" title="Versions and updates" onClick={to("updates")} />
            <Item icon="keyboard" title="Shortcuts" onClick={to("shortcuts")} />
            {s.signedIn && (
              <>
                <Rule />
                <Item
                  icon="logout"
                  title="Sign out"
                  onClick={() => {
                    close();
                    if (E) E.logout();
                    else set({ signedIn: false });
                  }}
                />
              </>
            )}
          </>
        );
      }}
    </Menu>
  );
}
/* The same list as icons, for a small window or a narrow column. */
function Rail() {
  const { s, set, go, chat } = useApp(),
    list = groupsOf(s).flatMap((g: any) => g.chats),
    src = SOURCES[s.source];
  const B = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-md transition-colors";
  return (
    <div className="flex h-full flex-col items-center gap-0.5 pb-1">
      <Menu
        label="Where answers come from"
        width={270}
        trigger={({ props }: any) => (
          <button
            type="button"
            {...props}
            title={src.name}
            aria-label={`Answers come from ${src.name}`}
            className={cn(B, "mb-1 border border-line-subtle bg-s1 text-ink")}
          >
            <Icon name={src.icon} />
          </button>
        )}
      >
        {(close: any) =>
          Object.entries(SOURCES).map(([id, x]: any) => (
            <Item
              key={id}
              icon={x.icon}
              title={x.name}
              desc={x.line}
              checked={s.source === id}
              onClick={() => {
                set({ source: id, mode: id === "arena" ? s.mode : "direct" });
                go({ name: "home" });
                close();
              }}
            />
          ))
        }
      </Menu>
      {NAV.map(([icon, name, to]) => (
        <button
          key={to}
          type="button"
          title={name}
          aria-label={name}
          aria-current={s.route.name === to ? "page" : undefined}
          onClick={() => (to === "search" ? set({ palette: true }) : go({ name: to }))}
          className={cn(B, s.route.name === to ? "bg-s4 text-ink" : "text-soft hover:bg-s3 hover:text-ink")}
        >
          <Icon name={icon} />
        </button>
      ))}
      <span className="my-1.5 h-px w-6 shrink-0 bg-line" />
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-0.5 overflow-y-auto [scrollbar-width:none]">
        {list.map((c: any) => (
          <button
            key={c.id}
            type="button"
            title={SAYS[c.state] ? `${c.title} (${SAYS[c.state][0].toLowerCase()})` : c.title}
            aria-label={c.title}
            aria-current={chat?.id === c.id ? "page" : undefined}
            onClick={() => go({ name: "chat", id: c.id })}
            className={cn(B, chat?.id === c.id ? "bg-s4" : "hover:bg-s3")}
          >
            <StateDot c={c} size={18} />
          </button>
        ))}
      </div>
      <IconButton
        icon="settings"
        label="Settings (Ctrl+,)"
        className="size-9"
        onClick={() => go({ name: "settings", page: "appearance" })}
      />
      <Account rail />
    </div>
  );
}
export function Sidebar() {
  const { s, set, go, fit, E } = useApp(),
    dnd = useDnd(),
    inbox = s.prefs.layout === "inbox";
  if (fit.rail) return <Rail />;
  const list = s.chats.filter((c: any) => c.source === s.source),
    groups = groupsOf(s),
    pick = (f: any) => list.filter(f);
  const Q: [string, any[]][] = [
    ["Waiting for you", pick((c: any) => c.state === "ask" || c.state === "vote")],
    ["Working", pick((c: any) => c.state === "running")],
    ["New answers", pick((c: any) => c.state === "unread" || c.state === "error")],
    ["Everything else", pick((c: any) => !c.state)],
  ];
  return (
    <div className="flex h-full min-w-0 flex-col px-1.5 pb-1">
      <div className="mb-2 flex items-center gap-0.5">
        <Segmented
          label="Where answers come from"
          value={s.source}
          onChange={(v: string) => {
            set({ source: v, mode: v === "arena" ? s.mode : "direct" });
            go({ name: "home" });
          }}
          options={[
            ["arena", "Arena"],
            ["keys", "Keys"],
            ["local", "This PC"],
          ]}
          className="min-w-0 flex-1 border border-line-subtle bg-s1"
        />
        {!fit.small && <Grip id="side" />}
      </div>
      <nav aria-label="Main" className="flex flex-col gap-px">
        {NAV.map(([icon, name, to, k]) => {
          const on = s.route.name === to;
          return (
            <button
              key={to}
              type="button"
              aria-current={on ? "page" : undefined}
              onClick={() => (to === "search" ? set({ palette: true }) : go({ name: to }))}
              className={cn(
                "flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left font-medium transition-colors duration-[120ms]",
                on ? "bg-s4 text-ink" : "text-soft hover:bg-s3 hover:text-ink",
              )}
            >
              <Icon name={icon} />
              <span className="flex-1">{name}</span>
              {k && <Kbd className="@max-[230px]:hidden">{k}</Kbd>}
            </button>
          );
        })}
      </nav>
      <div className="mt-3 flex h-7 items-center pl-2.5 pr-1">
        <h2 className="flex-1 text-[11px] font-medium text-mute">Chats</h2>
        {!inbox && (
          <IconButton
            icon="folder-plus"
            size={14}
            label="New folder"
            className="size-6 rounded-[4px]"
            onClick={() => {
              const id = "g" + Date.now();
              set((o: any) => ({ groups: [{ id, name: "New folder", source: o.source }, ...o.groups], naming: id }));
            }}
          />
        )}
      </div>
      <div className="-mr-1.5 min-h-0 flex-1 overflow-y-auto pr-1.5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={s.source + s.prefs.layout}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            {inbox
              ? Q.filter(([, l]) => l.length).map(([g, l]) => (
                  <section key={g} className="mb-3">
                    <h3 className="truncate px-2.5 pb-1 text-[11px] font-medium leading-5 text-mute">{g}</h3>
                    {l.map((c) => (
                      <ChatRow key={c.id} c={c} dnd={{ source: () => ({}), target: () => ({}) }} />
                    ))}
                  </section>
                ))
              : groups.map((g: any) => <Group key={g.id} g={g} dnd={dnd} />)}
            {!list.length && <p className="px-2.5 text-mute">No chats yet. Ask something to start one.</p>}
            {E && s.source === "arena" && (
              <button
                type="button"
                onClick={() => go({ name: "history" })}
                aria-current={s.route.name === "history" || undefined}
                className={cn(
                  "mt-1 flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-soft hover:bg-s3 hover:text-ink",
                  s.route.name === "history" && "bg-s3 text-ink",
                )}
              >
                <Icon name="cloud" size={15} className="text-mute" />
                All your arena.ai chats
              </button>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="flex items-center gap-2 px-2.5 py-2 text-[11px] text-mute">
        <Icon name="lock" size={12} />
        <span className="truncate">{SOURCES[s.source].privacy}</span>
      </p>
      <div className="flex items-center gap-1 border-t border-line-subtle pt-1.5">
        <Account />
        <IconButton icon="settings" label="Settings (Ctrl+,)" onClick={() => go({ name: "settings", page: "appearance" })} />
      </div>
    </div>
  );
}
