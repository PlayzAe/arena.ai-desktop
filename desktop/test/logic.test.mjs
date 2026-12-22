// The parts that decide things: what a small window drops, how answers are read, and where a dragged chat lands.
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const file = path.join(mkdtempSync(path.join(tmpdir(), "arena-ui-")), "logic.mjs");
await build({
  stdin: {
    contents:
      'export { fitOf, DOCK0, RAIL } from "./src/dock"; export { read, math } from "./src/markdown"; export { shortPath } from "./src/ui"; export { doingNow } from "./src/kit"; export { groupsOf, moveChat } from "./src/sidebar"; export { accentOf, ratio } from "./src/themes"; export { treeOf } from "./src/files"; export { clock } from "./src/limit"; export { apply, saved, lane, textOf, sortCookies, pieces, prose, filesOf, contentsOf, withQuote, splitQuote, cite } from "./src/turns"; export { allowed, chosen, choose, CATALOG } from "./src/data"; export { reader } from "./src/api";',
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: file,
  jsx: "automatic",
  logLevel: "error",
  alias: { "@": path.resolve("src") },
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
});
const {
  fitOf,
  DOCK0,
  shortPath,
  doingNow,
  read,
  math,
  pieces,
  prose,
  filesOf,
  contentsOf,
  withQuote,
  splitQuote,
  cite,
  allowed,
  chosen,
  choose,
  CATALOG,
  groupsOf,
  moveChat,
  accentOf,
  ratio,
  treeOf,
  clock,
  apply,
  saved,
  lane,
  textOf,
  sortCookies,
  reader,
} = await import(pathToFileURL(file));
const all = { side: true, panel: true, term: true };

test("a shrinking window gives things up in order", () => {
  assert.deepEqual([fitOf(1400, DOCK0, all).rail, fitOf(1400, DOCK0, all).float.panel], [false, false]);
  assert.equal(fitOf(800, DOCK0, all).rail, true, "chats turn into icons first");
  assert.equal(fitOf(800, DOCK0, all).float.panel, false);
  assert.equal(fitOf(680, DOCK0, all).float.panel, true, "then the side panel floats");
  const phone = fitOf(400, DOCK0, all);
  assert.deepEqual([phone.small, phone.rail, phone.float.side], [true, false, true]);
});
test("a terminal at the side moves to the bottom before the panel floats", () => {
  const dock = { ...DOCK0, term: { ...DOCK0.term, at: "right" } };
  assert.equal(fitOf(1400, dock, all).at.term, "right");
  assert.equal(fitOf(900, dock, all).at.term, "bottom");
});
test("answers are read the way models write them", () => {
  const kinds = (s) => read(s).map((x) => x.type);
  assert.deepEqual(kinds("Hi\n\n```js\na\n\nb\n```\n\nBye"), ["paragraph", "code", "paragraph"]);
  assert.equal(read("```py\nx = 1")[0].text, "x = 1", "while it is still streaming in");
  assert.deepEqual(kinds("| A | B |\n| --- | ---: |\n| 1 | 2 |\n\n---"), ["table", "hr"]);
  const [list] = read("1. **One**\n   * a\n   * b\n\n2. **Two**");
  assert.deepEqual([list.items.length, list.items[0].tokens.at(-1).items.length], [2, 2], "points stay under their number");
});
test("maths is drawn and money is left alone", () => {
  const maths = (s) =>
    read(s)[0]
      .tokens.flatMap((t) => [t, ...(t.tokens || [])])
      .filter((t) => t.type === "math")
      .map((t) => t.text);
  assert.deepEqual(maths("about $R \\approx 1.7$ and **$11.31\\text{mm}$ long**"), ["R \\approx 1.7", "11.31\\text{mm}"]);
  assert.deepEqual(maths("from $5 to $10, or $5-$10"), []);
  assert.equal(read("$$\\frac{a}{b}$$")[0].type, "mathblock");
  assert.match(math("\\frac{a}{b}"), /<mfrac>/);
});
test("steps written as tags become steps, never words", () => {
  const raw =
    'Hi.<tool name="set_todos"><todos>[x] One\n[~] Two</todos></tool><tool name="write_file"><path>a.py</path><content>\n1\n2\n</content></tool>Done.';
  assert.deepEqual(
    pieces(raw).map((p) => p.tool || p.v),
    ["Hi.", "set_todos", "write_file", "Done."],
  );
  assert.equal(prose("Working on it.<tool na"), "Working on it.");
  assert.equal(prose('Use\n```xml\n<tool name="x">\n```\nlike that').includes("<tool"), true, "an example in a code block stays");
  assert.equal(prose("if a < b"), "if a < b");
  const T = saved(
    [
      { role: "user", text: "go" },
      { role: "assistant", text: raw },
      { role: "user", text: "Tool results:\n[1] set_todos : ok\nfine\n[2] write_file a.py: error\nno room\nContinue the task. When" },
      { role: "assistant", text: "Sorry." },
    ],
    "direct",
  );
  assert.equal(T.length, 1);
  assert.deepEqual(
    T[0].lanes.a.parts.filter((p) => p.t === "tool").map((p) => [p.out, p.state]),
    [
      ["fine", "done"],
      ["no room", "failed"],
    ],
  );
  assert.deepEqual(
    T[0].todos.map((x) => x.state),
    ["done", "doing"],
  );
});
test("saved steps go back where they happened, and list the files they wrote", () => {
  const T = saved(
    [
      { role: "user", text: "go" },
      {
        role: "assistant",
        text: "First.Then.",
        sandbox: [
          { tool: "create_file", path: "src/a.ts", add: 3, del: 1, at: 6, ok: true, diff: "+x" },
          { tool: "edit_file", path: "src/a.ts", add: 2, del: 0, at: 6, ok: true },
        ],
      },
    ],
    "direct",
  );
  assert.deepEqual(
    T[0].lanes.a.parts.map((p) => p.v || p.tool),
    ["First.", "create_file", "edit_file", "Then."],
  );
  assert.deepEqual(
    filesOf(T).map((f) => [f.path, f.add, f.cut, f.diffs.length]),
    [["src/a.ts", 5, 1, 1]],
  );
});
const state = {
  source: "arena",
  groups: [{ id: "pin", name: "Pinned", top: true }],
  chats: [
    { id: "1", source: "arena", folder: "app" },
    { id: "2", source: "arena", folder: "app" },
    { id: "3", source: "arena", folder: null },
  ],
};
const placed = (s) => Object.fromEntries(groupsOf(s).map((g) => [g.id, g.chats.map((c) => c.id)]));
test("dragging a chat changes its place, and its folder when it lands in a project", () => {
  let s = { ...state, ...moveChat("3", "f:app", "2", false)(state) };
  assert.deepEqual(placed(s), { "f:app": ["1", "3", "2"] });
  assert.equal(s.chats.find((c) => c.id === "3").folder, "app");
  s = { ...s, ...moveChat("1", "pin")(s) };
  assert.deepEqual(placed(s), { pin: ["1"], "f:app": ["3", "2"] });
  assert.equal(s.chats.find((c) => c.id === "1").folder, "app", "pinning keeps the project");
});
test("a picked colour is always visible on its theme", () => {
  assert.ok(ratio(accentOf("light", "#ffd24a"), "#f6f5f1") >= 3);
  assert.equal(accentOf("dark", "#ffd24a"), "#ffd24a", "and left alone when it already is");
});
test("file paths become a tree, folders first", () => {
  const names = (l) => l.map((n) => (n.kids ? [n.name, names(n.kids)] : n.name));
  const files = ["index.html", "src/main.tsx", "src/utils/cn.ts", "src/App.tsx"].map((path) => ({ path }));
  assert.deepEqual(names(treeOf(files)), [["src", [["utils", ["cn.ts"]], "App.tsx", "main.tsx"]], "index.html"]);
});
test("the pause is counted down in words people read", () => {
  assert.deepEqual([clock(1721), clock(9), clock(5400)], ["28:41", "0:09", "1 h 30 min"]);
});
const turnOf = (two) => ({ kind: "real", lanes: { a: lane("", true), ...(two && { b: lane("", true) }) }, live: true });
test("a streamed battle fills both lanes in order", () => {
  const t = turnOf(true);
  [
    { type: "reasoning", model: "a", text: "hm" },
    { type: "text", model: "a", text: "Hel" },
    { type: "text", model: "a", text: "lo" },
    { type: "text", model: "b", text: "Hi" },
    { type: "tool_call", model: "b", id: 1, name: "Read", path: "a.py" },
    { type: "tool_result", model: "b", id: 1, output: "ok" },
    { type: "done", msg_index: 1 },
  ].forEach((e) => apply(t, e));
  assert.deepEqual(
    t.lanes.a.parts.map((p) => [p.t, p.v]),
    [
      ["think", "hm"],
      ["text", "Hello"],
    ],
  );
  assert.deepEqual([t.lanes.b.parts[1].arg, t.lanes.b.parts[1].state, t.live, t.lanes.a.live], ["a.py", "done", false, false]);
});
test("a retry removes the half answer it replaces", () => {
  const t = turnOf();
  apply(t, { type: "text", text: "Hello wor" });
  apply(t, { type: "auto_retry", dropped: { a: 4 } });
  apply(t, { type: "text", text: " there" });
  assert.equal(textOf(t.lanes.a), "Hello there");
});
test("a rate limit keeps the wait arena.ai gave, and counts nothing down when it gave none", () => {
  const t = turnOf(),
    u = turnOf();
  assert.equal(apply(t, { type: "error", code: "rate_limit", wait: 1740, message: "slow down" }).limited, 1740);
  assert.ok(!apply(u, { type: "error", code: "rate_limit", own: true, message: "slow down" }).limited);
  assert.deepEqual(u.error, { limit: true, said: "slow down" });
});
test("a saved battle opens with its vote and its models", () => {
  const [t] = saved(
    [
      { role: "user", content: "Q" },
      { role: "assistant", text: "A", text_b: "B", names: { a: "x", b: "y" }, vote: "model_b" },
    ],
    "battle",
  );
  assert.deepEqual([t.q, textOf(t.lanes.a), textOf(t.lanes.b), t.lanes.b.model, t.vote], ["Q", "A", "B", "y", "b"]);
});
test("events split across network chunks are put back together", () => {
  const got = [],
    take = reader((e) => got.push(e.n));
  ['data: {"n"', ":1}\n", '\ndata: {"n":2}\r\n\r\ndata: brok', 'en\n\ndata: {"n":3}\n\n'].forEach(take);
  assert.deepEqual(got, [1, 2, 3]);
});
test("pasted cookies are sorted, and Google's are never kept", () => {
  const row = (...c) => c.join("\t"),
    google = row("__Secure-1PSID", "fake", ".google.com", "/"),
    half = row("arena-auth-prod-v1-code-verifier", "", "arena.ai", "/");
  const full = [
    google,
    half,
    row("arena-auth-prod-v1.0", "base64-fake", "arena.ai", "/"),
    row("arena-auth-prod-v1.1", "fake", "arena.ai", "/"),
  ].join("\n");
  assert.deepEqual(sortCookies(full), { all: 4, keep: 2, drop: 2, early: false });
  assert.deepEqual(sortCookies([google, half].join("\n")), { all: 2, keep: 0, drop: 2, early: true }, "copied before sign-in finished");
  assert.equal(sortCookies(row("arena-auth-prod-v1.0", "x", ".evil.com", "/")).keep, 0);
});
test("a long folder path keeps its start and its end", () => {
  const p = "C:\\Users\\someone\\AppData\\Local\\Temp\\work\\projects\\shop";
  assert.equal(shortPath(p, 30), "C:\\…\\Temp\\work\\projects\\shop");
  assert.equal(shortPath("C:\\code\\shop"), "C:\\code\\shop");
  assert.equal(shortPath("/home/me/a-very-long-folder-name-here/shop", 20), "/…/shop");
});
test("Discord hears what kind of work it is, never what was written", () => {
  const chat = {
      id: "1",
      mode: "direct",
      type: "code",
      state: "running",
      folder: "shop",
      title: "my secret idea",
      turns: [{ q: "my secret idea", lanes: { a: { parts: [{ t: "tool", file: "src/App.tsx" }] } } }],
    },
    s = { prefs: { discord: true, discordNames: true }, chats: [chat], route: { name: "chat" } };
  assert.deepEqual(doingNow(s, chat), { details: "Building shop", state: "Editing App.tsx" });
  assert.deepEqual(doingNow({ ...s, prefs: { discord: true } }, chat), { details: "Building something", state: "Waiting for the answer" });
  assert.equal(JSON.stringify(doingNow(s, chat)).includes("secret"), false);
  assert.equal(doingNow({ ...s, prefs: {} }, chat), null);
});
test("the agent's JSON steps read as plain commands and output", () => {
  const T = saved(
    [
      { role: "user", text: "go" },
      {
        role: "assistant",
        text: "",
        tools: [
          {
            tool: "bash",
            summary: "bash",
            input: '{"command": "npm test", "cwd": "/x"}',
            ok: true,
            output: '{"stdout": "ok 1\\nok 2", "stderr": "", "exit_code": 0}',
          },
          {
            tool: "bash",
            summary: "bash",
            input: '{"command": "npm run b',
            ok: true,
            output: '{"stdout": "", "stderr": "no script", "exit_code": 1, "sta',
          },
        ],
      },
    ],
    "agent",
  );
  assert.deepEqual(
    T[0].lanes.a.parts.map((p) => [p.arg, p.out, p.state]),
    [
      ["npm test", "ok 1\nok 2", "done"],
      ["npm run b", "no script", "failed"],
    ],
  );
});

test("a chat remembers its files, and a quote travels with the question", () => {
  const step = (o) => ({ t: "tool", state: "done", ...o }),
    T = [
      {
        lanes: {
          a: {
            parts: [
              step({ file: "a.py", code: "x = 1\ny = 2", whole: true }),
              step({ file: "a.py", code: "y = 3", old: "y = 2" }),
              step({ file: "b.py", code: "z", old: "q" }),
              step({ file: "a.py", code: "gone", whole: true, state: "failed" }),
            ],
          },
        },
      },
    ];
  assert.deepEqual([...contentsOf(T)], [["a.py", "x = 1\ny = 3"]], "edits are applied, and a file it only edited isn't guessed");
  const sent = withQuote("why?", "line one\nline two");
  assert.deepEqual(splitQuote(sent), { quote: "line one\nline two", q: "why?" });
  assert.deepEqual(splitQuote("plain"), { q: "plain" });
  assert.equal(saved([{ role: "user", text: sent }], "direct")[0].q, "why?");
});

test("the model on show fits the type of work", () => {
  const s = { source: "arena", mode: "direct", type: "text", a: "words", b: "words 2" },
    was = CATALOG.splice(
      0,
      CATALOG.length,
      { n: "words", k: { text: 1, code: 2 } },
      { n: "words 2", k: { text: 3 } },
      { n: "paid", p: true, k: { "text-to-image": 1 } },
      { n: "paint", k: { "text-to-image": 9 } },
      { n: "draw", k: { "text-to-image": 4 } },
    );
  const image = { ...s, type: "image" };
  assert.equal(chosen(s, "a"), "words");
  assert.equal(chosen(image, "a"), "draw", "the best free picture model, never a text one or a paid one");
  const picked = { ...image, ...choose(image, "a", "paint") };
  assert.equal(chosen(picked, "a"), "paint");
  assert.equal(chosen({ ...picked, type: "text" }, "a"), "words", "going back to text brings back the text model");
  assert.equal(choose(s, "a", "draw", "text-to-image").type, "image", "picking a picture model means pictures");
  assert.equal(chosen({ ...s, a: "Max" }, "a"), "Max");
  assert.notEqual(chosen({ ...s, a: "Max", mode: "side" }, "a"), "Max", "Max can't be compared");
  CATALOG.splice(0, CATALOG.length, ...was);
});
test("only pairs of mode and type that arena.ai has", () => {
  const s = { source: "arena", mode: "direct", type: "text" },
    go = (from, p) => (({ mode, type }) => `${mode} ${type}`)(allowed({ ...from, ...p }, from));
  assert.equal(go(s, { type: "video" }), "battle video");
  assert.equal(go({ ...s, mode: "battle", type: "video" }, { mode: "side" }), "side text");
  assert.equal(go({ ...s, mode: "merge" }, { type: "code" }), "side code");
  assert.equal(go({ ...s, type: "image" }, { mode: "merge" }), "merge text");
  assert.equal(go({ ...s, source: "keys" }, { type: "video" }), "direct video");
});
test("a source is linked where the answer used it", () => {
  const l = {
    parts: [
      { t: "text", v: "Node is v26 . Yes ." },
      {
        t: "sources",
        v: [
          { url: "https://a.b/c", at: [12, 18] },
          { url: "https://d.e", at: [18] },
        ],
      },
    ],
  };
  (cite(l), cite(l));
  assert.equal(l.parts[0].v, "Node is v26 [1](<https://a.b/c>). Yes [1](<https://a.b/c>)[2](<https://d.e>).");
});

test("a finished code step keeps its name", () => {
  const t = { lanes: { a: lane("m", true) } };
  apply(t, { type: "sandbox", model: "a", id: "1", tool: "write_file", path: "index.html", pending: true });
  apply(t, { type: "sandbox", model: "a", id: "1", tool: "write_file", path: "index.html", add: 470, del: 0 });
  apply(t, { type: "sandbox_done", model: "a", id: "1", ok: true, output: "ok" });
  const p = t.lanes.a.parts;
  assert.deepEqual([p.length, p[0].tool, p[0].file, p[0].add, p[0].state], [1, "write_file", "index.html", 470, "done"]);
});

test("DeepSeek's own tool marks never reach the screen", () => {
  const bar = "\uff5c\uff5cDSML\uff5c\uff5c ",
    call = `<${bar}invoke name="mcp__blender__get_scene_info"><arguments>{"limit": 30}</arguments></${bar}parameter>\n</${bar}invoke>\n</${bar}calls>`;
  assert.equal(prose(`Looking.\n<${bar}calls>\n${call}`), "Looking.");
  assert.equal(prose(call).trim(), "", "also when the first tag is missing");
  for (let i = 1; i < call.length; i++) assert.doesNotMatch(prose("Looking.\n" + call.slice(0, i)), /DSML|invoke|\uff5c/, `cut after ${i}`);
  assert.equal(prose("a | b, and 1 < 2"), "a | b, and 1 < 2");
});
test("a limit on one model doesn't pause the whole account", () => {
  const turn = { lanes: { a: lane("x") } };
  assert.equal(apply(turn, { type: "error", code: "rate_limit", message: "m", wait: 60, own: true }).limited, undefined);
  assert.ok(turn.error.until > Date.now());
  assert.equal(apply(turn, { type: "error", code: "rate_limit", message: "m", wait: 60 }).limited, 60);
  assert.equal(turn.error.until, undefined);
});
