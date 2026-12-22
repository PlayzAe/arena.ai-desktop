import RAW from "./connectors.json";
import CAT from "./models.json";

export const MODES = [
  {
    id: "battle",
    name: "Battle",
    icon: "swords",
    desc: "Two hidden models answer. You vote, then see who they are.",
    head: "Which model wins this one?",
  },
  { id: "direct", name: "One model", icon: "message", desc: "Chat with one model you pick.", head: "Ask one model." },
  { id: "side", name: "Two models", icon: "columns", desc: "Both names showing, side by side.", head: "Pick two and compare." },
  { id: "merge", name: "Merge", icon: "merge", desc: "Two models answer, then one combines them.", head: "Two answers, one result." },
  { id: "agent", name: "Agent", icon: "terminal", desc: "Gets the work done for you.", head: "What should we build?" },
];
export const AGENTS: any = {
  cloud: { name: "Arena Agent", icon: "cloud", desc: "Works in arena.ai's cloud on a GitHub repository. Uses your daily credits." },
  local: { name: "On this PC", icon: "cpu", desc: "Works in a folder on this computer, and asks before it changes things." },
};
/* The real catalogue, as arena.ai sent it to the app on 17 December 2026. */
export const CATALOG: any[] = CAT as any[];
const LABS: any = {
  alibaba: "Alibaba",
  amazon: "Amazon",
  anthropic: "Anthropic",
  bfl: "Black Forest Labs",
  bytedance: "ByteDance",
  deepseek: "DeepSeek",
  genmo: "Genmo",
  google: "Google",
  ideogram: "Ideogram",
  kandinsky: "Kandinsky",
  kling: "Kling",
  krea: "Krea",
  lightricks: "Lightricks",
  "luma-ai": "Luma",
  meta: "Meta",
  "microsoft-ai": "Microsoft",
  minimax: "MiniMax",
  mistral: "Mistral",
  moonshot: "Moonshot",
  openai: "OpenAI",
  pika: "Pika",
  recraft: "Recraft",
  runway: "Runway",
  shengshu: "Shengshu",
  tencent: "Tencent",
  thinky: "Thinking Machines",
  wan: "Wan",
  xai: "xAI",
  xiaomi: "Xiaomi",
};
export const labName = (o: string) => LABS[o] || o.replace(/(^|-)(\w)/g, (_, d, c) => (d ? " " : "") + c.toUpperCase());
export const CAPS: any[] = [
  ["see", "Sees images", "eye", (m: any) => m.i.includes("image")],
  ["file", "Reads files", "file-text", (m: any) => m.i.includes("file")],
  ["watch", "Watches video", "play", (m: any) => m.i.includes("video")],
  ["search", "Searches the web", "globe", (m: any) => m.u.includes("search")],
  ["code", "Builds websites", "code", (m: any) => m.u.includes("web")],
  ["image", "Makes images", "image", (m: any) => m.u.includes("image")],
  ["video", "Makes video", "video", (m: any) => m.u.includes("video")],
];
export const KINDS: any[] = [
  ["text", "Text", "type", "text"],
  ["code", "Code", "code", "code"],
  ["search", "Search", "globe", "search"],
  ["text-to-image", "Images", "image", "image"],
  ["text-to-video", "Video", "video", "video"],
  ["document", "Documents", "file-text"],
];
/* arena.ai has a separate model list for each kind of work, so the model on show depends on the type. */
export const kindOf = (type: string) =>
  (({ code: "code", search: "search", image: "text-to-image", video: "text-to-video" }) as any)[type] || "text";
