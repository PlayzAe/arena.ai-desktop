import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn, EASE, Icon, Item, Menu, MenuLabel, Rule, useApp } from "./ui";

export const RAIL = 52;
export const DOCK0 = {
  side: { at: "left", w: 264, h: 264 },
  panel: { at: "right", w: 380, h: 300 },
  term: { at: "bottom", w: 420, h: 230 },
};
export const PARTS: any = {
  side: { name: "Chats", spots: ["left", "right"], w: [200, 440], h: [200, 400] },
  panel: { name: "Side panel", spots: ["left", "right", "top", "bottom"], w: [300, 900], h: [160, 620] },
  term: { name: "Terminal", spots: ["bottom", "top", "left", "right"], w: [260, 900], h: [110, 620] },
};
const SPOT: any = {
  left: ["Left", "panel-left"],
  right: ["Right", "panel-right"],
  top: ["Top", "panel-top"],
  bottom: ["Bottom", "panel-bottom"],
};
const flat = (at: string) => at === "top" || at === "bottom",
  IDS = ["side", "panel", "term"],
  CHAT = 340,
  GAP = 6;

/* What gives way when the window gets smaller, in order: the chat list turns into icons, a terminal at the side goes to the bottom,
   then the side panel floats over the chat. Under 640 the chat list floats too. */
export function fitOf(W: number, dock: any, open: any) {
  const at: any = { side: dock.side.at, panel: dock.panel.at, term: dock.term.at },
    small = W < 640;
  let rail = !small && dock.side.w < 150;
  const float: any = { side: small, panel: false };
  const need = () =>
    CHAT +
    GAP * 2 +
    (open.side && !float.side ? (rail ? RAIL : PARTS.side.w[0]) + GAP : 0) +
    (open.panel && !float.panel && !flat(at.panel) ? PARTS.panel.w[0] + GAP : 0) +
    (open.term && !flat(at.term) ? PARTS.term.w[0] + GAP : 0);
  if (!small && need() > W) rail = true;
  if (need() > W && !flat(at.term)) at.term = "bottom";
  if (need() > W && !flat(at.panel)) float.panel = true;
  return { W, small, rail, float, at };
}

/* Moves are gathered up and drawn once per frame, however fast the mouse reports them. */
const follow = (onMove: (e: any) => void, onEnd: (e: any, cancelled: boolean) => void) => {
  let last: any = null,
    id = 0;
  const move = (e: any) => {
    last = e;
    if (!id)
      id = requestAnimationFrame(() => {
        id = 0;
        onMove(last);
      });
  };
  const stop = (e: any, off = false) => {
    cancelAnimationFrame(id);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", esc, true);
    onEnd(e, off);
  };
  const up = (e: any) => stop(e),
    cancel = (e: any) => stop(e, true),
    esc = (e: any) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        stop(e, true);
      }
    };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", esc, true);
};

