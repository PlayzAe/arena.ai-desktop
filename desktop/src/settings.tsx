import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bar,
  Button,
  cn,
  EASE,
  Icon,
  IconButton,
  inputCls,
  Kbd,
  Mark,
  Segmented,
  Select,
  Switch,
  useApp,
  Wordmark,
  ping,
  shortPath,
} from "./ui";
import { others } from "./sidebar";
import { RealComponents, RealGateway, RealMemory, RealUpdates, RealUsage } from "./live-pages";
import { get, LIVE, post } from "./api";
import { MARKS, markOf } from "./marks";
import { PERMS, REPOS } from "./data";
import { DOCK0, PARTS } from "./dock";
import { Search } from "./pages";
import { ContextBlock } from "./shell";
import { ThemeThumb } from "./setup";
import { accentOf, iconURL, SWATCHES, THEMES } from "./themes";

const PAGES = [
  ["account", "Account", "user", "You", "sign in out switch"],
  ["appearance", "Appearance", "layers", "You", "theme dark light colour logo icon font size zoom motion"],
  ["layout", "Layout", "layout", "You", "panels resize move snap tabs inbox sidebar meter"],
  ["preferences", "Preferences", "sliders", "You", "startup tray background language spellcheck starters follow-up"],
  ["notifications", "Notifications", "bell", "You", "sound volume taskbar alerts"],
  ["shortcuts", "Shortcuts", "keyboard", "You", "keys"],
  ["persona", "Persona", "mask", "Models", "personality tone style instructions"],
  ["memory", "Memory", "archive", "Models", "remember facts project"],
  ["permissions", "Permissions", "shield", "Models", "ask edits plan bypass commands"],
  ["folder", "Folders and GitHub", "folder", "Models", "workspace sync repository"],
  ["usage", "Usage", "chart", "This computer", "credits limits tokens cost"],
  ["gateway", "Gateway", "globe", "This computer", "tunnel arena agent"],
  ["components", "Components", "package", "This computer", "node python git install"],
  ["updates", "Versions", "clock", "This computer", "update repair roll back portable uninstall release"],
  ["about", "About", "info", "This computer", "licence"],
];
export function SettingsNav() {
  const { s, go, fit } = useApp(),
    [q, setQ] = useState(""),
    list = PAGES.filter((p) => (p[1] + " " + p[4]).toLowerCase().includes(q.trim().toLowerCase())),
    at = (id: string) => ({
      type: "button" as const,
      "aria-current": s.route.page === id ? ("page" as const) : undefined,
      onClick: () => go({ name: "settings", page: id }),
    }),
    tone = (id: string) => (s.route.page === id ? "bg-s4 text-ink" : "text-soft hover:bg-s3 hover:text-ink");
  if (fit.rail)
    return (
      <nav aria-label="Settings" className="flex h-full flex-col items-center gap-0.5 overflow-y-auto pb-2 [scrollbar-width:none]">
        <IconButton icon="back" label="Back to the app" className="size-9" onClick={() => go({ name: "home" })} />
        <span className="my-1.5 h-px w-6 shrink-0 bg-line" />
        {PAGES.map(([id, n, i]) => (
          <button
            key={id}
            {...at(id)}
            title={n}
            aria-label={n}
            className={cn("grid size-9 shrink-0 cursor-pointer place-items-center rounded-md transition-colors", tone(id))}
          >
            <Icon name={i} />
          </button>
        ))}
      </nav>
    );
  return (
    <div className="flex h-full min-w-0 flex-col gap-3 px-1.5 pb-2">
      <button
        type="button"
        onClick={() => go({ name: "home" })}
        className="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left font-medium text-soft hover:bg-s3 hover:text-ink"
      >
        <Icon name="back" />
        Back to the app
      </button>
      <div className="flex shrink-0">
        <Search value={q} onChange={setQ} placeholder="Search settings" />
      </div>
      <nav aria-label="Settings" className="-mr-1.5 min-h-0 flex-1 overflow-y-auto pr-1.5">
        {["You", "Models", "This computer"].map((g) => {
          const l = list.filter((p) => p[3] === g);
          return (
            l.length > 0 && (
              <div key={g} className="mb-3">
                <div className="px-2.5 pb-1 text-[11px] font-medium leading-5 text-mute">{g}</div>
                {l.map(([id, n, i]) => (
                  <button
                    key={id}
                    {...at(id)}
                    className={cn(
                      "flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left font-medium transition-colors duration-[120ms]",
                      tone(id),
                    )}
                  >
                    <Icon name={i} />
                    {n}
                  </button>
                ))}
              </div>
            )
          );
        })}
        {!list.length && <p className="px-2.5 text-mute">No setting matches "{q}".</p>}
      </nav>
    </div>
  );
}
const Group = ({ title, children, note }: any) => (
  <section>
    {title && <h2 className="pb-1 text-[15px] font-semibold leading-[22px]">{title}</h2>}
    {note && <p className="pb-2 text-pretty text-soft">{note}</p>}
    <div className="divide-y divide-line-subtle">{children}</div>
  </section>
);
const Row = ({ title, desc, children }: any) => (
  <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-3.5">
    <div className="min-w-0 flex-1 basis-56">
      <div className="font-medium">{title}</div>
      {desc && <p className="max-w-[54ch] text-pretty text-[12px] leading-[18px] text-mute">{desc}</p>}
    </div>
    {children}
  </div>
);
function Pref({ k, title, desc, options, init }: any) {
  const { s, setPref } = useApp(),
    v = s.prefs[k] ?? init ?? false;
  return (
    <Row title={title} desc={desc}>
      {options ? (
        <Segmented label={title} value={v} onChange={(x: any) => setPref(k, x)} options={options} className="shrink-0 border border-line" />
      ) : (
        <Switch on={v} label={title} onChange={(x: any) => setPref(k, x)} />
      )}
    </Row>
  );
}

const UI_FONTS = [
    "Segoe UI",
    "Aptos",
    "Bahnschrift",
    "Calibri",
    "Trebuchet MS",
    "Verdana",
    "Georgia",
    "Helvetica Neue",
    "Avenir Next",
    "Ubuntu",
    "Cantarell",
    "Noto Sans",
  ],
  CODE_FONTS = [
    "Cascadia Code",
    "Consolas",
    "JetBrains Mono",
    "Fira Code",
    "Lucida Console",
    "Courier New",
    "SF Mono",
    "Menlo",
    "Ubuntu Mono",
    "DejaVu Sans Mono",
  ];
