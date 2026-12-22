import { mediaLink } from "./api";
import { math, read } from "./markdown";
import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import BASE from "./icon-paths.json";
import { cn } from "./lib/utils";
import BRANDS from "./brands.json";
import { AMark } from "./marks";
import { AnimatedBackground } from "./vendor/motion-primitives/animated-background";

export { cn };
export const EASE = [0.2, 0.8, 0.2, 1] as any;
export const Ctx = createContext<any>(null);
export const useApp = () => useContext(Ctx);

// Same 24px grid and 1.7 stroke as the app's own icon set.
const EXTRA: Record<string, string> = {
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
  minus: '<path d="M5 12h14"/>',
  square: '<rect x="5.500" y="5.500" width="13" height="13" rx="1.500"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 21h4"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>',
  undo: '<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="1.500"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l3 3"/>',
  pause: '<path d="M9 6v12M15 6v12"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="2.600"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
  "panel-top": '<rect x="3" y="4" width="18" height="16" rx="2.500"/><path d="M3 9h18"/>',
  "panel-bottom": '<rect x="3" y="4" width="18" height="16" rx="2.500"/><path d="M3 15h18"/>',
  rewind: '<path d="M4 5v5h5"/><path d="M4.600 10A8 8 0 1 1 4 13.500"/>',
  ask: '<path d="M20 11.500a7.500 7.500 0 0 1-11 6.600L4 19.500l1.400-4.600A7.500 7.500 0 1 1 20 11.500z"/><path d="M12.500 8.500v6M9.500 11.500h6"/>',
  pr: '<circle cx="6" cy="6" r="2.300"/><circle cx="6" cy="18" r="2.300"/><circle cx="18" cy="18" r="2.300"/><path d="M6 8.300v7.400M18 15.700V9.500A3.500 3.500 0 0 0 14.500 6H11m2.500-2.500L11 6l2.500 2.500"/>',
  merge:
    '<circle cx="6" cy="5.500" r="2.300"/><circle cx="18" cy="5.500" r="2.300"/><circle cx="12" cy="18.500" r="2.300"/><path d="M6 7.800c0 5 6 3.700 6 8.400 0-4.700 6-3.400 6-8.400"/>',
  mask: '<path d="M4 6h16v5a8 8 0 0 1-16 0z"/><path d="M8.500 10.500h1.500M14 10.500h1.500M9.500 14.500c1.500 1 3.500 1 5 0"/>',
  wrap: '<path d="M4 6h16M4 12h12.500a3.200 3.200 0 0 1 0 6.400H12"/><path d="m14 15.900-2.500 2.500 2.500 2.500M4 18h4"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.200"/><path d="M11 18h2"/>',
  monitor: '<rect x="3" y="4.500" width="18" height="12" rx="1.800"/><path d="M9 20h6M12 16.500V20"/>',
  refresh: '<path d="M19.500 12a7.500 7.500 0 1 1-2.400-5.500"/><path d="M19.500 4v4.500H15"/>',
  store:
    '<path d="M4 10v9h16v-9"/><path d="M3 9.500 5 4.500h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 19v-4.500h4V19"/>',
  cube: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9z"/><path d="m4 7.500 8 4.500 8-4.500M12 12v9"/>',
  joystick: '<circle cx="12" cy="6" r="2.800"/><path d="M12 8.800V14"/><path d="M5 14h14v5.500H5z"/>',
  stack:
    '<ellipse cx="12" cy="6" rx="7" ry="2.800"/><path d="M5 6v6c0 1.500 3.100 2.800 7 2.800s7-1.300 7-2.800V6"/><path d="M5 12v6c0 1.500 3.100 2.800 7 2.800s7-1.300 7-2.800v-6"/>',
  window: '<rect x="3" y="4.500" width="18" height="15" rx="2"/><path d="M3 9h18M6.500 6.800h.01"/>',
  "folder-open": '<path d="M3.500 18.500v-12h6l2 2.200h8v3"/><path d="M3.500 18.500 6 11.700h15.500l-2.500 6.800z"/>',
  "folder-plus": '<path d="M3.500 18.500v-12h6l2 2.200h9v9.800z"/><path d="M12 11v5M9.500 13.500h5"/>',
  pencil: '<path d="m4.500 19.500 1-4L16 5l3 3L8.500 18.500z"/><path d="m14 7 3 3"/>',
  brain: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17M12 9c-1.500-2-4-1.500-5 .5M12 15c1.500 2 4 1.500 5-.5"/>',
  pull: '<path d="M12 4v10M8 10.500 12 14.500l4-4"/><path d="M4.500 16v3.500h15V16"/>',
  warn: '<path d="M12 4 21 19.500H3z"/><path d="M12 10v4.500M12 17h.01"/>',
  slash: '<path d="M15.500 5 8.500 19"/>',
  at: '<circle cx="12" cy="12" r="3.500"/><path d="M15.500 12v1.500a2.300 2.300 0 0 0 4.600 0V12a8.100 8.100 0 1 0-3.300 6.500"/>',
  clip: '<path d="m20 11-8.500 8.500a5 5 0 0 1-7-7L13 4a3.300 3.300 0 0 1 4.700 4.700l-8.500 8.400a1.600 1.600 0 0 1-2.300-2.300L14.500 7"/>',
};
export function Icon({ name, size = 16, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      dangerouslySetInnerHTML={{ __html: EXTRA[name] || (BASE as any)[name] || "" }}
    />
  );
}

