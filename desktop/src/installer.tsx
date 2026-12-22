import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Button, cn, EASE, Icon, LogoCtx, Mark, shortPath, Switch } from "./ui";
import { accentOf, modeOf, themeVars } from "./themes";

/* Installing, updating, repairing and removing are one window. It wears the logo, colour and theme you picked in the app.
   Behind it: installer/setup.py (pywebview) or the app itself (removing). Without either, it plays with made-up answers. */
const MADE_UP: any = {
  fresh: {},
  upgrade: { have: "1.9.5", chats: 12, old: ["Arena-Desktop.exe", "Arena-Desktop (1).exe"] },
  update: { have: "2.0.0", version: "2.0.1" },
  repair: { have: "2.0.0" },
  older: { have: "2.1.0" },
  uninstall: { have: "2.0.0" },
};
const STEPS = ["Getting ready", "Unpacking the app", "Copying files", "Adding shortcuts", "Finishing"];
const pretend = (kind: string, fail?: boolean) => {
  let at = 0;
  return {
    state: async () => ({
      kind,
      version: "2.0.0",
      path: "C:\\Users\\you\\AppData\\Local\\Programs\\Arena Desktop",
      desk: true,
      login: false,
      menu: true,
      look: {},
      ...MADE_UP[kind],
    }),
    start: async () => void (at = 0),
    progress: async () => {
      at = Math.min(100, at + 2.4);
      if (fail && at > 60)
        return { pct: at, error: "Windows wouldn't let go of one file: Arena Desktop.exe. Close the app and try again." };
      return { pct: at, step: STEPS[Math.min(4, Math.floor(at / 21))], done: at >= 100 };
    },
    browse: async () => null,
    open: async () => {},
    close: async () => {},
  };
};
/* pywebview adds its functions a moment after the page has loaded. */
const connect = async (kind: string, fail?: boolean): Promise<any> => {
  const w = window as any;
  if (w.desktop?.setup) return w.desktop.setup;
  if (!w.VIEW?.real) return pretend(kind, fail);
  if (!w.pywebview?.api?.state) await new Promise((ok) => w.addEventListener("pywebviewready", ok, { once: true }));
  return w.pywebview.api;
};

const words = (i: any) =>
  (
    ({
      fresh: ["Install", "Only for your account, so Windows won't ask for a password."],
      upgrade: [
        "Update",
        `${i.chats ? `Your ${i.chats === 1 ? "chat" : `${i.chats} chats`}, settings` : "Your settings"} and sign-in come with you.`,
      ],
      update: ["Update", "Your chats, settings and sign-in stay as they are."],
      repair: ["Repair", "Puts its files back, with any fixes added since. Your chats stay."],
      older: ["Install anyway", "The version on this PC is newer than this one."],
      uninstall: ["Remove", "Your project folders are never touched."],
    }) as any
  )[i.kind];
const DOING: any = { upgrade: "Updating", update: "Updating", repair: "Repairing", uninstall: "Removing" };

const Row = ({ t, d, children }: any) => (
  <div className="flex min-h-11 items-center justify-between gap-4 py-1.5 text-left">
    <span className="min-w-0">
      <span className="block font-medium">{t}</span>
      {d && <span className="block truncate text-[12px] text-mute">{d}</span>}
    </span>
    {children}
  </div>
);
const fade = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.2, ease: EASE },
};
const TITLE = "font-display text-[24px] font-[400] leading-8";

