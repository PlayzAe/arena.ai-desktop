/* Turns what the engine sends into what a chat shows. A turn has lanes: "a", and "b" when two models answer, and "m" for a merge.
   A lane is a list of parts in the order they happened: text, thinking, tool steps, pictures, files and links. */
export type Part = { t: string; [k: string]: any };
export type Lane = { model: string; parts: Part[]; live?: boolean; errors: string[]; note?: string };

const str = (v: any): string =>
  v == null
    ? ""
    : typeof v === "string"
      ? v
      : Array.isArray(v)
        ? v.map(str).join("\n")
        : typeof v === "object"
          ? str(v.text ?? v.content ?? v.message ?? "")
          : String(v);
export const lane = (model = "", live = false): Lane => ({ model, parts: [], errors: [], live });
const last = (l: Lane) => l.parts[l.parts.length - 1];
const add = (l: Lane, v: string, t = "text") => {
  if (!v) return;
  const p = last(l);
  if (p?.t === t) p.v += v;
  else l.parts.push({ t, v });
};
export const textOf = (l?: Lane) =>
  (l?.parts || [])
    .filter((p) => p.t === "text")
    .map((p) => prose(p.v))
    .filter(Boolean)
    .join("\n\n");

/* Models without built-in tools ask for one by writing <tool name="…">…</tool> in their answer, and some write their
   thinking between <think> tags. This separates those from the words meant for you. Code blocks are left alone. */