/* The chosen logo. Every state of the app is acted out by this one mark. */
export const LogoCtx = createContext("a");
export const Mark = ({ kind, ...p }: any) => {
  const own = useContext(LogoCtx);
  return <AMark kind={kind || own} {...p} />;
};
export function Wordmark({ className }: any) {
  return (
    <span className={cn("font-display text-[16px] font-semibold leading-5", className)}>
      Arena <span className="font-light text-mute">Desktop</span>
    </span>
  );
}

const MODE_ICON: any = { battle: "swords", direct: "message", side: "columns", merge: "merge", agent: "terminal" };
export const ModeGlyph = ({ mode, size = 16, className }: any) => (
  <Icon name={MODE_ICON[mode] || "message"} size={size} className={className} />
);

export function Button({ kind = "outline", size = "md", icon, className, children, ...rest }: any) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-semibold transition-[background-color,color,transform,border-color] duration-[120ms] active:translate-y-px disabled:cursor-default disabled:opacity-45 disabled:active:translate-y-0",
        size === "sm" ? "h-7 px-2.5 text-[12px]" : size === "lg" ? "h-10 px-4 text-[13px]" : "h-8 px-3 text-[12px]",
        kind === "primary" && "bg-inverse text-on-inverse hover:bg-inverse-hover",
        kind === "outline" && "border border-line-strong/60 text-ink hover:border-line-strong hover:bg-s3",
        kind === "quiet" && "text-soft hover:bg-s3 hover:text-ink",
        kind === "danger" && "bg-ember text-on-ember hover:brightness-110",
        className,
      )}
    >
      {icon && <Icon name={icon} size={14} />}
      {children}
    </button>
  );
}
/* A real company mark when we have one, otherwise initials. */
export function Brand({ name, size = 28, bare }: any) {
  const b = (BRANDS as any)[name];
  if (!b) return <Tile name={String(name).replace(/^c:/, "")} size={size} />;
  const g = (
    <svg
      aria-hidden="true"
      viewBox={b.v}
      width={bare ? size : size * 0.6}
      height={bare ? size : size * 0.6}
      fill="currentColor"
      className="shrink-0"
      dangerouslySetInnerHTML={{ __html: b.h }}
    />
  );
  return bare ? (
    g
  ) : (
    <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-md bg-s3 text-ink" style={{ width: size, height: size }}>
      {g}
    </span>
  );
}
export function IconButton({ icon, label, active, danger, size = 16, className, ...rest }: any) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active === undefined ? undefined : !!active}
      {...rest}
      className={cn(
        "grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-mute transition-colors duration-[120ms] hover:text-ink",
        danger ? "hover:bg-ember-subtle hover:text-ember" : "hover:bg-s3",
        active && "bg-s3 text-ink",
        className,
      )}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}