/* Drag it to snap the section to another side, or click it to choose one. */
export function Grip({ id, className }: any) {
  const { s, set, dragPart } = useApp(),
    p = PARTS[id],
    moved = useRef(false);
  const down = (e: any) => {
    if (e.button) return;
    const x0 = e.clientX,
      y0 = e.clientY;
    moved.current = false;
    follow(
      (m) => {
        if (!moved.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
        moved.current = true;
        dragPart({ id, x: m.clientX, y: m.clientY });
      },
      (m, off) => {
        if (!moved.current) return;
        dragPart(off ? null : { id, x: m.clientX, y: m.clientY, drop: true });
        setTimeout(() => {
          moved.current = false;
        });
      },
    );
  };
  return (
    <Menu
      width={190}
      label={`Move ${p.name}`}
      align={s.dock[id].at === "right" ? "end" : "start"}
      className={className}
      trigger={({ props }: any) => (
        <button
          type="button"
          {...props}
          aria-label={`Move ${p.name}. Drag, or click for a list`}
          title="Drag to move"
          onPointerDown={down}
          onClick={() => !moved.current && props.onClick()}
          className="grid h-7 w-5 cursor-grab touch-none place-items-center rounded-[4px] text-mute hover:bg-s3 hover:text-ink active:cursor-grabbing"
        >
          <Icon name="grip" size={14} />
        </button>
      )}
    >
      {(close: any) => (
        <>
          <MenuLabel>Move {p.name.toLowerCase()} to</MenuLabel>
          {p.spots.map((at: string) => (
            <Item
              key={at}
              icon={SPOT[at][1]}
              title={SPOT[at][0]}
              checked={s.dock[id].at === at}
              onClick={() => {
                set((o: any) => ({ dock: { ...o.dock, [id]: { ...o.dock[id], at } } }));
                close();
              }}
            />
          ))}
          <Rule />
          {id === "side" && (
            <Item
              icon="menu"
              title="Show only icons"
              onClick={() => {
                set((o: any) => ({ dock: { ...o.dock, side: { ...o.dock.side, w: RAIL } } }));
                close();
              }}
            />
          )}
          <Item
            icon="undo"
            title="Reset its size"
            onClick={() => {
              set((o: any) => ({ dock: { ...o.dock, [id]: { ...(DOCK0 as any)[id], at: o.dock[id].at } } }));
              close();
            }}
          />
        </>
      )}
    </Menu>
  );
}
function Edge({ id, at }: any) {
  const { s, set } = useApp(),
    d = s.dock[id],
    p = PARTS[id],
    v = flat(at),
    key = v ? "h" : "w",
    [lo, hi] = p[key],
    sign = at === "left" || at === "top" ? 1 : -1,
    [on, setOn] = useState(false);
  /* Pull the chat list in far enough and it snaps down to icons. */
  const clamp = (n: number) => (id === "side" && !v && n < 140 ? RAIL : Math.round(Math.max(lo, Math.min(hi, n))));
  const put = (n: number) => set((o: any) => ({ dock: { ...o.dock, [id]: { ...o.dock[id], [key]: clamp(n) } } }));
  const down = (e: any) => {
    e.preventDefault();
    const z = s.prefs.zoom / 100,
      p0 = v ? e.clientY : e.clientX,
      n0 = e.currentTarget.parentElement[v ? "offsetHeight" : "offsetWidth"];
    setOn(true);
    set({ sizing: true });
    follow(
      (m) => put(n0 + (((v ? m.clientY : m.clientX) - p0) / z) * sign),
      (_, off) => {
        if (off) put(n0);
        setOn(false);
        set({ sizing: false });
      },
    );
  };
  const keys = (e: any) => {
    const k = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as any)[e.key];
    if (k) {
      e.preventDefault();
      const n = d[key] + k * 16 * sign;
      put(d[key] === RAIL && n > RAIL ? lo : n);
    }
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={`Resize ${p.name}`}
      aria-orientation={v ? "horizontal" : "vertical"}
      aria-valuenow={d[key]}
      aria-valuemin={id === "side" ? RAIL : lo}
      aria-valuemax={hi}
      title="Drag to resize. Double click to reset"
      onPointerDown={down}
      onKeyDown={keys}
      onDoubleClick={() => put((DOCK0 as any)[id][key])}
      className={cn(
        "group absolute z-20 touch-none",
        v ? "inset-x-0 h-2.5 cursor-row-resize" : "inset-y-0 w-2.5 cursor-col-resize",
        ({ left: "-right-2", right: "-left-2", top: "-bottom-2", bottom: "-top-2" } as any)[at],
      )}
    >
      <span
        className={cn(
          "absolute rounded-full bg-line-strong transition-opacity",
          v ? "inset-x-8 top-1/2 h-[3px] -translate-y-1/2" : "inset-y-8 left-1/2 w-[3px] -translate-x-1/2",
          on ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
        )}
      />
    </div>
  );
}