const TAG = /<(think|thinking)>|<tool\s+name\s*=\s*["']?([\w.-]+)["']?\s*>|<(function_calls|invoke)\b[^>]*>/gi;
const inner = (s: string, tag: string) => s.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i"))?.[1].replace(/^\n|\n$/g, "") ?? "";
/* DeepSeek writes the same calls in its own marks: <｜｜DSML｜｜ invoke name="…">. */
const plain = (s: string) =>
  s.includes("DSML") || /<\/?\s*[|｜]/.test(s)
    ? s
        .replace(/<\/?\s*[|｜]+\s*DSML\s*[|｜]+\s*\w*calls\s*>/gi, "")
        .replace(/<(\/?)\s*[|｜]+\s*DSML\s*[|｜]+\s*/gi, "<$1")
    : s;
export function pieces(said: string): Part[] {
  const raw = plain(said),
    out: Part[] = [],
    text = (v: string) => v.trim() && out.push({ t: "text", v: v.replace(/^\s*\n|\s+$/g, "") });
  let from = 0,
    look = 0;
  for (;;) {
    TAG.lastIndex = look;
    const m = TAG.exec(raw);
    if (!m) break;
    const fence = raw.slice(look, m.index).search(/(^|\n)[ \t]*```/);
    if (fence >= 0) {
      const open = raw.indexOf("```", look + fence),
        close = raw.indexOf("\n```", open + 3);
      if (close < 0) break;
      look = close + 4;
      continue;
    }
    text(raw.slice(from, m.index));
    const name = m[1] || (m[2] ? "tool" : m[3]),
      body = m.index + m[0].length,
      end = raw.slice(body).search(new RegExp(`</${name}\\s*>`, "i")),
      v = end < 0 ? raw.slice(body) : raw.slice(body, body + end);
    if (m[1]) v.trim() && out.push({ t: "think", v: v.trim() });
    else if (m[2]) out.push(asked(m[2], v));
    from = look = end < 0 ? raw.length : raw.indexOf(">", body + end) + 1;
  }
  text(raw.slice(from));
  return out;
}
/* Only the words, for an answer still being written: a tag that is half here stays hidden until it is whole. */
const NAMES = ["tool", "invoke", "function_calls", "think", "thinking"];
export const prose = (said: string) => {
  let raw = said;
  if (!raw.includes("<")) return raw;
  raw = plain(raw.replace(/<\/?\s*[|｜][^<>]*$/, ""));
  const half = raw.match(/<\/?([a-z_]*)(\s[^<>]*)?$/i),
    cut = half && half[0] !== "<" && NAMES.some((n) => (half[2] ? n === half[1] : n.startsWith(half[1].toLowerCase())));
  return pieces(cut ? raw.slice(0, half.index) : raw)
    .filter((p) => p.t === "text")
    .map((p) => p.v)
    .join("\n\n");
};
const asked = (tool: string, v: string): Part => {
  let args: any = {};
  try {
    args = JSON.parse(inner(v, "arguments") || "{}");
  } catch {
    /* shown without its arguments */
  }
  const path = inner(v, "path") || String(args.path ?? ""),
    todos = inner(v, "todos");
  return {
    t: "tool",
    id: null,
    tool,
    name: tool,
    arg: (
      inner(v, "cmd") ||
      path ||
      inner(v, "paths") ||
      inner(v, "pattern") ||
      inner(v, "question") ||
      String(args.query ?? args.url ?? "")
    ).slice(0, 400),
    code: inner(v, "content") || inner(v, "new_text") || (typeof args.code === "string" ? args.code : ""),
    whole: /<content>/i.test(v),
    diff: [
      ...inner(v, "old_text")
        .split("\n")
        .filter(Boolean)
        .map((l) => "-" + l),
      ...(inner(v, "content") || inner(v, "new_text")).split("\n").map((l) => "+" + l),
    ].join("\n"),
    old: inner(v, "old_text"),
    ...(todos && { todos: listOf(todos) }),
    out: "",
    state: "done",
    ...(EDITS.test(tool) &&
      path && {
        file: path,
        add: (inner(v, "content") || inner(v, "new_text")).split("\n").length,
        cut: inner(v, "old_text") ? inner(v, "old_text").split("\n").length : 0,
      }),
  };
};
export const EDITS = /^(write_file|create_file|edit_file|multi_edit|apply_patch|generate_image|write|edit)$/;
const listOf = (v: string) =>
  v
    .split(/\n|(?=\[[ x~]\])/i)
    .map((l) => l.match(/^\s*\[([ x~])\]\s*(.+?)\s*$/i))
    .filter(Boolean)
    .map((m: any) => ({ text: m[2], state: m[1] === "~" ? "doing" : m[1] === " " ? "next" : "done" }));
/* "Tool results:" is the app's own reply to the model. Each numbered result belongs to the step with that number. */
const results = (q: string, steps: Part[]) => {
  const found = [...q.matchAll(/^\[(\d+)\] (\S+) ?(.*?) ?: (\w+)$/gm)];
  found.forEach((m, i) => {
    const p = steps[Number(m[1]) - 1];
    if (!p || p.tool !== m[2]) return;
    p.out = q
      .slice(m.index! + m[0].length + 1, found[i + 1]?.index ?? q.length)
      .replace(/\n?Continue the task\.[^\n]*\s*$/, "")
      .trim()
      .slice(-6000);
    if (/err|fail|denied|declined/i.test(m[4])) p.state = "failed";
  });
};

/* What each file looked like in the end, put together from the chat itself. A file that was only edited can't be. */
export function contentsOf(turns: any[] = []) {
  const all = new Map<string, string>();
  for (const t of turns)
    for (const l of Object.values(t.lanes || {}) as Lane[])
      for (const p of l.parts) {
        if (p.t !== "tool" || !p.file || p.state === "failed" || typeof p.code !== "string") continue;
        const now = all.get(p.file);
        if (p.whole) all.set(p.file, p.code);
        else if (now !== undefined && p.old && now.includes(p.old))
          all.set(
            p.file,
            now.replace(p.old, () => p.code),
          );
      }
  return all;
}
/* A piece of an answer you're asking about travels in front of your question. */
const QUOTED = /^About this part of your answer:\n((?:> .*(?:\n|$))+)\n?/;
export const withQuote = (q: string, quote?: string) =>
  quote
    ? `About this part of your answer:\n${quote
        .split("\n")
        .map((l) => "> " + l)
        .join("\n")}\n\n${q}`
    : q;
export const splitQuote = (text: string) => {
  const m = text.match(QUOTED);
  return m ? { quote: m[1].replace(/^> /gm, "").trim(), q: text.slice(m[0].length).trim() } : { q: text };
};

/* The files a chat wrote, once each, with the lines added and removed over the whole chat. */
export function filesOf(turns: any[] = []) {
  const all = new Map<string, any>();
  for (const t of turns)
    for (const [k, l] of Object.entries(t.lanes || {}) as [string, Lane][])
      for (const p of l.parts) {
        const seen = (path: string, more: any = {}) => {
          const o = all.get(path) || { path, add: 0, cut: 0, diffs: [], lane: k };
          all.set(path, {
            ...o,
            abs: more.abs || o.abs,
            add: o.add + (more.add || 0),
            cut: o.cut + (more.cut || 0),
            diffs: more.diff ? [...o.diffs, more.diff] : o.diffs,
          });
        };
        if (p.t === "tool" && p.file && p.state !== "failed") seen(p.file, p);
        if (p.t === "files") p.v.forEach((f: string) => all.has(f) || seen(f));
      }
  return [...all.values()];
}
const cutEnd = (l: Lane, n: number) => {
  for (let i = l.parts.length - 1; i >= 0 && n > 0; i--) {
    const p = l.parts[i];
    if (p.t !== "text") continue;
    const k = Math.min(n, p.v.length);
    p.v = p.v.slice(0, p.v.length - k);
    n -= k;
  }
  l.parts = l.parts.filter((p) => p.t !== "text" || p.v);
};
const media = (m: any): Part | null => {
  const kind = String(m?.kind ?? m?.type ?? m?.media_type ?? "").toLowerCase(),
    url = String(m?.url ?? m?.src ?? m?.media_url ?? "");
  return /^(https:|\/|blob:|data:image\/)/.test(url)
    ? { t: "media", kind: kind.includes("video") ? "video" : kind.includes("audio") ? "audio" : "image", url }
    : null;
};
/* arena.ai's tools speak JSON, and long answers arrive cut off in the middle. People get the text in it. */
const loose = (v: any): any => {
  if (v && typeof v === "object") return v;
  if (typeof v !== "string" || v[0] !== "{") return null;
  try {
    return JSON.parse(v);
  } catch {
    const o: any = {};
    for (const m of v.matchAll(/"(command|path|file_path|query|description|stdout|stderr|message)": ?"((?:[^"\\]|\\.)*)/g))
      try {
        o[m[1]] ??= JSON.parse(`"${m[2].replace(/\\(u[0-9a-f]{0,3})?$/i, "")}"`);
      } catch {
        /* cut in the middle of a character */
      }
    const code = v.match(/"exit_code": ?(-?\d+)/);
    if (code) o.exit_code = +code[1];
    return Object.keys(o).length ? o : null;
  }
};
const said = (v: string) => {
  const o = loose(v);
  if (!o) return v;
  if (typeof o.stdout === "string" || typeof o.stderr === "string") return [o.stdout, o.stderr].filter(Boolean).join("\n").trim();
  return typeof o.message === "string" ? o.message : JSON.stringify(o, null, 2);
};
const step = (e: any, live = true): Part => {
  const i = loose(e.input) || loose(e.path) || loose(e.summary) || {},
    raw = str(e.output || e.detail || e.note),
    bad = loose(raw)?.exit_code > 0,
    s = String(e.status ?? "");
  return {
    t: "tool",
    id: e.id ?? e.tool_call_id ?? null,
    tool: e.tool ?? e.name ?? "",
    name: String(e.title ?? e.name ?? e.tool ?? "Step"),
    arg: str(
      e.command || i.command || (loose(e.path) ? "" : e.path) || i.path || i.file_path || (e.output && e.detail) || e.summary || i.query,
    ).slice(0, 400),
    out: said(raw).slice(-6000),
    ...(typeof e.code === "string" && { code: e.code, whole: e.whole }),
    ...(Array.isArray(e.todos) && { todos: todosOf(e.todos) }),
    ...(EDITS.test(e.tool ?? "") &&
      (e.path || e.rel) && {
        file: String(e.path || e.rel),
        abs: e.abs,
        add: e.add || 0,
        cut: e.del || 0,
        diff: typeof e.diff === "string" ? e.diff : "",
      }),
    state:
      e.ok === false || bad || /err|fail|denied|declined/i.test(s)
        ? "failed"
        : live && !/ok|done|success|complete/i.test(s) && e.ok !== true
          ? "running"
          : "done",
  };
};
const todosOf = (l: any): any[] =>
  (Array.isArray(l) ? l : [])
    .map((x: any) => ({
      text: str(x?.text ?? x?.content),
      state: /done|complete/.test(x?.status) ? "done" : /doing|progress/.test(x?.status) ? "doing" : "next",
    }))
    .filter((x: any) => x.text);