export const Kbd = ({ children, className }: any) => (
  <kbd className={cn("rounded-[4px] border border-line px-1.5 font-ui text-[11px] leading-[18px] text-mute", className)}>{children}</kbd>
);

export function Switch({ on, onChange, label, disabled }: any) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!on)}
      className={cn(
        "relative h-[18px] w-8 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 disabled:opacity-45",
        on ? "border-inverse bg-inverse" : "border-line-strong bg-transparent",
      )}
    >
      <span
        className={cn(
          "absolute left-[2px] top-[2px] size-3 rounded-full transition-transform duration-200 ease-[cubic-bezier(.2,.8,.2,1)]",
          on ? "translate-x-[14px] bg-on-inverse" : "bg-mute",
        )}
      />
    </button>
  );
}
export function Segmented({ value, onChange, options, label, className, small, tight }: any) {
  return (
    <div role="group" aria-label={label} className={cn("flex rounded-lg bg-s0 p-0.5", className)}>
      <AnimatedBackground
        defaultValue={value}
        onValueChange={(v) => v && v !== value && onChange(v)}
        className="rounded-md bg-s4"
        transition={{ type: "spring", bounce: 0.12, duration: 0.32 }}
      >
        {options.map(([id, text]: any) => (
          <button
            key={id}
            data-id={id}
            type="button"
            aria-pressed={value === id}
            className={cn(
              "flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-[12px] font-semibold transition-colors duration-[120ms]",
              tight ? "px-1.5" : "px-2.5",
              small ? "h-6" : "h-7",
              value === id ? "text-ink" : "text-mute hover:text-ink",
            )}
          >
            {text}
          </button>
        ))}
      </AnimatedBackground>
    </div>
  );
}

/* A floating layer that always stays inside the window: it measures itself, flips when there is no room, and scrolls when it can't fit.
   Rects are divided by the zoom, because positions inside a zoomed app are counted in unzoomed pixels. */
