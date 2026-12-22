import React, { useMemo, useState } from "react";
import { Button, cn, Code, Icon, IconButton, useApp } from "./ui";
import { accentOf } from "./themes";
import TYPES from "./file-icons.json";

/* ---------- The files a chat works on, as a folder tree with a mark for each kind of file ---------- */
const KIND: any = {
  ts: "typescript",
  tsx: "react",
  jsx: "react",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  css: "css",
  html: "html5",
  py: "python",
  md: "markdown",
  json: "json",
  yml: "yaml",
  yaml: "yaml",
  sh: "gnubash",
  rs: "rust",
  go: "go",
  svg: "svg",
  db: "sqlite",
  sql: "sqlite",
};
const NAMED: any = {
  "package.json": "npm",
  "package-lock.json": "npm",
  "vite.config.ts": "vite",
  "vite.config.js": "vite",
  "tsconfig.json": "typescript",
  ".gitignore": "git",
  ".gitattributes": "git",
  dockerfile: "docker",
};
export function FileIcon({ name, size = 15 }: any) {
  const { s } = useApp(),
    low = name.toLowerCase(),
    t = (TYPES as any)[NAMED[low] || KIND[low.split(".").pop() || ""]];
  if (!t) return <Icon name={/\.(png|jpe?g|webp|gif)$/.test(low) ? "image" : "file"} size={size} className="text-mute" />;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} className="shrink-0 text-mute">
      {/* Brand colours are nudged when a theme's background would swallow them. */}
      <path d={t[0]} fill={t[1] ? accentOf(s.prefs.theme, t[1]) : "currentColor"} />
    </svg>
  );
}

type Node = { name: string; path: string; kids?: Node[]; add?: number; cut?: number };
/* "src/utils/cn.ts" and friends become folders with files in them, folders first. */
export function treeOf(files: any[]): Node[] {
  const top: Node = { name: "", path: "", kids: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let at = top;
    parts.forEach((name: string, i: number) => {
      const path = parts.slice(0, i + 1).join("/");
      let next = at.kids!.find((k) => k.name === name && !!k.kids === i < parts.length - 1);
      if (!next) at.kids!.push((next = i < parts.length - 1 ? { name, path, kids: [] } : { ...f, name, path }));
      at = next!;
    });
  }
  const sort = (n: Node): Node[] =>
    n
      .kids!.sort((a, b) => (a.kids ? 0 : 1) - (b.kids ? 0 : 1) || a.name.localeCompare(b.name))
      .map((k) => (k.kids ? { ...k, kids: sort(k) } : k));
  return sort(top);
}

function Branch({ n, deep, shut, flip, on, pick }: any) {
  const folder = !!n.kids,
    open = folder && !shut[n.path];
  return (
    <li>
      <button
        type="button"
        aria-expanded={folder ? open : undefined}
        aria-current={on === n.path || undefined}
        onClick={() => (folder ? flip(n.path) : pick(n))}
        style={{ paddingLeft: 8 + deep * 16 }}
        className={cn(
          "relative flex h-[30px] w-full cursor-pointer items-center gap-2 rounded-md pr-2 text-left",
          on === n.path ? "bg-s3 text-ink" : "text-soft hover:bg-s2 hover:text-ink",
        )}
      >
        {Array.from({ length: deep }, (_, i) => (
          <span key={i} aria-hidden="true" className="absolute inset-y-0 w-px bg-line-subtle" style={{ left: 15 + i * 16 }} />
        ))}
        {folder ? <Icon name={open ? "folder-open" : "folder"} size={16} className="text-mute" /> : <FileIcon name={n.name} />}
        <span className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{n.name}</span>
        {!folder && n.add + n.cut > 0 && (
          <span className="shrink-0 font-mono text-[11px]">
            {n.add ? <span className="text-laurel">+{n.add}</span> : null} {n.cut ? <span className="text-ember">−{n.cut}</span> : null}
          </span>
        )}
      </button>
      {open && (
        <ul>
          {n.kids.map((k: Node) => (
            <Branch key={k.path} {...{ n: k, deep: deep + 1, shut, flip, on, pick }} />
          ))}
        </ul>
      )}
    </li>
  );
}
export function FileTree({ files, onOpen }: any) {
  const [shut, setShut] = useState<any>({}),
    [only, setOnly] = useState(false),
    [on, setOn] = useState<any>(null),
    changed = files.filter((f: any) => f.add || f.cut).length,
    list = only ? files.filter((f: any) => f.add || f.cut) : files,
    tree = useMemo(() => treeOf(list), [list.length, files]),
    folders = useMemo(
      () =>
        files.flatMap((f: any) =>
          f.path
            .split("/")
            .slice(0, -1)
            .map((_: any, i: number) =>
              f.path
                .split("/")
                .slice(0, i + 1)
                .join("/"),
            ),
        ),
      [files],
    ),
    all = folders.length > 0 && folders.every((f: string) => shut[f]);
  const pick = (n: any) => {
    setOn(n);
    if (n.add || n.cut) onOpen?.(n);
  };
  return (
    <div className="flex min-h-full flex-col gap-2">
      <div className="flex h-8 items-center gap-1">
        <span className="flex-1 truncate pl-2 text-[12px] text-mute">
          {files.length} files{changed ? `, ${changed} changed` : ""}
        </span>
        {changed > 0 && changed < files.length && (
          <Button size="sm" kind="quiet" aria-pressed={only} onClick={() => setOnly(!only)}>
            {only ? "Show all" : "Only changed"}
          </Button>
        )}
        {folders.length > 0 && (
          <IconButton
            icon={all ? "chevron-down" : "chevron-right"}
            size={14}
            label={all ? "Open every folder" : "Close every folder"}
            className="size-7"
            onClick={() => setShut(all ? {} : Object.fromEntries(folders.map((f: string) => [f, true])))}
          />
        )}
      </div>
      <ul aria-label="Files">
        {tree.map((n) => (
          <Branch key={n.path} {...{ n, deep: 0, shut, flip: (p: string) => setShut({ ...shut, [p]: !shut[p] }), on: on?.path, pick }} />
        ))}
      </ul>
      {on?.text && <Code lang={on.name} code={on.text} />}
    </div>
  );
}
