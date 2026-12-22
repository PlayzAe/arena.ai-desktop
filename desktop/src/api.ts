import { useEffect, useState } from "react";
/* Talks to the Python engine on this computer. The engine puts a secret token in the page, and refuses anyone without it. */
const meta = (n: string) =>
  typeof document === "undefined" ? "" : document.querySelector<HTMLMetaElement>(`meta[name="${n}"]`)?.content || "";
const TOKEN = meta("api-token"),
  VIEW = meta("preview-token");
export const LIVE = !!TOKEN; // false when the screens run on sample data

export class ApiError extends Error {
  constructor(
    message: string,
    public status = 0,
    public body: any = null,
  ) {
    super(message);
  }
}
const read = async (r: Response) => {
  const text = await r.text().catch(() => "");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { error: text.slice(0, 300) };
  }
};
const reach = async (path: string, init: RequestInit) => {
  let r: Response;
  try {
    r = await fetch(path, {
      cache: "no-store",
      credentials: "same-origin",
      ...init,
      headers: { "X-Arena-Token": TOKEN, ...(init.headers as any) },
    });
  } catch (e: any) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError("The engine isn't answering. Reload with Ctrl R, or restart the app.");
  }
  if (!r.ok) {
    const b = await read(r);
    throw new ApiError(
      typeof b?.error === "string" ? b.error : b?.error?.message || b?.message || `The engine answered with an error (${r.status}).`,
      r.status,
      b,
    );
  }
  return r;
};
/* Reading is safe to repeat, and arena.ai's page is sometimes busy for a second. */
export const get = async (path: string, tries = 3): Promise<any> => {
  try {
    return await read(await reach(path, {}));
  } catch (e: any) {
    if (e?.status !== 503 || tries < 2) throw e;
    await new Promise((ok) => setTimeout(ok, 1500));
    return get(path, tries - 1);
  }
};
export const post = async (path: string, body: any = {}, method = "POST") =>
  read(await reach(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
export const del = async (path: string) => read(await reach(path, { method: "DELETE" }));
export async function upload(file: File, kind: string, modality: string) {
  const f = new FormData();
  f.append("file", file, file.name);
  f.append("kind", kind);
  f.append("modality", modality);
  return read(await reach("/api/uploads", { method: "POST", body: f }));
}
/* A page a model saved in your folder. The read-only key is part of the address, so its styles and pictures load too. */
export const pageLink = (path: string) =>
  `/preview/${encodeURIComponent(VIEW)}/${path.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/")}`;

/* arena.ai signs its file links for one hour. Shown through the engine, a picture is kept with its chat for good. */
export const mediaLink = (url: string, chat?: string) => {
  const name = /^https:\/\/[^?#]*\/([\w.-]+)\?(?:.*&)?X-Amz-Signature=/.exec(url)?.[1];
  return LIVE && chat && name ? `/chat-media/${encodeURIComponent(VIEW)}/${chat}/${name}` : url;
};

/* Server-sent events: blocks separated by a blank line, each with one or more "data:" lines. */
export function reader(on: (e: any) => void) {
  let rest = "";
  return (chunk: string) => {
    rest = (rest + chunk).replace(/\r\n/g, "\n");
    for (let i; (i = rest.indexOf("\n\n")) >= 0;) {
      const data = rest
        .slice(0, i)
        .split("\n")
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).replace(/^ /, ""))
        .join("\n");
      rest = rest.slice(i + 2);
      if (!data || data === "[DONE]") continue;
      try {
        on(JSON.parse(data));
      } catch {
        /* one damaged event never stops the answer */
      }
    }
  };
}
export async function stream(path: string, on: (e: any) => void, signal?: AbortSignal, body?: any) {
  const r = await reach(
    path,
    body
      ? { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify(body), signal }
      : { signal },
  );
  const src = r.body!.getReader(),
    text = new TextDecoder(),
    take = reader(on);
  for (;;) {
    const { value, done } = await src.read();
    if (done) break;
    take(text.decode(value, { stream: true }));
  }
  take(text.decode() + "\n\n");
}
/* What a page shows, read once and again on demand. */
export function useGet(path: string): [any, () => Promise<void>, (d: any) => void] {
  const [d, setD] = useState<any>(null),
    load = () => get(path).then(setD, (e) => setD((o: any) => o || { error: e.message }));
  useEffect(() => {
    load();
  }, [path]);
  return [d, load, setD];
}