const twoOf = (s: any) => s.mode === "side" || s.mode === "merge";
export const chosen = (s: any, slot: "a" | "b") => {
  const n = slot === "a" ? 0 : 1;
  if (s.source !== "arena") {
    const own = MODELS[s.source].map((m: any) => m[1]);
    return own.includes(s[slot]) ? s[slot] : own[n] || own[0];
  }
  const kind = kindOf(s.mode === "agent" ? "text" : s.type),
    ok = (x: string) => (x === "Max" ? kind === "text" && !twoOf(s) : CATALOG.some((m) => m.n === x && m.k[kind] !== undefined)),
    free = CATALOG.filter((m) => m.n !== "Max" && !m.p && m.k[kind] !== undefined).sort((x, y) => (x.k[kind] ?? 999) - (y.k[kind] ?? 999));
  return [s.picks?.[kind + slot], s[slot]].find(ok) || (free[n] || free[0])?.n || s[slot];
};
export const choose = (s: any, slot: "a" | "b", n: string, kind = kindOf(s.type)) => ({
  ...(kind === "text" ? { [slot]: n } : { picks: { ...s.picks, [kind + slot]: n } }),
  ...(kind !== kindOf(s.type) && { type: KINDS.find((k) => k[0] === kind)?.[3] || "text" }),
});
/* arena.ai's own rules: video is for battles only, and merge joins words, not sites or pictures. The latest choice wins. */
export const allowed = (n: any, was: any) => {
  if (n.source !== "arena" || (n.type === was.type && n.mode === was.mode)) return n;
  const typed = n.type !== was.type;
  if (n.type === "video" && n.mode !== "battle") return { ...n, ...(typed ? { mode: "battle" } : { type: "text" }) };
  if (n.mode === "merge" && ["code", "image"].includes(n.type)) return { ...n, ...(typed ? { mode: "side" } : { type: "text" }) };
  return n;
};
/* The same six types as arena.ai, in its order and close to its words. */
export const TYPES = [
  ["auto", "Auto", "spark", "Picks the right type for you"],
  ["text", "Text", "type", "Chat, write and explain"],
  ["code", "Code", "code", "Build websites and apps"],
  ["search", "Web search", "globe", "Answers with sources"],
  ["image", "Image", "image", "Make and edit images"],
  ["video", "Video", "video", "Make and edit videos"],
];
/* What arena.ai's own file picker accepts, read from the site on 22 December 2026. Chat and Agent differ. */
export const FILES: any = {
  chat: { mb: 15, ext: ["png", "jpg", "jpeg", "webp", "pdf"], who: "arena.ai chat", say: "PNG, JPG, WebP or PDF, up to 15 MB each" },
  agent: {
    mb: 25,
    ext: [
      "png",
      "webp",
      "jpg",
      "jpeg",
      "gif",
      "txt",
      "md",
      "markdown",
      "csv",
      "html",
      "xml",
      "css",
      "js",
      "json",
      "pdf",
      "yaml",
      "yml",
      "toml",
      "ini",
      "cfg",
      "conf",
      "log",
      "py",
      "sh",
      "ts",
      "tsx",
      "jsx",
      "sql",
      "go",
      "rs",
      "java",
      "rb",
      "c",
      "cpp",
      "h",
    ],
    who: "Arena Agent",
    say: "Images, PDF, text and code, up to 25 MB each",
  },
  own: { mb: 100, ext: null, who: "this model", say: "Any file. Images need a model that can see" },
};
/* Sizes are the real SKILL.md files. "with" means it comes with the app. */
export const SKILLS = [
  {
    id: "ponytail",
    name: "Ponytail",
    desc: "The smallest change that fully works, explained so a busy person gets it in one read.",
    size: 3548,
    with: true,
    by: "DietrichGebert, MIT",
  },
  {
    id: "final-year-project",
    name: "Final year project and thesis guide",
    desc: "Proposals, Chapters 1 to 5, methodology and checked citations, for any department.",
    size: 2540,
    with: true,
    by: "Arena Desktop",
  },
  {
    id: "universal-deep-research",
    name: "Universal deep research",
    desc: "Several sources, checked against each other, with a plain summary at the end.",
    size: 1396,
    with: true,
    by: "Arena Desktop",
  },
  {
    id: "caveman",
    name: "Caveman",
    desc: "Very short answers that keep every fact. Saves context on long chats.",
    size: 4678,
    by: "A skill on your PC",
  },
];
/* Search looks at the repository name, not the owner, or "play" would match everything PlayzAe has. */
export const inRepo = (n: string, q: string) =>
  n
    .slice(n.indexOf("/") + 1)
    .toLowerCase()
    .includes(q.trim().toLowerCase());
