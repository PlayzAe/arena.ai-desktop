// Every theme is a ground, an ink and a few accents. The rest is worked out, so contrast holds in all of them.
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) =>
  "#" +
  c
    .map((x) =>
      Math.round(Math.max(0, Math.min(255, x)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
export const mix = (a: string, b: string, t: number) => {
  const x = rgb(a),
    y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
const lum = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a: string, b: string) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const ensure = (c: string, bg: string, r: number, to: string) => {
  for (let i = 0; i < 20 && ratio(c, bg) < r; i++) c = mix(c, to, 0.08);
  return c;
};

// id, name, mode, ground, ink, green, yellow, red, blue, answer A, answer B
const T: any[] = [
  ["dark", "Arena dark", "dark"],
  ["light", "Arena light", "light"],
  ["cherry", "Cherry", "dark", "#1f1215", "#f7e9ea", "#8fce9d", "#f0c27f", "#ff8f8a", "#a9c4f0", "#8fb4f5", "#ff9a8a"],
  ["forest", "Forest", "dark", "#121a14", "#e8f0e4", "#8fd19e", "#e0c47a", "#f0a08f", "#9cc9d8", "#86bfd6", "#eda574"],
  ["ocean", "Ocean", "dark", "#0f1a22", "#e4eef4", "#86d3b0", "#e8c784", "#f39c96", "#8cc4ee", "#7db8f2", "#f2a878"],
  ["plum", "Plum", "dark", "#1e171e", "#f2eaf0", "#8ccf9b", "#e6c07f", "#f09d93", "#b3bff0", "#94b0f7", "#f0a679"],
  ["dracula", "Dracula", "dark", "#282a36", "#f8f8f2", "#50fa7b", "#f1fa8c", "#ff7b7b", "#8be9fd", "#bd93f9", "#ffb86c"],
  ["nord", "Nord", "dark", "#2e3440", "#eceff4", "#a3be8c", "#ebcb8b", "#e08a92", "#88c0d0", "#8fb0d8", "#d99a7f"],
  ["onedark", "One Dark", "dark", "#282c34", "#d7dae0", "#98c379", "#e5c07b", "#e88a92", "#61afef", "#61afef", "#d19a66"],
  ["tokyo", "Tokyo Night", "dark", "#1a1b26", "#c8d3f5", "#9ece6a", "#e0af68", "#f7899c", "#7dcfff", "#7aa2f7", "#ff9e64"],
  ["mocha", "Catppuccin Mocha", "dark", "#1e1e2e", "#cdd6f4", "#a6e3a1", "#f9e2af", "#f38ba8", "#89dceb", "#89b4fa", "#fab387"],
  ["gruvbox", "Gruvbox", "dark", "#282828", "#ebdbb2", "#b8bb26", "#fabd2f", "#fb7a68", "#83a598", "#83a598", "#fe8019"],
  ["monokai", "Monokai", "dark", "#272822", "#f8f8f2", "#a6e22e", "#e6db74", "#ff6d98", "#66d9ef", "#66d9ef", "#fd971f"],
  ["rosepine", "Rosé Pine", "dark", "#191724", "#e0def4", "#9ccfd8", "#f6c177", "#eb8fa6", "#c4a7e7", "#8fb8d0", "#ebbcba"],
  ["soldark", "Solarized dark", "dark", "#002b36", "#dfe5da", "#a4b51a", "#d5a51c", "#ee7f7c", "#4ab5ab", "#5cade6", "#e8803f"],
  ["github", "GitHub dark", "dark", "#0d1117", "#e6edf3", "#3fb950", "#d29922", "#ff7b72", "#58a6ff", "#58a6ff", "#ffa657"],
  ["contrast", "High contrast", "dark", "#000000", "#ffffff", "#5dff8f", "#ffe14d", "#ff8080", "#7cc4ff", "#7cc4ff", "#ffb067"],
  ["blossom", "Cherry blossom", "light", "#fdf3f4", "#2c1a1e", "#2b6b3b", "#845510", "#b0263c", "#2a5b98", "#2459b3", "#a4471a"],
  ["sollight", "Solarized light", "light", "#fdf6e3", "#24424b", "#5f6f00", "#8a6400", "#c02724", "#1f6fa8", "#1f6fa8", "#b0440f"],
  ["latte", "Catppuccin Latte", "light", "#eff1f5", "#3b3d54", "#2f7a20", "#96600d", "#c30f36", "#1a62d0", "#1a62d0", "#b9480a"],
  ["ghlight", "GitHub light", "light", "#f6f8fa", "#1f2328", "#1a7f37", "#7d5700", "#c1252f", "#0a5fc4", "#0a5fc4", "#a84300"],
];
export const THEMES = T.map(([id, name, mode, bg, ink, g, y, r, b, A, B]) => ({ id, name, mode, bg, ink, g, y, r, b, A, B }));
const cache: any = {};
export function themeVars(id: string) {
  const t = THEMES.find((x) => x.id === id);
  if (!t?.bg) return {};
  if (cache[id]) return cache[id];
  const { bg, ink, mode } = t,
    D = mode === "dark",
    up = D ? "#ffffff" : "#000000",
    m = (x: number) => mix(bg, ink, x);
  const s0 = D ? mix(bg, "#000000", 0.26) : m(0.06),
    s2 = D ? m(0.055) : mix(bg, "#ffffff", 0.75),
    s3 = D ? m(0.1) : m(0.05),
    s4 = D ? m(0.16) : m(0.12);
  const acc = (c: string) => ensure(ensure(c, s2, 4.6, up), bg, 4.6, up),
    sub = (c: string) => mix(bg, c, D ? 0.15 : 0.11),
    ln = (c: string) => mix(bg, c, D ? 0.38 : 0.4);
  const g = acc(t.g),
    y = acc(t.y),
    r = acc(t.r),
    b = acc(t.b),
    A = acc(t.A),
    B = acc(t.B),
    muted = ensure(ensure(m(0.6), s3, 4.6, ink), s0, 4.6, ink);
  return (cache[id] = {
    "--s0": s0,
    "--s1": bg,
    "--s2": s2,
    "--s3": s3,
    "--s4": s4,
    "--line-subtle": m(0.075),
    "--line": m(0.15),
    "--line-strong": ensure(m(0.4), s3, 3.1, ink),
    "--ink": ink,
    "--ink-soft": m(0.8),
    "--ink-muted": muted,
    "--ink-disabled": m(0.4),
    "--inverse": ink,
    "--inverse-hover": up === "#ffffff" ? "#ffffff" : mix(ink, bg, 0.12),
    "--on-inverse": bg,
    "--laurel": g,
    "--laurel-strong": ensure(g, sub(g), 4.6, up),
    "--laurel-subtle": sub(g),
    "--laurel-line": ln(g),
    "--on-laurel": D ? "#0c140d" : "#ffffff",
    "--ochre": y,
    "--ochre-subtle": sub(y),
    "--ochre-line": ln(y),
    "--ember": r,
    "--ember-strong": ensure(r, sub(r), 4.6, up),
    "--ember-subtle": sub(r),
    "--ember-line": ln(r),
    "--on-ember": D ? "#1c0a08" : "#ffffff",
    "--sky": b,
    "--sky-subtle": sub(b),
    "--lane-a": A,
    "--lane-a-subtle": sub(A),
    "--lane-b": B,
    "--lane-b-subtle": sub(B),
    "--z500": muted,
    "--z600": m(0.5),
  });
}
// The logo, app icon and highlights use this colour. People can also pick their own.
const ACCENT: any = {
  dark: "#8ccf9b",
  light: "#2b6b3b",
  cherry: "#ff5d6c",
  forest: "#9bd27a",
  ocean: "#4fc3f0",
  plum: "#d79bd8",
  dracula: "#bd93f9",
  nord: "#88c0d0",
  onedark: "#61afef",
  tokyo: "#7aa2f7",
  mocha: "#cba6f7",
  gruvbox: "#fe8019",
  monokai: "#ff6d98",
  rosepine: "#ebbcba",
  soldark: "#4ab5ab",
  github: "#58a6ff",
  contrast: "#ffe14d",
  blossom: "#d0305c",
  sollight: "#1f6fa8",
  latte: "#8839ef",
  ghlight: "#0a5fc4",
};
export const SWATCHES = ["#8ccf9b", "#4fc3f0", "#7d8cff", "#bd93f9", "#ff7ab8", "#ff5d6c", "#ff8a3d", "#ffd24a"];
/* A colour someone picks still has to show up on the theme's ground, so it is nudged until it does. */
const GROUND: any = { dark: ["#191917", "#ffffff"], light: ["#f6f5f1", "#000000"] };
export const accentOf = (id: string, own?: string) => {
  if (!own) return ACCENT[id] || ACCENT.dark;
  const t = THEMES.find((x) => x.id === id),
    [bg, to] = GROUND[t?.mode || "dark"];
  return ensure(own, t?.bg || bg, 3, to);
};
/* Draws the app icon the way the built app will: the page paints it, the desktop side swaps the taskbar and shortcut icons. */
export function iconURL(m: any, accent: string, ground: string, ink: string) {
  const r = m.rule ? ` fill-rule="${m.rule}"` : "",
    a = `<path fill="${ink}"${r} d="${m.a}"/>`,
    b = `<path fill="${accent}"${r} d="${m.b}"/>`;
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${ground}"/><g transform="translate(11 10) scale(1.3125)">${m.under ? b + a : a + b}</g></svg>`,
    )
  );
}
/* The taskbar wants a picture, not an SVG, so the page draws one. */
export const paintIcon = (svg: string, size = 256) =>
  new Promise<string>((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d")!.drawImage(img, 0, 0, size, size);
      done(c.toDataURL("image/png"));
    };
    img.onerror = fail;
    img.src = svg;
  });
export const modeOf = (id: string) => THEMES.find((t) => t.id === id)?.mode || "dark";