export function Pop({ at, open, side = "bottom", align = "start", width = 260, boxRef, className, children, ...rest }: any) {
  const own = useRef<HTMLDivElement>(null),
    box = boxRef || own,
    [p, setP] = useState<any>(null),
    host = at.current?.closest(".arena");
  useLayoutEffect(() => {
    if (!open || !host) return;
    const place = () => {
      if (!at.current || !box.current) return;
      const r = host.getBoundingClientRect(),
        z = r.width / host.offsetWidth || 1,
        a = at.current.getBoundingClientRect(),
        W = host.offsetWidth,
        H = host.offsetHeight;
      const top = (a.top - r.top) / z,
        bottom = (a.bottom - r.top) / z,
        w = Math.min(width, W - 16),
        h = box.current.scrollHeight,
        above = top - 14,
        below = H - bottom - 14;
      const up = side === "top" ? !(h > above && below > above) : h > below && above > below;
      const x = Math.max(8, Math.min(W - w - 8, align === "end" ? (a.right - r.left) / z - w : (a.left - r.left) / z));
      setP((o: any) => {
        const n = { x, w, up, y: up ? H - top + 6 : bottom + 6, max: Math.max(120, up ? above : below) };
        return o && Object.keys(n).every((k) => (o as any)[k] === (n as any)[k]) ? o : n;
      });
    };
    place();
    const o = new ResizeObserver(place);
    box.current && o.observe(box.current);
    o.observe(host);
    window.addEventListener("scroll", place, true);
    return () => {
      o.disconnect();
      window.removeEventListener("scroll", place, true);
    };
  }, [open, host, side, align, width]);
  if (!host) return null;
  return createPortal(
    <AnimatePresence onExitComplete={() => setP(null)}>
      {open && (
        <motion.div
          {...rest}
          ref={box}
          data-pop
          initial={{ opacity: 0 }}
          animate={{ opacity: p ? 1 : 0, y: p ? 0 : 4 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: EASE }}
          className={cn("absolute z-[72] overflow-y-auto rounded-lg border border-line bg-s2 p-1 text-left shadow-float", className)}
          style={{ width: p?.w ?? width, left: p?.x ?? 0, maxHeight: p?.max, ...(p?.up ? { bottom: p.y } : { top: p?.y ?? 0 }) }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    host,
  );
}
/* Menu: arrow keys move, Esc closes and gives focus back. */
export function Menu({ trigger, children, side = "bottom", align = "start", width = 260, label, className, role = "menu" }: any) {
  const [open, setOpen] = useState(false),
    root = useRef<HTMLDivElement>(null),
    pop = useRef<HTMLDivElement>(null),
    close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    const down = (e: any) => {
      if (!root.current?.contains(e.target) && !pop.current?.contains(e.target)) close();
    };
    document.addEventListener("pointerdown", down, true);
    window.addEventListener("blur", close);
    pop.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", down, true);
      window.removeEventListener("blur", close);
    };
  }, [open]);
  const onKey = (e: any) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
      root.current?.querySelector<HTMLElement>("[data-trigger]")?.focus();
    }
    if (e.key === "Tab") close();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const items = [...(pop.current?.querySelectorAll<HTMLElement>("[data-item]:not([disabled])") || [])],
        i = items.indexOf(document.activeElement as HTMLElement);
      if (!items.length) return;
      e.preventDefault();
      items[e.key === "ArrowDown" ? (i + 1) % items.length : i < 1 ? items.length - 1 : i - 1].focus();
    }
  };
  return (
    <div ref={root} className={cn("relative", className)} onKeyDown={onKey}>
      {trigger({
        open,
        close,
        props: { "data-trigger": true, "aria-haspopup": role, "aria-expanded": open, onClick: () => setOpen((o) => !o) },
      })}
      <Pop at={root} open={open} boxRef={pop} side={side} align={align} width={width} role={role} aria-label={label}>
        {open && children(close)}
      </Pop>
    </div>
  );
}
export function Item({ icon, glyph, title, tip, desc, right, checked, danger, className, ...rest }: any) {
  return (
    <button
      type="button"
      data-item
      role="menuitem"
      title={tip}
      {...rest}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2.5 rounded-[4px] px-2 text-left hover:bg-s3 focus-visible:bg-s3",
        desc ? "py-1.5" : "h-8",
        danger ? "text-ember" : "text-ink",
        className,
      )}
    >
      {glyph || (icon && <Icon name={icon} className={danger ? "" : "text-mute"} />)}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-5">{title}</span>
        {desc && <span className="block text-[12px] leading-4 text-mute">{desc}</span>}
      </span>
      {right}
      {checked && <Icon name="check" size={14} />}
    </button>
  );
}
export const MenuLabel = ({ children }: any) => (
  <div className="px-2 pb-1 pt-1.5 text-[11px] font-medium leading-4 text-mute">{children}</div>
);
export const Rule = ({ className }: any) => <div className={cn("my-1 h-px bg-line-subtle", className)} />;