export const REPOS = [
  { n: "PlayzAe/arena.ai-desktop" },
  { n: "PlayzAe/playz_anime" },
  { n: "PlayzAe/test", lock: true },
  { n: "PlayzAe/effectcraft" },
  { n: "PlayzAe/Spotify-tracker" },
];
export const WORKFILES = [
  "README.md",
  "arena/engine.py",
  "arena/config.py",
  "arena/skills.py",
  "tests/test_login_flow.py",
  "scripts/build.py",
];
export const PERSONA_NAMES = ["Default", "Teacher", "Reviewer", "Brief"];
/* arena.ai's own six ideas first, then ours for students. */
export const MAKERS = [
  ["window", "Create a landing page", "Sleek and modern", "Create a landing page for ", "code"],
  ["joystick", "Make a game", "Playable in the browser", "Make a small browser game where ", "code"],
  ["cube", "Build a 3D scene", "An interactive world", "Build an interactive 3D scene of ", "code"],
  ["chart", "Build a dashboard", "Turn data into charts", "Build a dashboard that shows ", "code"],
  ["stack", "Build a full-stack app", "Pages, data and sign-in", "Build a full-stack app for ", "code"],
  ["store", "Launch a storefront", "A small online shop", "Build an online shop that sells ", "code"],
  ["file-text", "Plan a final year project", "Proposal to Chapter 5", "Help me plan my final year project on ", "text"],
  ["search", "Find research papers", "With links you can check", "/research ", "search"],
];
export const GROUPS0 = [
  { id: "pin", name: "Pinned", top: true },
  { id: "g-school", name: "School", top: true, source: "arena" },
];
export const PERMS = [
  { id: "ask", name: "Ask first", icon: "shield", desc: "Asks before file changes and commands" },
  { id: "edits", name: "Accept edits", icon: "check", desc: "Edits run on their own, commands still ask" },
  { id: "auto", name: "Auto", icon: "play", desc: "Safe actions run on their own" },
  { id: "plan", name: "Plan only", icon: "file-text", desc: "Reads and plans, changes nothing" },
  { id: "bypass", name: "Bypass", icon: "shield-alert", desc: "Everything runs without asking", danger: true },
];
export const SOURCES: any = {
  arena: { name: "arena.ai", icon: "globe", line: "Free models through your arena.ai account.", privacy: "Chats go to arena.ai" },
  keys: { name: "Your keys", icon: "key", line: "Your own API keys. Nothing goes to arena.ai.", privacy: "Chats go to your provider only" },
  local: { name: "This PC", icon: "cpu", line: "Models that run on this computer, even offline.", privacy: "Chats never leave this PC" },
};
export const MODELS: any = {
  arena: CATALOG.filter((m) => m.k.text !== undefined).map((m) => [m.n, m.n, m.o, m]),
  keys: [
    ["deepseek-chat", "deepseek-chat", "DeepSeek"],
    ["llama-3.3-70b-versatile", "llama-3.3-70b-versatile", "Groq"],
    ["mistral-large-latest", "mistral-large-latest", "Mistral"],
  ],
  local: [
    ["llama-3.2-1b", "Llama 3.2 1B", "On this PC"],
    ["qwen-2.5-0.5b", "Qwen 2.5 0.5B", "On this PC"],
  ],
};
export const LOCAL = [
  { id: "llama-3.2-1b", name: "Llama 3.2 1B", size: 770, need: 1.5, note: "Essays, notes, emails and captions.", fit: "gpu" },
  { id: "qwen-2.5-0.5b", name: "Qwen 2.5 0.5B", size: 469, need: 1.2, note: "Short summaries and definitions.", fit: "gpu" },
  { id: "smollm2-360m", name: "SmolLM2 360M", size: 258, need: 0.9, note: "The smallest download. Quick, simple answers.", fit: "gpu" },
  { id: "qwen-2.5-7b", name: "Qwen 2.5 7B", size: 4700, need: 6.5, note: "Stronger writing and code.", fit: "split" },
  { id: "llama-3.3-70b", name: "Llama 3.3 70B", size: 42500, need: 48, note: "Close to large cloud models.", fit: "no" },
];
export const FIT: any = {
  gpu: ["Runs fast here", "Fits in your graphics memory."],
  split: ["Runs slowly here", "Too big for your graphics memory, so part of it runs on the processor."],
  no: ["Too big for this PC", "Needs more memory than this PC has."],
};