export function Installer({ theme, kind = "fresh", logo, accent, at: first, fail }: any) {
  const api = useRef<any>(null),
    [i, setI] = useState<any>(null),
    [o, setO] = useState<any>({}),
    [at, setAt] = useState<"ready" | "options" | "busy" | "done" | "error">(first || "ready"),
    [p, setP] = useState<any>({ pct: 0, step: STEPS[0] }),
    removing = i?.kind === "uninstall";
  useEffect(() => {
    connect(kind, !!fail).then(async (a) => {
      api.current = a;
      const s = await a.state(),
        opts = { path: s.path, desk: s.desk, login: s.login, menu: s.menu, old: !!s.old?.length, open: true, keep: true };
      setI(s);
      setO(opts);
      if (first === "busy" || s.auto) go(opts);
    });
  }, []);
  // The window's own title bar takes the page's colours.
  useEffect(() => {
    const el = i && document.querySelector(".arena");
    if (el) api.current.paint?.(getComputedStyle(el).backgroundColor, getComputedStyle(el).color);
  }, [i]);
  const set = (k: string) => (v: any) => setO((x: any) => ({ ...x, [k]: v }));
  async function go(opts = o) {
    setP({ pct: 0, step: STEPS[0] });
    setAt("busy");
    try {
      await api.current.start(opts);
      for (;;) {
        const r = await api.current.progress();
        setP(r);
        if (r.error) throw new Error(r.error);
        if (r.done) break;
        await new Promise((ok) => setTimeout(ok, 120));
      }
      await new Promise((ok) => setTimeout(ok, 350)); // let the bar reach its end first
      setAt("done");
      if (first === "busy")
        setTimeout(() => go(opts), 2600); // the design file plays it in a loop
      else if (!removing && opts.open) setTimeout(() => api.current.open(), 1300);
    } catch (e: any) {
      setP((x: any) => ({ ...x, error: e.message || "It stopped without saying why." }));
      setAt("error");
    }
  }
  if (!i) return <div data-theme="dark" className="arena h-screen !bg-s0" />;
  const [act, note] = words(i),
    look = i.look || {},
    skin = theme || look.theme || "dark",
    state = ({ busy: "thinking", done: "done", error: "error" } as any)[at] || (removing ? "ask" : "idle");
  return (
    <MotionConfig reducedMotion="user">
      <LogoCtx.Provider value={logo || look.logo || "a"}>
        <div
          data-theme={modeOf(skin)}
          style={{ ...themeVars(skin), "--accent": accentOf(skin, accent || look.accent) } as any}
          className="arena grid h-screen select-none grid-cols-[minmax(0,1fr)] place-items-center overflow-y-auto overflow-x-hidden !bg-s0 px-6 py-8"
        >
          <AnimatePresence mode="wait" initial={false}>
            {at === "options" ? (
              <motion.div key="options" {...fade} className="w-full max-w-[380px]">
                <h1 className={cn(TITLE, "mb-3 text-center")}>Options</h1>
                <div className="divide-y divide-line-subtle">
                  <Row t="Folder" d={shortPath(o.path || "", 42)}>
                    {i.kind === "fresh" && (
                      <Button
                        size="sm"
                        onClick={async () => {
                          const to = await api.current.browse();
                          if (to) set("path")(to);
                        }}
                      >
                        Change
                      </Button>
                    )}
                  </Row>
                  {[
                    ["desk", "Desktop shortcut"],
                    ["login", "Open when I sign in to Windows"],
                    ["menu", "Right-click a folder to open it here"],
                    ["open", "Open it when it's done"],
                  ].map(([k, t]) => (
                    <Row key={k} t={t}>
                      <Switch on={o[k]} label={t} onChange={set(k)} />
                    </Row>
                  ))}
                  {i.old?.length > 0 && (
                    <Row t={`Recycle ${i.old.length} old ${i.old.length === 1 ? "copy" : "copies"}`} d={i.old.join(", ")}>
                      <Switch on={o.old} label="Move old copies to the Recycle Bin" onChange={set("old")} />
                    </Row>
                  )}
                </div>
                <div className="mt-5 flex justify-center gap-2">
                  <Button size="lg" kind="quiet" onClick={() => setAt("ready")}>
                    Back
                  </Button>
                  <Button size="lg" kind="primary" className="min-w-32" onClick={() => go()}>
                    {act}
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div key="main" {...fade} className="flex w-full max-w-[340px] flex-col items-center text-center">
                <Mark size={96} play={at === "ready"} state={state} />
                {/* As tall as its tallest state, so the logo never moves. */}
                <div className="mt-6 grid min-h-[216px] w-full grid-cols-[minmax(0,1fr)] justify-items-center">
                  <AnimatePresence mode="wait" initial={false}>
                    {at === "ready" && (
                      <motion.div key="ready" {...fade} className="flex w-full flex-col items-center">
                        <h1 className={TITLE}>{removing ? "Remove Arena Desktop?" : "Arena Desktop"}</h1>
                        {!removing && (
                          <p className="mt-1 flex h-5 items-center gap-2 font-mono text-[12px] text-mute">
                            {i.have && i.have !== i.version && (
                              <>
                                {i.have}
                                <Icon name="arrow-right" size={12} />
                              </>
                            )}
                            <span className={i.have ? "text-ink" : undefined}>{i.version}</span>
                          </p>
                        )}
                        <p className={cn("mt-2 min-h-5 text-balance", removing && !o.keep ? "text-ember" : "text-soft")}>
                          {removing && !o.keep ? "Chats, keys and downloaded models go for good." : note}
                        </p>
                        {removing && (
                          <div className="mt-2 w-full max-w-[280px]">
                            <Row t="Keep my chats and settings">
                              <Switch on={o.keep} label="Keep my chats and settings" onChange={set("keep")} />
                            </Row>
                          </div>
                        )}
                        <Button
                          kind={removing ? "danger" : "primary"}
                          size="lg"
                          data-go
                          autoFocus={!removing}
                          className={cn("w-[220px]", removing ? "mt-2" : "mt-5")}
                          onClick={() => go()}
                        >
                          {removing && !o.keep ? "Remove everything" : act}
                        </Button>
                        <Button kind="quiet" className="mt-1.5" onClick={() => (removing ? api.current.close() : setAt("options"))}>
                          {removing ? "Keep it" : "Options"}
                        </Button>
                      </motion.div>
                    )}
                    {at === "busy" && (
                      <motion.div key="busy" {...fade} className="flex w-full flex-col items-center">
                        <h1 className={TITLE}>{DOING[i.kind] || "Installing"}</h1>
                        <div
                          role="progressbar"
                          aria-label={DOING[i.kind] || "Installing"}
                          aria-valuenow={Math.round(p.pct)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="mt-6 h-1 w-[260px] max-w-full overflow-hidden rounded-full bg-s4"
                        >
                          <motion.div
                            className="size-full origin-left rounded-full"
                            style={{ background: "var(--accent)" }}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: p.pct / 100 }}
                            transition={{ duration: 0.7, ease: "easeOut" }}
                          />
                        </div>
                        <p role="status" className="mt-2.5 flex w-[260px] max-w-full justify-between text-[12px] text-mute">
                          <span>{removing ? "This window closes by itself" : p.step}</span>
                          <span className="tabular-nums">{Math.round(p.pct)}%</span>
                        </p>
                      </motion.div>
                    )}
                    {at === "done" && (
                      <motion.div key="done" {...fade} className="flex w-full flex-col items-center">
                        <h1 className={TITLE}>{removing ? "It's gone" : i.kind === "fresh" ? "Installed" : `You're on ${i.version}`}</h1>
                        <p className="mt-2 text-balance text-soft">
                          {removing ? "Thanks for trying it." : o.open ? "Opening Arena Desktop" : "You'll find it in the Start menu."}
                        </p>
                        {(removing || !o.open) && (
                          <Button
                            size="lg"
                            kind={removing ? "outline" : "primary"}
                            className="mt-6 w-[220px]"
                            onClick={() => (removing ? api.current.close() : api.current.open())}
                          >
                            {removing ? "Close" : "Open Arena Desktop"}
                          </Button>
                        )}
                      </motion.div>
                    )}
                    {at === "error" && (
                      <motion.div key="error" {...fade} className="flex w-full flex-col items-center">
                        <h1 className={TITLE}>That didn't work</h1>
                        <p role="alert" className="mt-2 text-balance text-soft">
                          {p.error}
                        </p>
                        <Button size="lg" kind="primary" autoFocus className="mt-5 w-[220px]" onClick={() => go()}>
                          Try again
                        </Button>
                        <Button kind="quiet" className="mt-1.5" onClick={() => api.current.close()}>
                          Close
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </LogoCtx.Provider>
    </MotionConfig>
  );
}