const files = (l: Lane, list: any) =>
  (Array.isArray(list) ? list : []).forEach((f) => {
    const path = typeof f === "string" ? f : String(f?.path ?? f?.name ?? f?.filename ?? "");
    if (!path) return;
    const p = l.parts.find((x) => x.t === "files") || (l.parts.push({ t: "files", v: [] }), last(l)!);
    if (!p.v.includes(path)) p.v = [...p.v, path];
  });
const link = (l: Lane, url: any, title = "") => {
  if (typeof url === "string" && /^(https:|\/)/.test(url) && !l.parts.some((p) => p.t === "link" && p.url === url))
    l.parts.push({ t: "link", url, title });
};
const keyOf = (e: any) => {
  const k = e.model === "a" || e.model === "b" || e.model === "m" ? e.model : (e.ui_lane ?? e.lane);
  return k === "b" || k === "m" ? k : "a";
};

/* Applies one event to a turn. Returns what the rest of the app should know about, if anything. */
/* Puts a small numbered link where the answer used each page. arena.ai leaves a gap there and sends the places apart. */
export function cite(l: any) {
  const from = l.parts.find((p: any) => p.t === "sources"),
    words = l.parts.filter((p: any) => p.t === "text");
  if (!from || from.cited || words.length !== 1) return;
  from.cited = true;
  const at = from.v.flatMap((s: any, n: number) => [...new Set<number>(s.at || [])].map((i) => [i, n + 1, s.url]));
  at.sort((x: any, y: any) => y[0] - x[0] || y[1] - x[1]);
  let t = words[0].v;
  at.forEach(([i, n, url]: any) => i <= t.length && (t = `${t.slice(0, i)}[${n}](<${url}>)${t.slice(i)}`));
  words[0].v = t;
}
export function apply(turn: any, e: any): any {
  const type = String(e?.type || "").toLowerCase();
  if (!type || type === "ping") return null;
  if (type === "meta") {
    const n = e.names || {},
      m = Array.isArray(e.models) ? { a: e.models[0], b: e.models[1] } : e.models || {},
      name = (k: "a" | "b") => str(n[k] ?? m[k]?.name ?? m[k] ?? e["model_name_" + k] ?? "");
    turn.lanes.a.model = name("a") || turn.lanes.a.model;
    if (e.dual && !turn.lanes.b) turn.lanes.b = lane("", true);
    if (turn.lanes.b) turn.lanes.b.model = name("b") || turn.lanes.b.model;
    if (e.modality) turn.modality = e.modality;
    return { meta: e };
  }
  const k = keyOf(e),
    l: Lane = turn.lanes[k] || (turn.lanes[k] = lane(k === "m" ? "" : "", true)),
    msg = str(e.message ?? e.text ?? e.notice ?? e.error ?? e.detail);
  switch (type) {
    case "text":
    case "message":
      l.note = "";
      add(l, str(e.text ?? e.delta ?? e.content));
      return null;
    case "text_replace":
      l.note = "";
      l.parts = l.parts.filter((p) => p.t !== "text");
      add(l, str(e.text));
      return null;
    case "reasoning":
      add(l, str(e.text ?? e.delta ?? e.reasoning), "think");
      return null;
    case "source": {
      const p = l.parts.find((x) => x.t === "sources") || (l.parts.push({ t: "sources", v: [] }), last(l)!);
      (Array.isArray(e.sources) ? e.sources : [e.source ?? e.data ?? e]).forEach((s: any) => {
        const url = String(s?.url ?? s?.href ?? "");
        if (!/^https?:/.test(url)) return;
        const same = p.v.find((x: any) => x.url === url);
        if (same) same.at = [...(same.at || []), ...(s.at || [])];
        else p.v = [...p.v, { url, title: str(s.title) || new URL(url).host, at: s.at }];
      });
      return null;
    }
    case "media":
      (Array.isArray(e.media) ? e.media : [e.media ?? e.data ?? e]).forEach((x: any) => {
        const p = media(x);
        if (p) l.parts.push(p);
      });
      return null;
    case "tool_call":
      l.parts.push(step(e));
      return null;
    case "tool_progress":
    case "tool_result": {
      const id = e.id ?? e.tool_call_id ?? e.call_id,
        p = [...l.parts]
          .reverse()
          .find((x) => x.t === "tool" && (id ? String(x.id) === String(id) : x.state === "running" && (!e.tool || x.tool === e.tool)));
      if (!p) return type === "tool_result" ? (l.parts.push(step({ ...e, status: e.status || "ok" })), null) : null;
      const out = str(e.output ?? e.result ?? e.text ?? e.message);
      if (out) p.out = said(out).slice(-6000);
      if (type === "tool_result")
        p.state = e.ok === false || loose(out)?.exit_code > 0 || /err|fail|denied/i.test(String(e.status || "")) ? "failed" : "done";
      return null;
    }
    case "sandbox":
    case "sandbox_done":
    case "webdev": {
      const s = step({ ...e, status: type === "sandbox_done" ? (e.ok === false ? "error" : "done") : e.status }),
        same = [...l.parts]
          .reverse()
          .find((p) => p.t === "tool" && p.state === "running" && (s.id ? p.id === s.id : p.name === s.name && p.arg === s.arg));
      // The end of a step says only that it ended, not what it was.
      if (same)
        Object.assign(same, type === "sandbox_done" ? { state: s.state, out: s.out || same.out } : { ...s, arg: s.arg || same.arg });
      else l.parts.push(s);
      link(l, e.url, str(e.title));
      return null;
    }
    case "file_preview":
      if (e.html && e.path) l.parts.push({ t: "page", path: String(e.path) });
      return { files: true };
    case "files":
    case "files_written":
      if (e.saved !== false) files(l, e.files ?? e.data ?? e.paths);
      return { files: true };
    case "preview": {
      const p = e.preview && typeof e.preview === "object" ? e.preview : e;
      link(l, p.url ?? p.preview_url, str(p.title));
      return null;
    }
    case "todos":
      turn.todos = todosOf(e.items);
      return null;
    case "notice":
    case "agent":
    case "round": {
      const v = type === "agent" ? str(e.message ?? e.stage) : msg;
      if (v && !l.parts.some((p) => p.t === "notice" && p.v === v))
        l.parts.push({ t: "notice", v, ...(type === "agent" && { stage: true }) });
      return null;
    }
    case "auto_retry":
      ["a", "b"].forEach((x) => turn.lanes[x] && cutEnd(turn.lanes[x], Number(e.dropped?.[x]) || 0));
      l.note = `The answer was cut off. Trying again (${e.attempt || 1} of ${e.max || 2}).`;
      return null;
    case "error": {
      const wait = Number(e.wait) || 0;
      if (e.code === "rate_limit") turn.error = { limit: true, said: msg, ...(e.own && wait > 0 && { until: Date.now() + wait * 1000 }) };
      else if (["a", "b", "m"].includes(e.model ?? e.lane ?? e.ui_lane)) l.errors.push(msg);
      else turn.error = turn.error || { t: "That didn't work", d: msg };
      return { limited: e.code === "rate_limit" && !e.own ? wait : undefined, models: e.code === "model_unavailable" || e.refresh_models };
    }
    case "done":
      Object.values(turn.lanes).forEach(
        (x: any) => (
          (x.live = false),
          (x.note = ""),
          x.parts.forEach((p: Part) => p.t === "tool" && p.state === "running" && (p.state = "done"))
        ),
      );
      if (e.checkpoints) turn.checkpoints = e.checkpoints;
      if (typeof e.msg_index === "number") turn.end = e.msg_index;
      if (e.error && !turn.error) turn.error = { t: "That didn't work", d: str(e.error) };
      turn.live = false;
      return { done: true };
    default:
      return { [type]: e }; // permission, question, challenge, title, usage and friends belong to the app
  }
}