const Q = "Why do onions make people cry? Keep it under 80 words.";
export const TEXT: any = {
  onionA:
    "When you cut an onion, its damaged cells release enzymes that convert sulfur compounds into a volatile gas called syn-propanethial-S-oxide. The gas drifts upward and mixes with the moisture in your eyes, forming a mild sulfuric acid that irritates nerve endings on the cornea.\n\nYour lacrimal glands then produce tears to flush the irritant away. It's essentially the onion's chemical defense mechanism against being eaten.",
  onionB:
    "When you slice an onion, you break open its cells, mixing enzymes and amino acids that are normally kept separate. This chemical reaction produces a volatile sulfur gas.\n\nWhen this gas wafts up and hits the water in your eyes, it turns into a mild sulfuric acid. Your nerves detect the stinging irritant and prompt your brain to signal your tear glands to flush the acid out.",
  dinnerA:
    "1. **Tomato egg rice.** Soften tomatoes with garlic, fold in soft scrambled eggs, spoon over hot rice.\n2. **Baked eggs in tomato rice.** Stir cooked rice into a thick tomato sauce, crack eggs on top, bake until just set.\n3. **Fried rice.** Day-old rice, high heat, eggs pushed to one side, tomatoes in at the end so they stay fresh.",
  dinnerB:
    "All three use one pan.\n\n- **Jollof-style rice with a fried egg.** Blend the tomatoes with onion and pepper, cook the rice in it.\n- **Rice omelette.** Tomato rice wrapped in a thin omelette.\n- **Egg drop tomato soup.** Loosen the tomatoes with stock, stream in beaten egg, serve over rice.",
  scriptA:
    "Open on a question. Two answers appear, no names. Pause for a second so people pick one in their head. Then vote, and reveal the models.\n\nFinish on the agent fixing a real bug in a folder on screen.",
  scriptB:
    "Start with the problem: most people try one model and hope. Show the same question answered twice. Keep the talking short and let the reveal land.\n\nClose with one line: it is free and it runs on your PC.",
  scriptM:
    '**0:00** "Most of us ask one model and hope."\n\n**0:06** Type a question. Two answers stream in, no names shown. Hold for a beat.\n\n**0:20** Slide the dot to the better answer. The names appear.\n\n**0:32** Switch to Agent. It reads the folder, fixes one real bug and asks before running the tests.\n\n**0:52** "It\'s free, and it runs on your PC."',
  lit: "Group the studies by what they argue, not by who wrote them. A shape that works for most departments:\n\n## 2.1 What AI literacy means\n\nCompare two or three definitions, then say which one your project uses and why.\n\n## 2.2 How it has been measured\n\nSurveys, tests and interviews. Note what each one misses.\n\n## 2.3 What students already do\n\nKeep to studies close to your own setting where you can.\n\n## 2.4 The gap\n\nOne paragraph that ends with the question your project answers.\n\nUse `/research` to pull real papers with DOIs, and open each one before you cite it.",
  timer:
    "Done. The page has a 25 minute focus timer, a 5 minute break and one button that does the obvious next thing. The time also shows in the tab title.\n\nIt's running in the preview panel, so you can try it there.",
  previewA:
    "This is the redesign preview, so no model read your message. In the real app the first answer streams in here at a pace you can read.\n\nWhen both answers finish, the vote bar slides up above the message box.",
  previewB:
    "Same here. The second answer arrives beside the first, and neither shows a name until you vote.\n\n- Press **1** for A or **2** for B\n- Or slide the dot toward the better answer",
  previewM: "The merged answer lands here, once both drafts are in. You can open either draft again at any time.",
  cron: "It runs at 09:00, Monday to Friday.\n\n- `0` is the minute\n- `9` is the hour\n- `*` means any day of the month and any month\n- `1-5` is Monday to Friday",
  sql: "Same result, easier to read:\n\n```sql\nselect date_trunc('month', sold_at) as month,\n       sum(amount) as total\nfrom sales\ngroup by month\norder by month;\n```\n\nThe subquery wasn't doing anything, so I removed it.",
  offline:
    "**Mitosis** makes two identical cells, for growth and repair.\n\n**Meiosis** makes four different cells, each with half the chromosomes, for reproduction.\n\nA quick way to remember it: mitosis copies, meiosis mixes.",
};
const base = (o: any) => ({ source: "arena", folder: null, when: "Today", ...o });
TEXT.debounce =
  "Debouncing waits until typing stops, then runs once. Without it, ten keystrokes send ten requests.\n\n```js\nexport function debounce(fn, wait = 250) {\n  let timer;\n\n  return (...args) => {\n    clearTimeout(timer); // forget the last keystroke\n    timer = setTimeout(() => fn(...args), wait);\n  };\n}\n\nconst search = debounce((q) => load(`/api/search?q=${q}`));\n```\n\n| Wait | Feels like | Good for |\n| --- | --- | --- |\n| 150 ms | Instant | Filtering a list on the page |\n| 250 ms | Quick | Search boxes that call a server |\n| 600 ms | Patient | Saving a draft |\n\nStart at **250 ms**. If the server is slow, also drop answers that arrive for an older query.";