/* Lists only fonts this computer really has, by comparing text widths against two fallbacks. */
const installed = (list: string[]) => {
  const c = document.createElement("canvas").getContext("2d")!,
    w = (f: string) => {
      c.font = `40px ${f}`;
      return c.measureText("mmMWwli10O@&").width;
    },
    a = w("monospace"),
    b = w("serif");
  return list.filter((f) => w(`"${f}",monospace`) !== a || w(`"${f}",serif`) !== b);
};
function Appearance() {
  const { s, set, setPref } = useApp(),
    p = s.prefs,
    ui = useMemo(() => installed(UI_FONTS), []),
    code = useMemo(() => installed(CODE_FONTS), []),
    acc = accentOf(p.theme, p.accent),
    M = MARKS[markOf(s.logo)],
    [show, setShow] = useState("all");
  const Font = ({ k, list, title, desc, def }: any) => (
    <Row title={title} desc={desc}>
      <Select
        aria-label={title}
        value={p[k]}
        onChange={(e: any) => setPref(k, e.target.value)}
        className="w-52 shrink-0"
        style={{ fontFamily: p[k] || undefined }}
      >
        <option value="">{def}</option>
        {list.map((f: string) => (
          <option key={f} value={f} style={{ fontFamily: f }}>
            {f}
          </option>
        ))}
      </Select>
    </Row>
  );
  const Step = ({ k, min, max, by, unit, title, desc }: any) => (
    <Row title={title} desc={desc}>
      <div className="flex items-center gap-1">
        <IconButton
          icon="minus"
          label={`Smaller ${title.toLowerCase()}`}
          disabled={p[k] <= min}
          className="border border-line disabled:opacity-40"
          onClick={() => setPref(k, p[k] - by)}
        />
        <span aria-live="polite" className="w-16 text-center font-display text-[16px] tabular-nums">
          {p[k]}
          {unit}
        </span>
        <IconButton
          icon="plus"
          label={`Larger ${title.toLowerCase()}`}
          disabled={p[k] >= max}
          className="border border-line disabled:opacity-40"
          onClick={() => setPref(k, p[k] + by)}
        />
      </div>
    </Row>
  );
  const list = THEMES.filter((t) => show === "all" || t.mode === show);
  return (
    <>
      <section>
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-[15px] font-semibold">Theme</h2>
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-mute">
              Match my system
              <Switch on={!!p.system} label="Match my system" onChange={(v: any) => setPref("system", v)} />
            </label>
            <Segmented
              small
              label="Show themes"
              value={show}
              onChange={setShow}
              options={[
                ["all", "All"],
                ["dark", "Dark"],
                ["light", "Light"],
              ]}
              className="border border-line"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 @min-[560px]:grid-cols-3 @min-[740px]:grid-cols-4">
          {list.map((t) => {
            const on = p.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => setPref("theme", t.id)}
                className={cn(
                  "cursor-pointer rounded-lg border p-1.5 text-left transition-colors",
                  on ? "border-ink" : "border-line hover:border-line-strong",
                )}
              >
                <ThemeThumb theme={t.id} />
                <span className="flex items-center justify-between gap-1 px-1 pb-0.5 pt-1.5 text-[12px] font-medium">
                  <span className="truncate">{t.name}</span>
                  {on && <Icon name="check" size={13} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="grid gap-8 @min-[560px]:grid-cols-[1fr_auto]">
        <div>
          <h2 className="text-[15px] font-semibold leading-[22px]">Accent and app icon</h2>
          <p className="text-pretty text-soft">Colours the logo, highlights, and the icon on your desktop and taskbar.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={!p.accent}
              onClick={() => setPref("accent", "")}
              className={cn("h-9 cursor-pointer rounded-md border px-3 text-[12px] font-medium", !p.accent ? "border-ink" : "border-line")}
            >
              From the theme
            </button>
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Accent ${c}`}
                aria-pressed={p.accent === c}
                onClick={() => setPref("accent", c)}
                className={cn(
                  "grid size-9 cursor-pointer place-items-center rounded-md border-2",
                  p.accent === c ? "border-ink" : "border-transparent",
                )}
              >
                <span className="size-6 rounded-[5px]" style={{ background: c }} />
              </button>
            ))}
            <label
              title="Pick any colour"
              className="grid size-9 cursor-pointer place-items-center rounded-md border border-line text-mute hover:text-ink"
            >
              <Icon name="plus" size={14} />
              <input
                type="color"
                aria-label="Pick any colour"
                value={acc}
                onChange={(e) => setPref("accent", e.target.value)}
                className="sr-only"
              />
            </label>
          </div>
          <h3 className="mb-2 mt-6 font-medium">Logo</h3>
          <div className="flex flex-wrap gap-2">
            {Object.entries(MARKS).map(([k, m]: any) => (
              <button
                key={k}
                type="button"
                aria-pressed={s.logo === k}
                onClick={() => set({ logo: k })}
                title={m.why}
                className={cn(
                  "flex w-[84px] cursor-pointer flex-col items-center gap-2 rounded-lg border py-3 text-[12px] font-medium",
                  s.logo === k ? "border-ink" : "border-line hover:border-line-strong",
                )}
              >
                <Mark kind={k} size={30} />
                {m.name}
              </button>
            ))}
          </div>
        </div>
        <figure className="flex flex-col items-center gap-3">
          <div className="relative flex h-44 w-64 flex-col justify-between overflow-hidden rounded-lg bg-gradient-to-br from-[#31415a] to-[#1a2233]">
            <div className="flex w-20 flex-col items-center gap-1 p-3">
              <img alt="Desktop icon in the chosen colour" src={iconURL(M, acc, "#1a1a18", "#f4f1ea")} className="size-11" />
              <span className="text-center text-[10px] leading-3 text-white">Arena Desktop</span>
            </div>
            <div className="flex h-10 items-center justify-center gap-2 bg-black/45">
              <span className="size-6 rounded-[5px] bg-white/20" />
              <span className="relative grid place-items-center">
                <img alt="Taskbar icon in the chosen colour" src={iconURL(M, acc, "#1a1a18", "#f4f1ea")} className="size-7" />
                <span className="absolute -bottom-1 h-0.5 w-3 rounded-full" style={{ background: acc }} />
              </span>
              <span className="size-6 rounded-[5px] bg-white/20" />
            </div>
          </div>
          <figcaption className="text-[12px] text-mute">Your desktop and taskbar</figcaption>
        </figure>
      </section>
      <section aria-label="Logo states">
        <h2 className="mb-3 text-[15px] font-semibold">What the logo tells you</h2>
        <div className="grid grid-cols-2 gap-2 @min-[560px]:grid-cols-5">
          {[
            ["idle", "Resting"],
            ["thinking", "Working"],
            ["ask", "Needs you"],
            ["done", "Finished"],
            ["error", "Went wrong"],
          ].map(([st, n]) => (
            <State key={st} st={st} n={n} />
          ))}
        </div>
      </section>
      <Group title="Fonts" note="Only fonts installed on this computer are listed.">
        <div className="grid gap-3 pb-4 pt-2">
          <div className="ml-auto max-w-[80%] rounded-[10px] bg-s3 px-4 py-2.5">
            <p className="msg">Can you read this comfortably?</p>
          </div>
          <p className="msg">Your changes show up here first, and across the whole app.</p>
          <div className="grid gap-2 text-[12px] @min-[560px]:grid-cols-2">
            <code className="rounded-md bg-s0 px-3 py-2 font-mono">const winner = vote("A");</code>
            <code className="rounded-md bg-s0 px-3 py-2 font-term">
              <span className="text-mute">&gt; </span>git status
            </code>
          </div>
        </div>
        {Font({ k: "uiFont", list: ui, title: "Interface font", desc: "Messages, menus and settings.", def: "Default" })}
        {Font({ k: "codeFont", list: code, title: "Code font", desc: "Code, tool steps and model names.", def: "Default" })}
        {Font({ k: "termFont", list: code, title: "Terminal font", def: "Same as code" })}
      </Group>
      <Group title="Size">
        {Step({ k: "textSize", min: 13, max: 19, by: 1, unit: " px", title: "Message text", desc: "Answers and the message box." })}
        {Step({ k: "zoom", min: 80, max: 140, by: 10, unit: "%", title: "Zoom", desc: "Scales the whole window." })}
      </Group>
      <Group title="Motion">
        <Pref k="reduceMotion" title="Reduce motion" desc="Follows your system unless you turn it on here." />
        <Pref k="intro" init title="Play the opening" desc="The logo animation when the app starts or reloads. Press Ctrl R to see it." />
        <Pref k="smooth" title="Smooth streaming" desc="Releases text at an even pace." />
        <Pref k="reasoning" title="Keep thinking open" desc="Leaves the model's thinking unfolded above each answer." />
      </Group>
    </>
  );
}
const State = ({ st, n }: any) => {
  const [k, setK] = useState(0);
  return (
    <button
      type="button"
      onClick={() => setK(k + 1)}
      className="flex cursor-pointer flex-col items-center gap-3 rounded-lg bg-s2 py-5 hover:bg-s3"
    >
      <Mark key={k} size={34} state={st} />
      <span className="text-[12px] text-soft">{n}</span>
    </button>
  );
};
function Layout() {
  const { s, set, setPref } = useApp(),
    d = s.dock;
  const Thumb = ({ id }: any) => (
    <span aria-hidden="true" className="flex h-[74px] overflow-hidden rounded-md bg-s0 p-1.5">
      {id === "tabs" ? (
        <span className="flex flex-1 flex-col">
          <span className="flex gap-1">
            {[1, 0, 0].map((a, i) => (
              <span key={i} className={cn("h-3 w-8 rounded-t-[3px]", a ? "bg-s2" : "bg-s3/50")} />
            ))}
          </span>
          <span className="flex-1 rounded-b-[4px] rounded-tr-[4px] bg-s2" />
        </span>
      ) : (
        <>
          <span className="flex w-2/5 flex-col gap-1.5 pr-1.5 pt-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="flex items-center gap-1">
                {id === "inbox" ? (
                  <span className={cn("size-1.5 rounded-full", i < 2 ? "bg-ochre" : "bg-s4")} />
                ) : i % 2 === 0 ? (
                  <span className="h-1 w-1/3 rounded-full bg-line-strong" />
                ) : null}
                {(id === "inbox" || i % 2 === 1) && <span className="h-1.5 flex-1 rounded-full bg-s4" />}
              </span>
            ))}
          </span>
          <span className="flex-1 rounded-[4px] bg-s2" />
        </>
      )}
    </span>
  );
  const put = (id: string, at: string) => set((o: any) => ({ dock: { ...o.dock, [id]: { ...o.dock[id], at } } })),
    N: any = { left: "Left", right: "Right", top: "Top", bottom: "Bottom" },
    box = (id: string, at: string) => d[id].at === at;
  const Cell = ({ id }: any) => (
      <span className="grid min-h-6 min-w-14 place-items-center rounded-[4px] bg-s4 px-1 text-[10px] font-medium">{PARTS[id].name}</span>
    ),
    at = (x: string) => ["side", "panel", "term"].filter((i) => box(i, x)).map((i) => <Cell key={i} id={i} />);
  return (
    <>
      <section className="grid gap-6 @min-[560px]:grid-cols-[1fr_300px]">
        <div>
          <h2 className="text-[15px] font-semibold leading-[22px]">Where things sit</h2>
          <p className="text-pretty text-soft">
            Drag the dots at the corner of any section to snap it to another side, or set it here. Drag an edge to resize, and double-click
            the edge to reset it.
          </p>
          <div className="mt-2 divide-y divide-line-subtle">
            {["side", "panel", "term"].map((id) => (
              <Row key={id} title={PARTS[id].name}>
                <Segmented
                  small
                  label={PARTS[id].name}
                  value={d[id].at}
                  onChange={(v: string) => put(id, v)}
                  options={PARTS[id].spots.map((x: string) => [x, N[x]])}
                  className="border border-line"
                />
              </Row>
            ))}
          </div>
          <Button size="sm" kind="quiet" icon="undo" className="-ml-2.5 mt-1" onClick={() => set({ dock: DOCK0 })}>
            Put everything back
          </Button>
        </div>
        <div aria-hidden="true" className="flex h-52 gap-1.5 self-start rounded-lg bg-s0 p-2">
          <motion.span layout className="flex gap-1.5">
            {at("left")}
          </motion.span>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            {at("top")}
            <motion.span layout className="grid flex-1 place-items-center rounded-[4px] bg-s2 text-[11px] text-mute">
              Chat
            </motion.span>
            {at("bottom")}
          </span>
          <motion.span layout className="flex gap-1.5">
            {at("right")}
          </motion.span>
        </div>
      </section>
      <Group title="How you switch between chats">
        <div className="grid gap-3 py-3 @min-[560px]:grid-cols-3">
          {[
            ["folders", "Folders", "Grouped by project"],
            ["inbox", "Inbox", "Whatever needs you comes first"],
            ["tabs", "Tabs", "Open chats along the top"],
          ].map(([id, n, t]) => (
            <button
              key={id}
              type="button"
              aria-pressed={s.prefs.layout === id}
              onClick={() => setPref("layout", id)}
              className={cn(
                "cursor-pointer rounded-lg border p-1.5 text-left transition-colors",
                s.prefs.layout === id ? "border-ink" : "border-line hover:border-line-strong",
              )}
            >
              <Thumb id={id} />
              <span className="block px-1.5 pt-2 font-medium">{n}</span>
              <span className="block px-1.5 pb-1 text-[12px] text-mute">{t}</span>
            </button>
          ))}
        </div>
      </Group>
      <Group title="Top bar">
        <Pref
          k="meter"
          title="Show what this PC is doing"
          desc="Processor, graphics and memory, updated live. Tokens stay separate, on their own button."
        />
      </Group>
      <Group title="Side panel">
        <Pref k="keepPanel" title="Keep it open between chats" desc="Off lets each chat decide for itself." />
      </Group>
    </>
  );
}
const Preferences = () => (
  <>
    <Group title="Startup">
      <Pref k="login" title="Open when I sign in to my computer" desc="Starts quietly in the tray." />
      <Pref
        k="background"
        title="Keep running when I close the window"
        desc="Chats, servers and automations carry on. Quit from the tray icon."
      />
      {!LIVE && <Pref k="ctx" init title="Show “Open in Arena Desktop” on folders" desc="When you right-click a folder." />}
    </Group>
    <Group
      title="Discord"
      note="Friends see it on your profile while the Discord app is open on this computer. What you write is never shown."
    >
      <Pref k="discord" title="Show what I'm doing on Discord" desc="Like “Building shop” or “Judging an AI battle”." />
      <Pref k="discordNames" title="Include project and file names" desc="Turn this off for work you want to keep private." />
    </Group>
    {!LIVE && (
      <Group title="While a model is answering">
        <Pref
          k="followUp"
          title="If you send another message"
          desc="Queue waits its turn. Steer changes the answer in progress."
          options={[
            ["queue", "Queue it"],
            ["steer", "Steer"],
          ]}
        />
      </Group>
    )}
    <Group title="Writing">
      <Pref k="spell" title="Spellcheck" desc="Underlines misspelled words as you type." />
      <Pref k="starters" title="Show starters on Home" desc="The row of ideas under the message box." />
      <Pref
        k="pack"
        init="global"
        title="Starter set"
        options={[
          ["global", "Global and academic"],
          ["ng", "Nigeria and small business"],
        ]}
      />
    </Group>
    <Group title="Language">
      <Row title="App language" desc="English only for now. Translations are welcome on GitHub.">
        <Select aria-label="Language" className="w-40">
          <option>English</option>
        </Select>
      </Row>
    </Group>
  </>
);

const PERSONAS: any = {
  Default: ["Clear and direct, no fuss.", ""],
  Teacher: [
    "Explains why, one step at a time.",
    "Explain the idea first in plain words, then show the code. Ask me one question at the end to check I followed.",
  ],
  Reviewer: [
    "Picks holes in your work.",
    "Look for mistakes, risks and missing cases before you praise anything. Rank them by how much they matter.",
  ],
  Brief: ["Short answers only.", "Answer in as few words as possible. No introductions and no summaries."],
};
function Persona() {
  const { s, set, toast, E } = useApp();
  const mine: any = s.personas || PERSONAS,
    setMine = (personas: any) => set({ personas }),
    cur = mine[s.persona] ? s.persona : "Default",
    [t, setT] = useState(mine[cur][1]);
  useEffect(() => setT(mine[cur][1]), [cur]);
  useEffect(() => {
    if (E) post("/api/settings", { persona_text: mine[cur][1] }).catch((e) => toast(e.message));
  }, [mine[cur][1]]);
  return (
    <>
      <p className="text-pretty text-soft">
        A persona is how a model talks to you. Memory is what it knows about you. You can switch persona in the middle of a chat.
      </p>
      <div className="grid gap-2.5 @min-[560px]:grid-cols-2">
        {Object.entries(mine).map(([n, [d]]: any) => (
          <button
            key={n}
            type="button"
            aria-pressed={cur === n}
            onClick={() => set({ persona: n })}
            className={cn(
              "cursor-pointer rounded-lg border p-4 text-left transition-colors",
              cur === n ? "border-ink bg-s2" : "border-line hover:border-line-strong",
            )}
          >
            <span className="flex items-center justify-between text-[15px] font-semibold">
              {n}
              {cur === n && <Icon name="check" />}
            </span>
            <span className="text-soft">{d}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            const n = "My persona";
            setMine({ ...mine, [n]: ["Written by you.", ""] });
            set({ persona: n });
          }}
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line-strong/60 p-4 text-left font-medium hover:bg-s2"
        >
          <Icon name="plus" />
          Write your own
        </button>
      </div>
      <section>
        <h2 className="mb-2 text-[15px] font-semibold">{cur}</h2>
        <textarea
          aria-label="Instructions"
          value={t}
          onChange={(e) => setT(e.target.value)}
          placeholder="Speak like a patient teammate. Use British spelling."
          className={cn(inputCls, "h-36 resize-y py-2.5 leading-5")}
        />
        <Button
          kind="primary"
          className="mt-3"
          disabled={t === mine[cur][1]}
          onClick={() => {
            setMine({ ...mine, [cur]: [mine[cur][0], t] });
            toast("Persona saved.");
          }}
        >
          Save
        </Button>
      </section>
    </>
  );
}
function Memory() {
  const { toast } = useApp();
  const [scope, setScope] = useState("me"),
    [v, setV] = useState(""),
    [rows, setRows] = useState<any[]>([
      { id: 1, s: "me", t: "Prefers short answers with one example.", w: "You said this" },
      { id: 2, s: "me", t: "Wants the plan before big changes.", w: "You said this" },
      { id: 3, s: "me", t: "Uses Windows, and Linux in a terminal.", w: "Learned from a chat" },
      { id: 4, s: "p", t: "Run the tests with pytest before finishing.", w: "From MEMORY.md" },
      { id: 5, s: "p", t: "Never commit API keys.", w: "From MEMORY.md" },
      { id: 6, s: "p", t: "The engine is Python, the screens are React.", w: "Learned from a chat" },
    ]),
    list = rows.filter((r) => r.s === scope);
  return (
    <>
      <p className="text-pretty text-soft">
        Short facts, sent at the start of every new chat. Say “remember this” in any chat to add one, and remove anything you don't want
        kept.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={scope}
          onChange={setScope}
          label="Memory"
          options={[
            ["me", "About you"],
            ["p", "This project"],
          ]}
          className="border border-line"
        />
        <span className="text-[12px] text-mute">
          {scope === "me" ? "Used in every project, stored on this PC" : "Stored as MEMORY.md in the project folder"}
        </span>
      </div>
      <ul>
        {list.map((r) => (
          <li key={r.id} className="group flex items-center gap-4 border-b border-line-subtle py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] leading-5">{r.t}</p>
              <p className="text-[12px] text-mute">{r.w}</p>
            </div>
            <IconButton
              icon="trash"
              danger
              size={15}
              label={`Forget: ${r.t}`}
              onClick={() => {
                const o = rows;
                setRows(rows.filter((x) => x.id !== r.id));
                toast("Forgotten.", "Undo", () => setRows(o));
              }}
            />
          </li>
        ))}
      </ul>
      {!list.length && <p className="text-mute">Nothing remembered here yet.</p>}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (v.trim()) setRows([...rows, { id: Date.now(), s: scope, t: v.trim(), w: "You added this" }]);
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
        <Button type="submit" size="md" className="h-9" disabled={!v.trim()}>
          Remember it
        </Button>
      </form>
      <Group title="Learning">
        <Pref k="learn" init title="Learn from my chats" desc="Suggests facts to remember. Nothing is saved until you agree." />
      </Group>
    </>
  );
}
const Radio = ({ on, onClick, title, desc, danger }: any) => (
  <button
    type="button"
    role="radio"
    aria-checked={on}
    onClick={onClick}
    className="flex w-full cursor-pointer items-center gap-3.5 py-3.5 text-left"
  >
    <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-full border", on ? "border-ink" : "border-line-strong")}>
      <span className={cn("size-2 rounded-full bg-ink transition-transform duration-200", on ? "scale-100" : "scale-0")} />
    </span>
    <span>
      <span className={cn("block font-medium", danger && "text-ember")}>{title}</span>
      <span className="block text-[12px] text-mute">{desc}</span>
    </span>
  </button>
);
function Permissions() {
  const { s, set, toast, E } = useApp();
  const [rules, put] = useState<string[]>(E ? [] : ["git status", "git diff", "pytest *", "npm run lint"]),
    [v, setV] = useState("");
  useEffect(() => {
    if (E)
      get("/api/settings").then(
        (c) => put(Array.isArray(c.allow_commands) ? c.allow_commands : []),
        () => {},
      );
  }, []);
  const setRules = (r: string[]) => {
    put(r);
    if (E) post("/api/settings", { allow_commands: r }).catch((e) => toast(e.message));
  };
  return (
    <>
      <p className="flex gap-3 rounded-lg bg-s2 p-4 text-soft">
        <Icon name="cloud" className="mt-0.5 text-mute" />
        These are for the agent on this PC. Arena Agent works on its own copy in the cloud, so it doesn't stop to ask. You check its work in
        the pull request.
      </p>
      <Group title="When the agent wants to do something">
        <div role="radiogroup" aria-label="Permission mode" className="divide-y divide-line-subtle">
          {PERMS.map((p) => (
            <Radio key={p.id} on={s.perm === p.id} onClick={() => set({ perm: p.id })} title={p.name} desc={p.desc} danger={p.danger} />
          ))}
        </div>
      </Group>
      {s.perm === "bypass" && (
        <p className="flex gap-3 rounded-lg bg-ember-subtle p-4 text-ember">
          <Icon name="alert" className="mt-0.5" />
          The agent can delete files and run any command without asking. Use this only in a folder you can afford to lose.
        </p>
      )}
      <Group
        title="Commands it can always run"
        note="End one with * to allow anything after it, like pytest *. Commands joined with &&, | or > still ask, and ones that could wreck your system are always refused."
      >
        <ul className="flex flex-wrap gap-1.5 py-3">
          {!rules.length && <li className="text-mute">None yet. Every command asks first.</li>}
          {rules.map((r) => (
            <li key={r} className="flex h-8 items-center gap-1 rounded-md bg-s2 pl-3 font-mono text-[12px]">
              {r}
              <IconButton
                icon="x"
                danger
                size={12}
                label={`Remove ${r}`}
                className="size-8"
                onClick={() => {
                  const o = rules;
                  setRules(rules.filter((x) => x !== r));
                  toast(`${r} removed.`, "Undo", () => setRules(o));
                }}
              />
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (v.trim() && !rules.includes(v.trim())) setRules([...rules, v.trim()]);
            setV("");
          }}
        >
          <input
            aria-label="Command to allow"
            value={v}
            onChange={(e) => setV(e.target.value)}
            className={cn(inputCls, "font-mono")}
            placeholder="npm test"
          />
          <Button type="submit">Allow</Button>
        </form>
      </Group>
    </>
  );
}
function Notifications() {
  const { s, setPref } = useApp();
  const [vol, setVol] = useState(60);
  const play = (k: string) => {
    setPref("sound", k);
    ping(k, vol);
  };
  return (
    <>
      <Group title="Sound">
        <Row title="When a chat finishes" desc="Click one to hear it.">
          <Segmented
            label="Sound"
            value={s.prefs.sound || "chime"}
            onChange={play}
            options={[
              ["off", "Off"],
              ["subtle", "Subtle"],
              ["chime", "Chime"],
              ["bell", "Bell"],
              ["pop", "Pop"],
            ]}
            className="border border-line"
          />
        </Row>
        <Row title="Volume">
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              value={vol}
              aria-label="Volume"
              onChange={(e) => setVol(+e.target.value)}
              className="h-1 w-40 cursor-pointer accent-[var(--ink)]"
            />
            <span className="w-9 text-right tabular-nums text-mute">{vol}%</span>
          </div>
        </Row>
      </Group>
      <Group title="Tell me about">
        <Pref k="n1" init title="Finished answers" desc="When you're in another window." />
        <Pref k="n2" init title="Permission requests" desc="The agent is stuck until you answer." />
        <Pref k="n3" init title="Usage limits" desc="At 90% of your daily credits, or 80% of your monthly spend." />
        <Pref k="n4" init title="Automations" desc="When one finishes or needs you." />
        <Pref k="n5" init title="Flash the taskbar button" />
      </Group>
    </>
  );
}
const KEYS = [
  [
    "Everywhere",
    [
      ["Search everything", "Ctrl K"],
      ["New chat", "Ctrl N"],
      ["Show or hide chats", "Ctrl B"],
      ["Terminal", "Ctrl `"],
      ["Settings", "Ctrl ,"],
      ["Reload the app", "Ctrl R"],
      ["Quick ask from any app", "Ctrl Alt A"],
    ],
  ],
  [
    "In a chat",
    [
      ["Send", "Enter"],
      ["New line", "Shift Enter"],
      ["Commands and skills", "/"],
      ["Add a file from your folder", "@"],
      ["Stop the answer", "Esc"],
    ],
  ],
  [
    "When voting",
    [
      ["A is better", "1"],
      ["B is better", "2"],
      ["Both good", "3"],
      ["Both bad", "4"],
    ],
  ],
] as any[];
const Shortcuts = () => (
  <>
    {KEYS.map(([g, l]) => (
      <Group key={g} title={g}>
        {l.map(([n, k]: any) => (
          <Row key={n} title={n}>
            <span className="flex gap-1">
              {k.split(" ").map((x: string) => (
                <Kbd key={x}>{x}</Kbd>
              ))}
            </span>
          </Row>
        ))}
      </Group>
    ))}
  </>
);
function Folder() {
  const { s, set, toast, E } = useApp(),
    drop = (f: any) => {
      const old = s.folders;
      set((o: any) => ({ folders: o.folders.filter((x: any) => x.name !== f.name), folder: o.folder === f.name ? null : o.folder }));
      toast(`${f.name} removed from the list. The folder itself wasn't touched.`, "Undo", () => set({ folders: old }));
    };
  return (
    <>
      <Group
        title="Folders on this PC"
        note="Add a folder from anywhere: Desktop, another drive, a USB stick. Chats that don't build files work without one, and nothing is saved anywhere until you choose a place."
      >
        {s.folders.map((f: any) => (
          <Row
            key={f.name}
            title={
              <span className="flex items-center gap-2.5">
                <Icon name="folder" size={15} className="text-mute" />
                {f.name}
              </span>
            }
            desc={shortPath(f.path || `${f.at}\\${f.name}`, 64)}
          >
            <div className="flex items-center gap-1.5">
              {s.folder === f.name ? (
                <span className="px-2.5 text-[12px] font-medium text-laurel">In use</span>
              ) : (
                <Button size="sm" onClick={() => set({ folder: f.name, useRepo: false })}>
                  Use
                </Button>
              )}
              <IconButton icon="trash" danger size={15} label={`Remove ${f.name} from the list`} onClick={() => drop(f)} />
            </div>
          </Row>
        ))}
        <div className="py-3.5">
          <Button icon="folder-plus" onClick={() => (E ? E.pick() : toast("Your system's folder picker opens in the built app."))}>
            Add a folder
          </Button>
        </div>
      </Group>
      <Group title="GitHub" note="Arena Agent works on these. You can also start any chat from one.">
        <Row
          title={s.github ? s.gh.user : "Not connected"}
          desc={s.github ? "It can read, push branches and open pull requests" : "Pick which repositories it may use."}
        >
          <Button size="sm" kind={s.github ? "outline" : "primary"} onClick={() => set({ dialog: "github" })}>
            {s.github ? "Change account or repositories" : "Connect"}
          </Button>
        </Row>
        {!E &&
          s.github &&
          s.gh.on.map((n: string) => {
            const lock = REPOS.find((r) => r.n === n)?.lock,
              here = s.pulled[n];
            return (
              <Row
                key={n}
                title={
                  <span className="flex items-center gap-2 font-mono text-[12px]">
                    {n}
                    {lock && <Icon name="lock" size={12} className="text-mute" />}
                  </span>
                }
                desc={here ? `Copied to ${here} on this PC, kept up to date` : "Only on GitHub"}
              >
                <Button size="sm" kind="quiet" icon="pull" onClick={() => set({ dialog: { kind: "pull", repo: n } })}>
                  {here ? "Update" : "Copy to this PC"}
                </Button>
              </Row>
            );
          })}
      </Group>
      <Group title="Workspace Sync">
        <Row
          title="Copy changes both ways"
          desc="Files a model writes on arena.ai land in your folder, and your edits go back with the next message."
        >
          <Switch on={s.sync} label="Workspace Sync" onChange={(v: any) => set({ sync: v })} />
        </Row>
        <Pref k="hide" init title="Never send private files" desc="Skips .env files, keys, certificates and anything in .ssh." />
      </Group>
    </>
  );
}
function Usage() {
  const { s, go } = useApp(),
    days = [12, 31, 18, 44, 27, 9, 22],
    names = ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Today"];
  return (
    <>
      <section className="grid gap-8 @min-[560px]:grid-cols-2">
        <div>
          <div className="flex justify-between">
            <span className="font-medium">Today's arena.ai credits</span>
            <span className="tabular-nums text-mute">19%</span>
          </div>
          <Bar value={0.19} tone="bg-ink" className="mt-2.5 h-2" />
          <p className="mt-2 text-[12px] text-mute">Refills 24 hours after your first message</p>
        </div>
        <div>
          <div className="flex justify-between">
            <span className="font-medium">Spent on your keys</span>
            <span className="tabular-nums text-mute">$4.12 of ${s.budget}</span>
          </div>
          <Bar value={4.12 / s.budget} tone="bg-ink" className="mt-2.5 h-2" />
          <button
            type="button"
            onClick={() => go({ name: "models" })}
            className="mt-2 cursor-pointer text-[12px] text-mute underline underline-offset-2 hover:text-ink"
          >
            Change the limit
          </button>
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-[15px] font-semibold">Messages sent in the last 7 days</h2>
        <div className="flex h-36 items-end gap-2" role="img" aria-label={names.map((n, i) => `${n} ${days[i]}`).join(", ")}>
          {days.map((d, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[12px] tabular-nums text-soft">{d}</span>
              <motion.span
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.45, delay: i * 0.03, ease: EASE }}
                className="w-full origin-bottom rounded-t-[4px]"
                style={{ height: `${(d / 44) * 74}%`, background: i === 6 ? "var(--accent)" : "var(--s4)" }}
              />
              <span className="text-[11px] text-mute">{names[i]}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-[15px] font-semibold">Tokens, all time</h2>
        <dl className="grid grid-cols-2 gap-y-5 @min-[560px]:grid-cols-4">
          {[
            ["Sent", "412k"],
            ["Received", "96k"],
            ["Thinking", "58k"],
            ["Reused from cache", "3.1M"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[12px] text-mute">{k}</dt>
              <dd className="font-display text-[26px] font-[350] leading-8">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h2 className="mb-3 text-[15px] font-semibold">The current chat</h2>
        <ContextBlock />
      </section>
      <p className="text-[12px] text-mute">Sample numbers in this preview.</p>
    </>
  );
}
function Gateway() {
  const [on, setOn] = useState(false),
    [st, setSt] = useState(0);
  useEffect(() => {
    if (st === 1) {
      const t = setTimeout(() => setSt(2), 1500);
      return () => clearTimeout(t);
    }
  }, [st]);
  return (
    <>
      <Group note="Lets arena.ai's own agent reach the connectors and folder on this PC through a temporary, private address. It's off until you turn it on.">
        <Row title="Allow the gateway">
          <Switch
            on={on}
            label="Allow the gateway"
            onChange={(v: any) => {
              setOn(v);
              if (!v) setSt(0);
            }}
          />
        </Row>
        <Row
          title={st === 2 ? "Connected" : st === 1 ? "Opening a private address" : "No session"}
          desc={
            st === 2 ? "Pairing code 4 7 2 9. Ends after 45 idle minutes, or 8 hours." : "Nothing on this PC can be reached from outside."
          }
        >
          <Button size="sm" kind={st === 2 ? "danger" : "outline"} disabled={!on || st === 1} onClick={() => setSt(st === 2 ? 0 : 1)}>
            {st === 2 ? "Stop and revoke" : st === 1 ? "Starting" : "Start a session"}
          </Button>
        </Row>
      </Group>
      <Group title="What it can reach">
        <Pref k="g1" init title="Filesystem connector" />
        <Pref k="g2" title="Git connector" />
        <Pref k="g3" title="Folder and terminal" desc="Lets it run commands in your working folder." />
      </Group>
    </>
  );
}
function Components() {
  const { toast } = useApp();
  const [st, setSt] = useState<any>({}),
    get = (n: string) => {
      setSt((o: any) => ({ ...o, [n]: 1 }));
      setTimeout(() => {
        setSt((o: any) => ({ ...o, [n]: 2 }));
        toast(`${n} installed.`);
      }, 1800);
    };
  return (
    <Group note="Extra programs some connectors and agent tasks use. Checking them never opens a command window.">
      {[
        ["Node.js", "v26.14.0", "Runs most connectors"],
        ["Python", "3.11.18", "Runs scripts and some connectors"],
        ["uv", "Installed", "Starts Python connectors quickly"],
        ["Docker", "Installed", "Runs connectors in a container"],
        ["Git", "2.52.0", "History, changes and rewind"],
        ["Cloudflared", "", "Needed only for the gateway"],
      ].map(([n, v, d]) => (
        <Row key={n} title={n} desc={d}>
          {v || st[n] === 2 ? (
            <span className="flex items-center gap-2 text-[12px] text-mute">
              <Icon name="check" size={14} />
              {v || "Installed"}
            </span>
          ) : (
            <Button size="sm" disabled={st[n] === 1} onClick={() => get(n)}>
              {st[n] === 1 ? "Installing" : "Install"}
            </Button>
          )}
        </Row>
      ))}
    </Group>
  );
}
function Updates() {
  const { toast } = useApp();
  const [c, setC] = useState(0),
    [open, setOpen] = useState<string | null>("2.0.0"),
    busy = c === 1;
  const V = [
    ["2.0.0", "Build 412", "Today", "New app built on Electron, with a new look, themes and panels you can move."],
    ["1.9.5", "", "7 Dec 2026", "112 connectors with guided setup, skills, a side panel and offline models."],
    ["1.9.0", "", "30 Nov 2026", "Connectors page and a new settings design."],
    ["1.8.0", "", "29 Nov 2026", ""],
    ["1.7.0", "", "28 Nov 2026", "Your own API keys and a local address for other apps."],
  ];
  return (
    <>
      <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg bg-s2 p-5">
        <Mark size={40} state={busy ? "thinking" : c === 2 ? "ask" : "idle"} />
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-[15px] font-semibold">
            {c === 2 ? "A newer build of 2.0.0 is ready" : busy ? "Checking" : "Arena Desktop 2.0.0"}
          </p>
          <p className="text-soft">
            {c === 2
              ? "Build 418 fixes 3 small things. Same version, newer files, and nothing of yours changes."
              : "Build 412, checked this morning"}
          </p>
        </div>
        {c === 2 ? (
          <Button
            kind="primary"
            onClick={() => {
              setC(0);
              toast("Build 418 installs when you restart.");
            }}
          >
            Restart and update
          </Button>
        ) : (
          <Button
            disabled={busy}
            onClick={() => {
              setC(1);
              setTimeout(() => setC(2), 1300);
            }}
          >
            {busy ? "Checking" : "Check for updates"}
          </Button>
        )}
      </section>
      <section>
        <h2 className="mb-1 text-[15px] font-semibold">History</h2>
        <ol>
          {V.map(([v, b, d, t], i) => (
            <li key={v} className="border-b border-line-subtle">
              <button
                type="button"
                aria-expanded={open === v}
                onClick={() => setOpen(open === v ? null : v)}
                className="flex h-13 w-full cursor-pointer items-center gap-4 text-left"
              >
                <span className="w-14 font-display text-[18px]">{v}</span>
                <span className="flex-1 text-mute">{b}</span>
                <span className="text-[12px] text-mute">{i ? d : "Installed now"}</span>
                <Icon name="chevron-right" size={14} className={cn("text-mute transition-transform", open === v && "rotate-90")} />
              </button>
              <AnimatePresence initial={false}>
                {open === v && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center gap-3 pb-4">
                      <p className="flex-1 basis-60 text-pretty text-soft">{t || "Fixes and small improvements."}</p>
                      {i > 0 && (
                        <Button size="sm" onClick={() => toast(`Going back to ${v} keeps your chats.`)}>
                          Go back to this
                        </Button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          ))}
        </ol>
      </section>
      <Group title="How updates work">
        <Pref k="u1" init title="Download updates by myself" desc="Off installs them when you restart the app." />
        <Pref k="u2" title="Get early versions" desc="New features sooner, with more rough edges." />
      </Group>
      <Group title="This installation">
        <Row title="Repair" desc="Replaces damaged or missing app files. Chats and settings stay.">
          <Button size="sm" onClick={() => toast("Everything is in order.")}>
            Repair
          </Button>
        </Row>
        <Row title="Portable copy" desc="One file you can run from a USB stick, with nothing installed.">
          <Button size="sm" onClick={() => toast("The download starts in the built app.")}>
            Get it
          </Button>
        </Row>
        <Row title="Uninstall" desc="You choose whether your chats are kept.">
          <Button
            size="sm"
            className="hover:border-ember hover:bg-ember-subtle hover:text-ember"
            onClick={() => toast("The uninstaller opens in the built app.")}
          >
            Uninstall
          </Button>
        </Row>
      </Group>
    </>
  );
}
function About() {
  const { s, E } = useApp(),
    [n, setN] = useState(0);
  return (
    <>
      <section className="flex flex-wrap items-center gap-6">
        <button
          type="button"
          aria-label="Play the logo"
          onClick={() => setN(n + 1)}
          className="grid size-28 cursor-pointer place-items-center rounded-lg bg-s2"
        >
          <Mark key={n} size={60} play />
        </button>
        <div className="flex-1">
          <Wordmark className="text-[24px] leading-8" />
          <p className="text-soft">Version {E ? s.version : "2.0.0"}</p>
        </div>
      </section>
      <Group title="Reliability">
        <Pref k="r1" init title="Pace messages to arena.ai" desc="Spaces them out and retries when arena.ai asks you to slow down." />
        <Pref k="r2" init title="Continue after an error" desc="Tries twice, then asks you." />
      </Group>
      <p className="text-pretty text-[12px] leading-5 text-mute">
        An unofficial desktop app for arena.ai, not affiliated with Arena. MIT licensed. Includes components from Kokonut UI,
        Motion-Primitives and Fancy, and logos from Lobe Icons and Simple Icons. Company names and logos belong to their owners.
      </p>
    </>
  );
}
function Account() {
  const { s, set, E, toast } = useApp();
  return (
    <Group
      title="arena.ai account"
      note={s.signedIn ? "" : "Sign in to use arena.ai's models. Your own keys and local models work without it."}
    >
      {s.signedIn && (
        <Row title={s.me?.email || "Signed in"} desc="Signed in on this PC">
          <Button size="sm" kind="quiet" onClick={() => (E ? E.logout() : set({ signedIn: false }))}>
            Sign out
          </Button>
        </Row>
      )}
      {E &&
        others(s).map((a: any) => (
          <Row key={a.id} title={a.email || a.name} desc={a.expired ? "Its sign-in ran out" : "Saved on this PC"}>
            <Button
              size="sm"
              onClick={() => (a.expired ? set({ dialog: "signin" }) : E.switchTo(a.id).catch((x: any) => toast(x.message)))}
            >
              {a.expired ? "Sign in again" : "Switch"}
            </Button>
          </Row>
        ))}
      <div className="py-3.5">
        <Button kind={s.signedIn ? "outline" : "primary"} icon={s.signedIn ? "plus" : undefined} onClick={() => set({ dialog: "signin" })}>
          {s.signedIn ? "Add another account" : "Sign in"}
        </Button>
      </div>
    </Group>
  );
}
const VIEW: any = {
  account: Account,
  appearance: Appearance,
  layout: Layout,
  preferences: Preferences,
  notifications: Notifications,
  shortcuts: Shortcuts,
  persona: Persona,
  memory: Memory,
  permissions: Permissions,
  folder: Folder,
  usage: Usage,
  gateway: Gateway,
  components: Components,
  updates: Updates,
  about: About,
};
/* With the engine behind the screens, these pages show what it knows instead of sample data. */
const REAL: any = { memory: RealMemory, usage: RealUsage, gateway: RealGateway, components: RealComponents, updates: RealUpdates };
export function Settings({ page }: any) {
  const { go, fit, E } = useApp(),
    id = VIEW[page] ? page : "appearance",
    V = (E && REAL[id]) || VIEW[id],
    name = PAGES.find((p) => p[0] === id)![1];
  return (
    <div key={id} className="@container h-full overflow-y-auto rounded-[10px] bg-s1">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE }}
        className={cn(
          "mx-auto flex flex-col gap-10 px-4 pb-20 pt-7 @min-[560px]:pt-9 @min-[560px]:px-8",
          id === "appearance" || id === "layout" ? "max-w-[924px]" : "max-w-[784px]",
        )}
      >
        <header className="flex items-end justify-between gap-4">
          <h1 className="font-display text-[30px] font-[350] leading-9">{name}</h1>
          {(fit.small || fit.rail) && (
            <Select aria-label="Settings page" value={id} onChange={(e: any) => go({ name: "settings", page: e.target.value })}>
              {PAGES.map((p) => (
                <option key={p[0]} value={p[0]}>
                  {p[1]}
                </option>
              ))}
            </Select>
          )}
        </header>
        <V />
      </motion.div>
    </div>
  );
}
