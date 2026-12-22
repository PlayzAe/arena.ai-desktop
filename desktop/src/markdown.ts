import katex from "katex";
import { Marked } from "marked";

/* Models answer in Markdown with maths in it. This reads both into a list of pieces that <Rich> draws.
   A lone "$" is usually money: maths starts right after its "$", ends right before one, and no digit follows. */
const BLOCK = /^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])[ \t]*(?:\n+|$)/,
  INLINE = /^(?:\$\$([^$]+?)\$\$|\\\(([\s\S]+?)\\\)|\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d))/;
const at = (s: string, r: RegExp) => {
  const i = s.search(r);
  return i < 0 ? undefined : i;
};
const reader = new Marked({
  gfm: true,
  breaks: true,
  extensions: [
    {
      name: "mathblock",
      level: "block",
      start: (s: string) => at(s, /\$\$|\\\[/),
      tokenizer(s: string) {
        const m = s.match(BLOCK);
        return m ? { type: "mathblock", raw: m[0], text: (m[1] ?? m[2]).trim() } : undefined;
      },
    },
    {
      name: "math",
      level: "inline",
      start: (s: string) => at(s, /\$|\\\(/),
      tokenizer(s: string) {
        const m = s.match(INLINE);
        return m ? { type: "math", raw: m[0], text: (m[1] ?? m[2] ?? m[3]).trim() } : undefined;
      },
    },
  ],
});
export const read = (text: string): any[] => reader.lexer(text).filter((t) => t.type !== "space");
/* MathML is drawn by the browser itself, so no extra fonts or styles are needed. Broken maths shows as it was written. */
export const math = (tex: string, big = false) =>
  katex.renderToString(tex, { displayMode: big, output: "mathml", throwOnError: false, strict: false });