TEXT.think = [
  "They want a debounced search box. Explain the idea first, then the code.",
  "Keep the timer inside the closure, so two search boxes don't share it.",
  "A small table on how long to wait would help more than another paragraph.",
];
export const CHATS = [
  base({
    id: "code",
    title: "Tip calculator, two ways",
    folder: "tip-calculator",
    mode: "battle",
    type: "code",
    state: "vote",
    when: "now",
    turns: [
      {
        kind: "code",
        files: 2,
        q: "Build a tip calculator I can use on my phone.",
        a: { model: "claude-sonnet-5-5-high" },
        b: { model: "deepseek-v4.1-flash-max" },
      },
    ],
  }),
  base({
    id: "repo",
    title: "Fix the saved sign-in bug",
    folder: "arena.ai-desktop",
    mode: "agent",
    agentOn: "cloud",
    when: "5 min ago",
    panel: "changes",
    turns: [
      { kind: "agent", script: "repo", files: 2, q: "Fix the bug where the saved sign-in is read as plain text, and add a test.", step: 2 },
    ],
  }),
  base({
    id: "auth",
    agentOn: "local",
    title: "The app forgets my sign-in",
    folder: "arena.ai-desktop",
    mode: "agent",
    state: "ask",
    when: "now",
    turns: [
      {
        kind: "agent",
        script: "auth",
        files: 2,
        q: "The app forgets my sign-in when I open it on a fresh profile. Find out why and fix it.",
        step: 0,
      },
    ],
  }),
  base({
    id: "onions",
    title: "Why onions make people cry",
    mode: "battle",
    state: "vote",
    when: "12 min ago",
    turns: [
      { kind: "lanes", q: Q, a: { model: "gemini-3.8-flash-high", text: TEXT.onionA }, b: { model: "qwen3.8-27b", text: TEXT.onionB } },
    ],
  }),
  base({
    id: "boat",
    title: "A watercolor of a blue sailboat",
    mode: "battle",
    state: "vote",
    when: "1 h ago",
    turns: [
      {
        kind: "image",
        q: "A watercolor painting of a blue sailboat",
        a: { model: "gpt-image-2.6-flare (medium)" },
        b: { model: "seedream-5.5" },
      },
    ],
  }),
  base({
    id: "timer",
    agentOn: "local",
    title: "Single page Pomodoro timer",
    folder: "arena.ai-desktop",
    mode: "agent",
    when: "2 h ago",
    panel: "preview",
    turns: [{ kind: "agent", script: "timer", files: 2, q: "Build a single page Pomodoro timer. Keep it calm.", step: 2 }],
  }),
  base({
    id: "mcp",
    agentOn: "local",
    title: "Which connector reads my files?",
    folder: "arena.ai-desktop",
    mode: "agent",
    when: "3 h ago",
    turns: [
      {
        kind: "agent",
        script: "mcp",
        q: "Which connector should read my project files: Filesystem, Git or GitHub? Check each one.",
        step: 2,
      },
    ],
  }),
  base({
    id: "script",
    title: "Demo video script",
    folder: "arena.ai-desktop",
    mode: "merge",
    group: "pin",
    when: "Yesterday",
    turns: [
      {
        kind: "merge",
        q: "Write a one minute demo script for Arena Desktop.",
        a: { model: "claude-sonnet-5-5-high", text: TEXT.scriptA },
        b: { model: "mimo-v2.6-pro", text: TEXT.scriptB },
        m: { model: "claude-sonnet-5-5-high", text: TEXT.scriptM },
      },
    ],
  }),
  base({
    id: "lit",
    title: "Final year project: Chapter 2 literature review",
    mode: "direct",
    group: "g-school",
    when: "Yesterday",
    turns: [
      {
        kind: "single",
        q: "Help me structure Chapter 2, the literature review, for a project on AI literacy.",
        a: { model: "kimi-k3.1-pro-max", text: TEXT.lit },
      },
    ],
  }),
  base({
    id: "search",
    title: "Stop my search box firing on every key",
    mode: "direct",
    state: "unread",
    when: "20 min ago",
    turns: [
      {
        kind: "single",
        q: "My search box calls the server on every key press. How do I fix that?",
        a: { model: "gemini-3.8-flash-high", text: TEXT.debounce, think: TEXT.think, secs: 9 },
      },
    ],
  }),
  base({
    id: "lost",
    title: "Summarise a long meeting",
    mode: "direct",
    state: "error",
    when: "1 h ago",
    turns: [
      {
        kind: "single",
        q: "Summarise this meeting in five points.",
        att: [{ name: "meeting-notes.pdf", size: 2411724 }],
        error: {
          t: "arena.ai stopped answering",
          d: "The connection dropped after 40 seconds. Nothing was lost, and trying again uses the same message.",
        },
        a: {
          model: "gemini-3.8-flash-high",
          text: "This is a sample, so no meeting was read. In the real app, the same message is sent again and the summary lands here.",
        },
      },
    ],
  }),
  base({
    id: "limited",
    title: "Tidy up my cover letter",
    mode: "direct",
    state: "limited",
    when: "now",
    turns: [
      {
        kind: "single",
        q: "Tidy up this cover letter and keep it under 200 words.",
        error: { limit: true },
        a: { model: "gemini-3.8-flash-high", text: "The wait is over, so your message went out. In the real app the answer lands here." },
      },
    ],
  }),
  base({
    id: "dinner",
    title: "Three dinners from rice, tomatoes and eggs",
    mode: "side",
    when: "Yesterday",
    turns: [
      {
        kind: "lanes",
        named: true,
        q: "Give me three dinner ideas using rice, tomatoes and eggs.",
        a: { model: "gemini-3.8-flash-high", text: TEXT.dinnerA },
        b: { model: "mimo-v2.6-flash", text: TEXT.dinnerB },
      },
    ],
  }),
  base({
    id: "cron",
    source: "keys",
    title: "Explain a cron line",
    mode: "direct",
    when: "Today",
    turns: [
      { kind: "single", q: "Explain 0 9 * * 1-5 in plain words.", a: { model: "deepseek-chat", text: TEXT.cron, foot: "≈ $0.0003" } },
    ],
  }),
  base({
    id: "sql",
    source: "keys",
    title: "Tidy a sales query",
    folder: "shop-api",
    mode: "direct",
    when: "Yesterday",
    turns: [
      {
        kind: "single",
        q: "Tidy this query so a teammate can read it.",
        a: { model: "mistral-large-latest", text: TEXT.sql, foot: "≈ $0.0011" },
      },
    ],
  }),
  base({
    id: "bio",
    source: "local",
    title: "Mitosis and meiosis, quickly",
    mode: "direct",
    when: "Today",
    turns: [
      {
        kind: "single",
        q: "What's the difference between mitosis and meiosis?",
        a: { model: "Llama 3.2 1B", text: TEXT.offline, foot: "31 words a second on your graphics card" },
      },
    ],
  }),
];