/* One grid at every size. Sections keep their place in the page when they move, float or shrink, so nothing inside them restarts. */
export function DockGrid({ open, parts, children }: any) {
  const { s, set, fit, bodyRef } = useApp(),
    d = s.dock,
    { float, at } = fit,
    inGrid = IDS.filter((i) => open[i] && !float[i]),
    on = (x: string) => inGrid.filter((i) => at[i] === x);
  const L = on("left"),
    R = on("right"),
    T = on("top"),
    B = on("bottom"),
    floating = IDS.filter((i) => open[i] && float[i]);
  const W = (i: string) =>
      i === "side" && fit.rail ? `${RAIL}px` : `minmax(${Math.min(d[i].w, PARTS[i].w[0])}px,${Math.max(d[i].w, PARTS[i].w[0])}px)`,
    H = (i: string) => `minmax(${Math.min(d[i].h, 80)}px,${d[i].h}px)`;
  const cols = [...L.map(W), `minmax(${Math.min(CHAT, fit.W - GAP * 2)}px,1fr)`, ...R.map(W)].join(" "),
    rows = [...T.map(H), "minmax(290px,1fr)", ...B.map(H)].join(" "),
    mc = L.length + 1,
    mr = T.length + 1;
  const place = (i: string) => {
    const a = at[i];
    return a === "left"
      ? { gridColumn: L.indexOf(i) + 1, gridRow: "1 / -1" }
      : a === "right"
        ? { gridColumn: mc + 1 + R.indexOf(i), gridRow: "1 / -1" }
        : a === "top"
          ? { gridColumn: mc, gridRow: T.indexOf(i) + 1 }
          : { gridColumn: mc, gridRow: mr + 1 + B.indexOf(i) };
  };
  return (
    <div
      ref={bodyRef}
      className={cn(
        "relative grid min-h-0 flex-1 gap-1.5 px-1.5 pb-1.5",
        !s.sizing && "transition-[grid-template-columns,grid-template-rows] duration-[260ms] ease-[cubic-bezier(.2,.8,.2,1)]",
      )}
      style={{ gridTemplateColumns: cols, gridTemplateRows: rows }}
    >
      <div className="min-h-0 min-w-0" style={{ gridColumn: mc, gridRow: mr }}>
        {children}
      </div>
      <AnimatePresence>
        {floating.length > 0 && (
          <motion.button
            key="shade"
            type="button"
            tabIndex={-1}
            aria-label="Close the panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() =>
              set({ ...(floating.includes("side") && { sidebar: false }), ...(floating.includes("panel") && { panel: null }) })
            }
            className="absolute inset-0 z-[29] cursor-default"
            style={{ background: "var(--scrim)" }}
          />
        )}
      </AnimatePresence>
      {IDS.map(
        (i) =>
          open[i] &&
          (float[i] ? (
            <motion.div
              key={i}
              initial={{ x: at[i] === "left" ? -40 : 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.24, ease: EASE }}
              className={cn(
                "absolute inset-y-0 z-30 rounded-[10px] shadow-float",
                i === "side" ? "w-[min(288px,86%)] pt-1.5" : "w-[min(420px,94%)] pb-1.5",
                at[i] === "left" ? "left-0" : "right-0",
              )}
              style={{ background: "var(--s0)" }}
            >
              {parts[i]}
            </motion.div>
          ) : (
            <motion.div
              key={i}
              layout={s.sizing ? false : "position"}
              initial={{ opacity: 0 }}
              animate={{ x: 0, opacity: s.drag?.id === i ? 0.45 : 1 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="relative min-h-0 min-w-0"
              style={place(i)}
            >
              {parts[i]}
              <Edge id={i} at={at[i]} />
            </motion.div>
          )),
      )}
      <AnimatePresence>{s.drag && <DropZones key="drop" />}</AnimatePresence>
    </div>
  );
}
function DropZones() {
  const { s, bodyRef } = useApp(),
    keep = useRef(s.drag);
  if (s.drag) keep.current = s.drag; // still drawn while it fades out, after the drag is over
  const { id, over, x, y } = keep.current,
    el = bodyRef.current,
    r = el?.getBoundingClientRect();
  if (!r) return null;
  const z = r.width / el.offsetWidth || 1;
  const Z: any = {
    left: "inset-y-2 left-2 w-[26%]",
    right: "inset-y-2 right-2 w-[26%]",
    top: "inset-x-2 top-2 h-[30%]",
    bottom: "inset-x-2 bottom-2 h-[30%]",
  };
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
      className="pointer-events-none absolute inset-0 z-50"
    >
      {PARTS[id].spots.map((a: string) => (
        <div
          key={a}
          className={cn(
            "absolute rounded-[10px] border-2 border-dashed transition-colors duration-150",
            Z[a],
            over === a ? "border-ink bg-ink/15" : "border-line-strong/60",
          )}
        />
      ))}
      <div
        className="absolute flex h-9 items-center gap-2 rounded-lg border border-line bg-s2 px-3 font-semibold shadow-float"
        style={{ left: (x - r.left) / z + 12, top: (y - r.top) / z + 12 }}
      >
        <Icon name="grip" size={14} className="text-mute" />
        {PARTS[id].name}
      </div>
    </motion.div>
  );
}
export const spotAt = (r: DOMRect, x: number, y: number, spots: string[]) => {
  const fx = (x - r.left) / r.width,
    fy = (y - r.top) / r.height;
  return [
    ["left", fx],
    ["right", 1 - fx],
    ["top", fy],
    ["bottom", 1 - fy],
  ]
    .filter(([a]) => spots.includes(a as string))
    .sort((a: any, b: any) => a[1] - b[1])[0][0] as string;
};
