// Builds the screens into dist/.
// "node build.mjs --kit" builds the same code for the design file, which brings its own React.
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const kit = process.argv.includes("--kit");
const out = kit ? "dist/kit/arena" : "dist/app";
mkdirSync(path.dirname(out), { recursive: true });

const alias = {
  name: "alias",
  setup: (b) =>
    b.onResolve({ filter: /^@\// }, (a) => b.resolve("./" + a.path.slice(2), { kind: a.kind, resolveDir: path.resolve("src") })),
};
const jsxShim =
  "const R=window.React;const mk=(many)=>(t,p,k)=>{const{children:c,...r}=p||{};if(k!==undefined)r.key=k;" +
  "return c===undefined?R.createElement(t,r):many&&Array.isArray(c)?R.createElement(t,r,...c):R.createElement(t,r,c)};" +
  "module.exports={Fragment:R.Fragment,jsx:mk(false),jsxs:mk(true)}";
const hostReact = {
  name: "host-react",
  setup(b) {
    b.onResolve({ filter: /^react(-dom)?(\/(jsx-runtime|client))?$/ }, (a) => ({ path: a.path, namespace: "host" }));
    b.onLoad({ filter: /.*/, namespace: "host" }, ({ path: p }) => ({
      contents: p.includes("jsx") ? jsxShim : `module.exports=window.${p.startsWith("react-dom") ? "ReactDOM" : "React"}`,
    }));
  },
};

await build({
  entryPoints: [kit ? "src/kit.tsx" : "src/main.tsx"],
  outfile: out + ".js",
  bundle: true,
  minify: true,
  format: "iife",
  globalName: kit ? "ArenaKit" : undefined,
  jsx: "automatic",
  target: "chrome120",
  legalComments: "none",
  logLevel: "warning",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: kit ? [alias, hostReact] : [alias],
});
execSync(`npx tailwindcss -i src/app.css -o ${out}.css --minify`, { stdio: ["ignore", "ignore", "inherit"] });
if (!kit) copyFileSync("index.html", "dist/index.html");
console.log("built", out);