export const DIFF = [
  {
    path: "arena/engine.py",
    hunks: [
      {
        start: 201,
        lines: [
          { type: "context", text: "            self._imported = True" },
          { type: "remove", text: "            from arena.config import COOKIE_FILE" },
          { type: "remove", text: "            try:" },
          { type: "remove", text: '                saved = COOKIE_FILE.read_text(encoding="utf-8").strip()' },
          { type: "remove", text: "            except OSError:" },
          { type: "remove", text: '                saved = ""' },
          { type: "add", text: "            from arena.config import get_cookie" },
          { type: "add", text: '            saved = get_cookie() or ""' },
          { type: "context", text: "            if contracts.AUTH_COOKIE_PREFIX in saved and self.import_cookies(saved):" },
        ],
      },
    ],
  },
  {
    path: "tests/test_login_flow.py",
    hunks: [
      {
        start: 141,
        lines: [
          { type: "add", text: "def test_saved_session_is_decrypted_before_import(engine):" },
          { type: "add", text: '    config.save_cookie("arena-auth-prod-v1.0=base64-abc")' },
          { type: "add", text: "    engine._after_load()" },
          { type: "add", text: "    assert engine.imported_cookies" },
        ],
      },
    ],
  },
];
export const CONNECTORS = (RAW as any[]).map(([name, cat, where, desc], i) => ({
  id: "c" + i,
  name,
  cat: /^http/.test(cat) || cat === "Other" ? "Essentials" : cat,
  where,
  desc: desc.length > 94 ? desc.replace(/[\s,:;.]+\S*$/, "") + "…" : desc,
}));
export const PROVIDERS = [
  "Arena API",
  "OpenAI",
  "Google Gemini (AI Studio)",
  "OpenRouter",
  "Anthropic (Claude)",
  "xAI (Grok)",
  "Groq",
  "DeepSeek",
  "Mistral",
  "Qwen (Alibaba Cloud Model Studio)",
  "Kimi (Moonshot AI)",
  "Together AI",
  "Fireworks AI",
  "NVIDIA NIM",
  "Perplexity",
  "OpenCode Zen",
  "Z.ai (GLM)",
  "Cerebras",
  "Hugging Face Inference",
  "SambaNova",
  "Vercel AI Gateway",
  "Ollama (this computer)",
  "LM Studio (this computer)",
  "Custom (OpenAI-compatible)",
];