export function Dialog({ onClose, children, width = 440, label }: any) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement;
    (ref.current?.querySelector<HTMLElement>("[data-autofocus]") || ref.current)?.focus();
    return () => {
      if (from?.isConnected) from.focus();
    };
  }, []);
  /* Tab goes round inside the dialog, so the page behind it can't be reached by accident. */
  const onKey = (e: any) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose?.();
    }
    if (e.key !== "Tab") return;
    const f = [...ref.current!.querySelectorAll<HTMLElement>("button:not([disabled]),input,textarea,select,a[href]")],
      a = document.activeElement,
      first = f[0],
      last = f[f.length - 1];
    if (first && e.shiftKey ? a === first || a === ref.current : a === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="absolute inset-0 z-[60] grid place-items-center p-3"
      style={{ background: "var(--scrim)" }}
      onPointerDown={(e: any) => e.target === e.currentTarget && onClose?.()}
      onKeyDown={onKey}
    >
      <motion.div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.28, ease: EASE }}
        className="@container max-h-full w-full overflow-auto rounded-[10px] border border-line bg-s2 shadow-modal outline-none"
        style={{ maxWidth: width }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/* Streams text at an even pace. Time-based, so a hidden window still finishes. */
export function useStream(text: string, live: boolean, cps = 300, onDone?: () => void) {
  const [n, setN] = useState(live ? 0 : text.length);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!live) {
      setN(text.length);
      return;
    }
    const t0 = performance.now(),
      quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = setInterval(() => {
      const k = quick ? text.length : Math.min(text.length, Math.floor(((performance.now() - t0) / 1000) * cps));
      setN(k);
      if (k >= text.length) {
        clearInterval(id);
        done.current?.();
      }
    }, 40);
    return () => clearInterval(id);
  }, [text, live]);
  if (n >= text.length) return text;
  const cut = text.lastIndexOf(" ", n);
  return text.slice(0, Math.max(0, cut));
}
const Maths = ({ tex, big }: any) => (
  <span className={big ? "block overflow-x-auto py-1" : ""} dangerouslySetInnerHTML={{ __html: math(tex, big) }} />
);
/* Text and tags a model wrote are only ever drawn as text: nothing it sends becomes part of the page. */
const inline = (list: any[] = []): any =>
  list.map((t: any, i: number) => {
    if (t.type === "strong")
      return (
        <strong key={i} className="font-semibold">
          {inline(t.tokens)}
        </strong>
      );
    if (t.type === "em") return <em key={i}>{inline(t.tokens)}</em>;
    if (t.type === "del") return <del key={i}>{inline(t.tokens)}</del>;
    if (t.type === "br") return <br key={i} />;
    if (t.type === "math") return <Maths key={i} tex={t.text} />;
    if (t.type === "codespan")
      return (
        <code key={i} className="rounded-[4px] bg-s3 px-1 py-px font-mono text-[.86em]">
          {t.text}
        </code>
      );
    if (t.type === "link" && /^(https?:|mailto:)/i.test(t.href))
      return (
        <a key={i} href={t.href} target="_blank" rel="noreferrer" className="text-sky underline underline-offset-2">
          {inline(t.tokens)}
        </a>
      );
    if (t.type === "image" && /^https:/i.test(t.href)) return <Picture key={i} url={t.href} />;
    return <React.Fragment key={i}>{t.tokens ? inline(t.tokens) : (t.text ?? t.raw)}</React.Fragment>;
  });