/* A chat saved on disk, as turns. */
const INNER = /^(\[Arena Desktop|Tool results:|Continue the task\.)/;
export function saved(messages: any[], mode: string): any[] {
  const out: any[] = [],
    two = ["battle", "side", "side-by-side", "merge"].includes(mode);
  let t: any = null,
    asks: Part[] = []; // the steps the last answer asked for in its text
  const start = (q: string, m?: any) => {
    t = {
      kind: "real",
      mode,
      ...splitQuote(q),
      att: (m?.attachments || m?.experimental_attachments || []).map((a: any) => ({
        name: a.name ?? a.filename ?? "file",
        url: /^image\//.test(a.contentType ?? a.mediaType ?? "") ? a.url : undefined,
      })),
      lanes: {},
      at: out.length,
    };
    out.push(t);
  };
  messages.forEach((m, i) => {
    const role = String(m?.role || "");
    if (role === "notice") return void out.push({ kind: "divider", q: "", text: str(m.text ?? m.content), lanes: {} });
    if (role === "user") {
      const q = str(m.content ?? m.text);
      if (INNER.test(q) && t) return results(q, asks);
      return start(q, m);
    }
    if (role !== "assistant") return;
    if (!t) start("");
    const fill = (k: string, x: any) => {
      const l: Lane = (t.lanes[k] = t.lanes[k] || lane(x.model || ""));
      add(l, str(x.think), "think");
      const raw = str(x.text),
        steps = x.steps || [];
      // Newer chats note where in the text each step happened, so words and steps go back in their real order.
      let from = 0;
      steps.forEach((s: any) => {
        const upto = Math.min(raw.length, Number(s.at) || 0);
        if (upto > from) add(l, prose(raw.slice(from, (from = upto))));
        l.parts.push(step({ ...s, title: s.name, detail: s.output ?? s.detail }, false));
      });
      const rest = pieces(raw.slice(from));
      l.parts.push(...(steps.length ? rest.filter((p) => p.t !== "tool") : rest));
      if (k === "a") asks = steps.length ? [] : rest.filter((p) => p.t === "tool");
      const plan = l.parts.filter((p) => p.todos).pop();
      if (plan) t.todos = plan.todos;
      (x.media || []).forEach((y: any) => {
        const p = media(y);
        if (p && !raw.includes(p.url.split("?")[0])) l.parts.push(p); // a refreshed chat can hold it in both places
      });
      if (x.sources?.length) (apply(t, { type: "source", model: k, sources: x.sources }), cite(l));
      l.errors.push(...(x.errors || []).map(str));
    };
    const tools = [...(m.tools || []), ...(m.sandbox || [])],
      of = (k: string) => tools.filter((s: any) => (s.lane === "b" || s.model === "b" ? "b" : "a") === k);
    fill("a", {
      model: m.names?.a ?? m.model_name,
      think: m.reasoning,
      text: m.text ?? m.content,
      media: m.media,
      sources: m.sources,
      steps: of("a"),
      errors: m.lane_errors?.a,
    });
    if (m.text_b || (two && "text_b" in m))
      fill("b", {
        model: m.names?.b,
        think: m.reasoning_b,
        text: m.text_b,
        media: m.media_b,
        sources: m.sources_b,
        steps: of("b"),
        errors: m.lane_errors?.b,
      });
    if (m.text_m) fill("m", { model: "", text: m.text_m });
    (m.previews || []).forEach((u: any) => link(t.lanes.a, u, "Site preview"));
    if (m.vote) t.vote = ({ model_a: "a", model_b: "b", tie: "tie", both_bad: "bad" } as any)[m.vote] || m.vote;
    if (m.error) t.error = { t: "That didn't work", d: str(m.error) };
    if (m.checkpoints) t.checkpoints = m.checkpoints;
    t.end = i;
  });
  return out;
}

/* A list of cookies pasted from the browser, sorted by what it is. Nothing leaves this function except counts. */
export function sortCookies(raw: string) {
  const rows = raw.split(/\r?\n/).filter((l) => l.trim()),
    table = rows.some((l) => l.includes("\t")),
    cells = rows.map((l) => (table ? l.split("\t").map((c) => c.trim()) : [l.split("=")[0].trim(), l.includes("=") ? "x" : "", ""])),
    arena = (d: string) => !d || /(^|\.)(arena|lmarena)\.ai$/.test(d.replace(/^\./, "").toLowerCase()),
    pairs = table ? cells : raw.split(/;|\n/).map((p) => [p.split("=")[0].trim(), p.includes("=") ? "x" : "", ""]);
  const list = pairs.filter((c) => c[0] && c[0].toLowerCase() !== "name"),
    key = list.filter((c) => /^arena-auth-prod-v\d+(\.\d+)?$/.test(c[0]) && c[1] && arena(c[2] || ""));
  return {
    all: list.length,
    keep: key.length,
    drop: list.length - key.length,
    early: !key.length && list.some((c) => c[0].endsWith("-code-verifier")),
  };
}