/* What the Files panel shows for each sample chat. */
const f = (path: string, add = 0, cut = 0, text = "") => ({ path, add, cut, text });
export const TREES: any = {
  repo: [
    f(".gitignore"),
    f("README.md"),
    f("arena/config.py"),
    f("arena/engine.py", 2, 5),
    f("arena/skills.py"),
    f("arena/web/app.py"),
    f("arena/web/static/app.js"),
    f("arena/web/static/style.css"),
    f("requirements.txt"),
    f("scripts/build.py"),
    f("tests/conftest.py"),
    f("tests/test_login_flow.py", 4),
  ],
  timer: [f("pomodoro/index.html", 96), f("pomodoro/timer.js", 48)],
  code: [
    f("option-a/index.html", 31),
    f("option-a/style.css", 44),
    f(
      "option-a/tip.js",
      6,
      0,
      "export function total(bill, tip, people) {\n  const sum = bill * (1 + tip / 100);\n  return sum / people;\n}",
    ),
    f("option-b/src/App.tsx", 58, 0, "const extra = computed(() => bill.value * tip.value / 100);"),
    f("option-b/src/main.tsx", 9),
    f("option-b/src/index.css", 22),
    f("option-b/src/utils/cn.ts", 4),
    f("option-b/index.html", 13),
    f("option-b/package.json", 21),
    f("option-b/package-lock.json", 812),
    f("option-b/tsconfig.json", 18),
    f("option-b/vite.config.ts", 7),
  ],
};