/* A picture takes a moment to arrive. Until then its place is held, and a dead one says so. */
export function Picture({ url }: { url: string }) {
  const { chat } = useApp(),
    [at, setAt] = useState<"wait" | "here" | "gone">("wait"),
    src = mediaLink(url, chat?.id);
  if (at === "gone")
    return (
      <span className="my-1 flex w-fit items-center gap-2 rounded-lg bg-s3 px-3 py-2 text-[12px] text-soft">
        <Icon name="image" size={14} /> This picture isn't on arena.ai any more.
      </span>
    );
  return (
    <a href={src} target="_blank" rel="noreferrer" className="my-1 block w-fit" aria-busy={at === "wait"}>
      {at === "wait" && (
        <span className="flex h-[260px] w-[390px] max-w-full items-center justify-center rounded-lg bg-s3 text-[12px] text-mute motion-safe:animate-pulse">
          Loading the picture
        </span>
      )}
      <img
        src={src}
        alt="Made in this chat"
        onLoad={() => setAt("here")}
        onError={() => setAt("gone")}
        className={cn("max-h-[560px] max-w-full rounded-lg", at === "wait" && "absolute size-0 opacity-0")}
      />
    </a>
  );
}
const block = (b: any, i: number): any => {
  if (b.type === "code") return <Code key={i} lang={(b.lang || "").split(/\s/)[0]} code={b.text} />;
  if (b.type === "mathblock") return <Maths key={i} tex={b.text} big />;
  if (b.type === "hr") return <hr key={i} className="border-line-subtle" />;
  if (b.type === "heading")
    return (
      <h3 key={i} className={cn("mt-1 font-semibold", b.depth < 3 && "text-[1.12em]")}>
        {inline(b.tokens)}
      </h3>
    );
  if (b.type === "blockquote")
    return (
      <blockquote key={i} className="flex flex-col gap-3 rounded-lg bg-s2 px-4 py-3 text-soft">
        {b.tokens.filter((t: any) => t.type !== "space").map(block)}
      </blockquote>
    );
  if (b.type === "table")
    return (
      <div key={i} className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full border-collapse text-left text-[.93em]">
          <thead>
            <tr className="bg-s0">
              {b.header.map((c: any, k: number) => (
                <th key={k} className="px-3 py-2 font-semibold">
                  {inline(c.tokens)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r: any[], k: number) => (
              <tr key={k} className="border-t border-line-subtle">
                {r.map((c: any, n: number) => (
                  <td key={n} className="px-3 py-2 align-top tabular-nums">
                    {inline(c.tokens)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (b.type === "list") {
    const L: any = b.ordered ? "ol" : "ul";
    return (
      <L
        key={i}
        start={b.ordered ? b.start : undefined}
        className={cn("flex flex-col gap-1.5 pl-5 marker:text-mute", b.ordered ? "list-decimal" : "list-disc")}
      >
        {b.items.map((l: any, j: number) => (
          <li key={j} className={cn("pl-1", l.task && "-ml-5 list-none")}>
            <div className="flex flex-col gap-1.5">
              {l.tokens
                .filter((t: any) => t.type !== "space" && t.type !== "checkbox")
                .map((t: any, n: number) =>
                  t.type === "text" ? (
                    <span key={n} className="block">
                      {l.task && n === 0 && <Icon name={l.checked ? "check" : "minus"} size={13} className="mr-2 inline text-mute" />}
                      {inline(t.tokens || [t])}
                    </span>
                  ) : (
                    block(t, n)
                  ),
                )}
            </div>
          </li>
        ))}
      </L>
    );
  }
  return (
    <p key={i} className="text-pretty">
      {b.tokens ? inline(b.tokens) : (b.text ?? b.raw)}
    </p>
  );
};
export function Rich({ text, className }: any) {
  const B = useMemo(() => read(text), [text]);
  return <div className={cn("msg flex min-w-0 flex-col gap-3", className)}>{B.map(block)}</div>;
}
const TOKENS =
  /(\/\/[^\n]*|#[^\n]*|--[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(\d+(?:\.\d+)?)\b|\b(const|let|var|function|return|if|else|for|while|import|from|export|default|class|new|await|async|def|in|not|and|or|None|True|False|true|false|null|undefined|try|except|catch|finally|throw|raise|select|as|group|by|order|where|with|type|interface|static|public|void|int|string)\b|([A-Za-z_$][\w$]*)(?=\()/g;
const TONE = ["text-mute", "text-laurel", "text-ochre", "text-sky", "text-lane-b"];
const paint = (code: string, lang: string) => {
  const out: any[] = [];
  let at = 0;
  for (const m of code.matchAll(TOKENS)) {
    if ((m[1]?.[0] === "#" && !/^(py|python|sh|bash|yaml|yml|toml|ruby|rb)$/.test(lang)) || (m[1]?.startsWith("--") && lang !== "sql"))
      continue;
    const k = [m[1], m[2], m[3], m[4], m[5]].findIndex((x) => x !== undefined);
    out.push(
      code.slice(at, m.index),
      <span key={m.index} className={TONE[k]}>
        {m[0]}
      </span>,
    );
    at = m.index! + m[0].length;
  }
  out.push(code.slice(at));
  return out;
};
export function Code({ lang, code, actions }: any) {
  const [ok, setOk] = useState(false),
    [wrap, setWrap] = useState(false),
    parts = useMemo(() => paint(code, lang || ""), [code, lang]);
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-line bg-s0">
      <div className="flex h-9 items-center gap-0.5 border-b border-line-subtle pl-3 pr-1 text-[12px] text-mute">
        <span className="flex-1 truncate">{lang || "text"}</span>
        {actions}
        <IconButton
          icon="wrap"
          size={14}
          label={wrap ? "Don't wrap lines" : "Wrap long lines"}
          active={wrap}
          className="size-7"
          onClick={() => setWrap(!wrap)}
        />
        <Button
          kind="quiet"
          size="sm"
          icon={ok ? "check" : "copy"}
          onClick={() => {
            navigator.clipboard?.writeText(code).catch(() => {});
            setOk(true);
            setTimeout(() => setOk(false), 1400);
          }}
        >
          {ok ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre
        className={cn(
          "p-3 font-mono text-[12.5px] leading-[20px] text-ink",
          wrap ? "whitespace-pre-wrap [overflow-wrap:anywhere]" : "overflow-x-auto",
        )}
      >
        {parts}
      </pre>
    </div>
  );
}
export const Field = ({ label, hint, error, children }: any) => (
  <label className="flex flex-col gap-1.5">
    <span className="text-[12px] font-semibold">{label}</span>
    {children}
    {error ? <span className="text-[12px] text-ember">{error}</span> : hint && <span className="text-[12px] text-mute">{hint}</span>}
  </label>
);
export const inputCls =
  "h-8 w-full rounded-md border border-line-strong/60 bg-s1 px-2.5 text-[13px] text-ink outline-none placeholder:text-mute hover:border-line-strong focus:border-line-strong";
export const Select = ({ className, children, ...rest }: any) => (
  <select {...rest} className={cn(inputCls, "w-auto cursor-pointer pr-2", className)}>
    {children}
  </select>
);
export const Tile = ({ name, size = 28 }: any) => (
  <span
    aria-hidden="true"
    className="grid shrink-0 place-items-center rounded-md bg-s3 font-display text-[12px] font-semibold text-soft"
    style={{ width: size, height: size }}
  >
    {name
      .replace(/[^A-Za-z0-9 ]/g, "")
      .split(" ")
      .slice(0, 2)
      .map((w: string) => w[0])
      .join("")
      .toUpperCase() || "•"}
  </span>
);
export const Bar = ({ value, className, tone = "bg-soft" }: any) => (
  <div className={cn("h-1 overflow-hidden rounded-full bg-s4", className)}>
    <div
      className={cn("h-full origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]", tone)}
      style={{ transform: `scaleX(${Math.min(1, Math.max(0, value))})` }}
    />
  </div>
);

/* The short sounds from Settings, Notifications. */
export const ping = (k = "chime", vol = 60) => {
  if (k === "off") return;
  try {
    const c = new AudioContext();
    (({ subtle: [660], chime: [784, 1047], bell: [1047, 1319, 1568], pop: [420] }) as any)[k].forEach((h: number, i: number) => {
      const o = c.createOscillator(),
        g = c.createGain(),
        t = c.currentTime + i * 0.11;
      o.frequency.value = h;
      g.gain.setValueAtTime((vol / 100) * 0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 0.5);
    });
  } catch {
    /* no sound device */
  }
};

/* C:\Users\me\AppData\…\projects\shop: the start and the end say the most. Hover for the whole path. */
export const shortPath = (p = "", max = 46) => {
  if (p.length <= max) return p;
  const sep = p.includes("\\") ? "\\" : "/",
    parts = p.split(sep),
    head = parts[0] + sep;
  let tail = parts.pop()!;
  while (parts.length > 1 && head.length + tail.length + parts[parts.length - 1].length + 3 <= max) tail = parts.pop() + sep + tail;
  return `${head}…${sep}${tail.length > max ? "…" + tail.slice(-max) : tail}`;
};
