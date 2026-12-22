import React, { useEffect, useRef, useState } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { cn, Icon, IconButton, Item, Menu, useApp } from "./ui";
import { del, get, post, stream } from "./api";
import { Grip } from "./dock";

/* ---------- Your own shells, in real consoles ---------- */
const css = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();
const look = (el: Element) => ({
  background: css(el, "--s1"),
  foreground: css(el, "--ink"),
  cursor: css(el, "--accent") || css(el, "--ink"),
  selectionBackground: css(el, "--s4"),
  black: css(el, "--s4"),
  brightBlack: css(el, "--mute"),
  red: css(el, "--ember"),
  brightRed: css(el, "--ember"),
  green: css(el, "--laurel"),
  brightGreen: css(el, "--laurel"),
  yellow: css(el, "--ochre"),
  brightYellow: css(el, "--ochre"),
  blue: css(el, "--sky"),
  brightBlue: css(el, "--sky"),
});
function Shell({ id, on, onEnd }: any) {
  const box = useRef<HTMLDivElement>(null),
    term = useRef<any>(null),
    { s, toast } = useApp(),
    { theme, accent, termFont, textSize } = s.prefs;
  useEffect(() => {
    const el = box.current!,
      font = getComputedStyle(el),
      x = new XTerm({
        fontFamily: font.fontFamily,
        fontSize: parseFloat(font.fontSize) || 13,
        lineHeight: 1.25,
        cursorBlink: true,
        scrollback: 8000,
        allowProposedApi: false,
        theme: look(el),
      }),
      fit = new FitAddon(),
      stop = new AbortController(),
      to = (b: any) => post(`/api/consoles/${id}`, b).catch(() => {});
    x.loadAddon(fit);
    x.open(el);
    term.current = { x, fit };
    // Keys go out in order: the next ones wait until the ones before have arrived.
    let queue = Promise.resolve<any>(null),
      typed = "";
    x.onData((v) => {
      typed += v;
      queue = queue.then(() => {
        const data = typed;
        typed = "";
        return data ? to({ data }) : null;
      });
    });
    x.onResize(({ cols, rows }) => void to({ cols, rows }));
    // Ctrl+C copies when something is selected, and stops the program when nothing is. Ctrl+V pastes.
    x.attachCustomKeyEventHandler((e) => {
      const k = e.key.toLowerCase();
      if (e.type !== "keydown" || !(e.ctrlKey || e.metaKey)) return true;
      if (k === "c" && x.hasSelection()) {
        navigator.clipboard.writeText(x.getSelection()).catch(() => {});
        x.clearSelection();
        return false;
      }
      return k !== "v";
    });
    const size = new ResizeObserver(() => el.clientWidth > 40 && el.clientHeight > 20 && fit.fit());
    size.observe(el);
    stream(`/api/consoles/${id}`, (e) => (e.end ? onEnd() : x.write(e.v)), stop.signal).catch(
      (e) => e.name !== "AbortError" && toast(e.message),
    );
    return () => {
      stop.abort();
      size.disconnect();
      x.dispose();
    };
  }, [id]);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => (term.current?.fit.fit(), term.current?.x.focus()), 40);
    return () => clearTimeout(t);
  }, [on]);
  useEffect(() => {
    const t = setTimeout(() => {
      const el = box.current,
        x = term.current?.x;
      if (!el || !x) return;
      const f = getComputedStyle(el);
      x.options.theme = look(el);
      x.options.fontFamily = f.fontFamily;
      x.options.fontSize = parseFloat(f.fontSize) || 13;
      term.current.fit.fit();
    }, 60);
    return () => clearTimeout(t);
  }, [theme, accent, termFont, textSize]);
  return <div ref={box} className={cn("absolute inset-0 px-3 pb-2 font-term text-[13px]", !on && "invisible")} />;
}
export function RealTerminal() {
  const { set, toast, s } = useApp(),
    [have, setHave] = useState<any[]>([]),
    [tabs, setTabs] = useState<any[]>([]),
    [on, setOn] = useState("");
  useEffect(() => {
    get("/api/consoles").then(
      (r) => {
        setHave(r.shells);
        // Closing the panel keeps the shells running, so they are here again when it opens.
        setTabs(r.open);
        setOn(r.open.at(-1)?.id || "");
      },
      (e) => toast(e.message),
    );
  }, []);
  const add = async (shell: string) => {
    try {
      const r = await post("/api/consoles", { shell, cols: 100, rows: 20 });
      setTabs((o) => [...o, { id: r.id, shell }]);
      setOn(r.id);
    } catch (e: any) {
      toast(e.message);
    }
  };
  const drop = (id: string) => {
    del(`/api/consoles/${id}`).catch(() => {});
    setTabs((o) => {
      const rest = o.filter((t) => t.id !== id);
      setOn((x) => (x === id ? rest.at(-1)?.id || "" : x));
      return rest;
    });
  };
  const name = (k: string) => have.find((x) => x.id === k)?.name || k;
  return (
    <section aria-label="Terminal" className="flex h-full min-w-0 flex-col overflow-hidden rounded-[10px] bg-s1">
      <div className="flex h-9 shrink-0 items-center gap-0.5 pl-1.5 pr-1 text-[12px]">
        <Grip id="term" />
        <div role="tablist" className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          {tabs.map((t) => (
            <span
              key={t.id}
              className={cn("flex h-7 shrink-0 items-center rounded-md pl-2.5", on === t.id ? "bg-s3" : "text-mute hover:text-ink")}
            >
              <button
                role="tab"
                aria-selected={on === t.id}
                type="button"
                onClick={() => setOn(t.id)}
                className="cursor-pointer font-medium"
              >
                {name(t.shell)}
              </button>
              <button
                type="button"
                aria-label={`Close ${name(t.shell)}`}
                onClick={() => drop(t.id)}
                className="grid size-7 cursor-pointer place-items-center text-mute hover:text-ink"
              >
                <Icon name="x" size={11} />
              </button>
            </span>
          ))}
          {tabs.length > 0 && (
            <Menu
              label="New terminal"
              width={210}
              trigger={({ props }: any) => <IconButton icon="plus" size={14} label="New terminal" className="size-7" {...props} />}
            >
              {(close: any) => have.map((x) => <Item key={x.id} icon="terminal" title={x.name} onClick={() => (close(), add(x.id))} />)}
            </Menu>
          )}
        </div>
        <IconButton icon="x" size={14} label="Close the terminal panel" className="size-7" onClick={() => set({ terminal: false })} />
      </div>
      {tabs.length ? (
        <div className="relative min-h-0 flex-1">
          {tabs.map((t) => (
            <Shell key={t.id} id={t.id} on={on === t.id} onEnd={() => drop(t.id)} />
          ))}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-start gap-3 overflow-y-auto px-4 py-2">
          <p className="text-soft">
            Which one? It opens in {s.folder ? `the ${s.folder} folder` : "your home folder"}, with everything you have installed.
          </p>
          <div className="flex flex-wrap gap-2">
            {have.map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => add(x.id)}
                className="flex h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3.5 font-semibold hover:border-line-strong hover:bg-s2"
              >
                <Icon name="terminal" size={15} className="text-mute" />
                {x.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
