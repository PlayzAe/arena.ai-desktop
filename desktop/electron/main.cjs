// The window, and the Python engine behind it.
// The engine serves these same screens on 127.0.0.1, so the page talks to it like any website talks to its own server.
// The page itself has no Node and can't open other sites: links go to your browser.
const { app, BrowserWindow, Tray, Menu, dialog, ipcMain, nativeImage, shell } = require("electron");
const { execFile, spawn } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const discord = require("./discord.cjs");

const mac = process.platform === "darwin",
  win32 = process.platform === "win32",
  sample = process.argv.includes("--sample"); // sample data, no engine
const UI = app.isPackaged ? path.join(process.resourcesPath, "ui") : path.join(__dirname, "..", "dist");
const SAVED = path.join(app.getPath("userData"), "ui.json");
const NAME = "Arena Desktop",
  portable = process.env.PORTABLE_EXECUTABLE_FILE, // the one-file Windows copy unpacks itself first; this is the file you clicked
  me = portable || process.env.APPIMAGE || process.execPath,
  installed = app.isPackaged && win32 && !portable && fs.existsSync(path.join(path.dirname(process.execPath), `Uninstall ${NAME}.exe`)),
  updates = !app.isPackaged ? "" : installed ? "setup" : process.env.APPIMAGE ? "appimage" : "none"; // see arena/updater.py
app.setAppUserModelId("com.playzae.arenadesktop");
let win = null,
  tray = null,
  engine = null,
  home = "",
  quitting = false,
  leaving = false,
  keepRunning = false;

/* ---------- The engine ---------- */
function engineCommand() {
  if (app.isPackaged) return [path.join(process.resourcesPath, "engine", win32 ? "arena-engine.exe" : "arena-engine"), ["--engine"], process.resourcesPath];
  const root = path.join(__dirname, "..", ".."),
    own = path.join(root, ".venv", win32 ? "Scripts/python.exe" : "bin/python");
  return [process.env.ARENA_PYTHON || (fs.existsSync(own) ? own : win32 ? "python" : "python3"), ["arena-cli.py", "--engine"], root];
}
const freePort = () =>
  new Promise((done, fail) => {
    const s = net.createServer().once("error", fail);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => done(port));
    });
  });
async function startEngine() {
  const port = await freePort(),
    [file, args, cwd] = engineCommand(),
    url = `http://127.0.0.1:${port}/`;
  let tail = "",
    gone = null;
  engine = spawn(file, args, { cwd, windowsHide: true, stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, ARENA_PORT: String(port), ARENA_PARENT_PID: String(process.pid), ARENA_UI_DIR: UI, ARENA_UPDATE_KIND: updates, PYTHONUTF8: "1" } });
  engine.stderr.on("data", (d) => (tail = (tail + d).slice(-1500)));
  engine.on("error", (e) => (gone = e.message));
  engine.on("exit", (code) => {
    gone = gone || `The engine stopped (code ${code}). ${tail.trim().split("\n").pop() || ""}`;
    engine = null;
    if (home && !quitting) broken(gone);
  });
  for (const end = Date.now() + 60000; Date.now() < end; ) {
    if (gone) throw new Error(gone);
    try {
      if ((await fetch(url)).ok) return url;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("The engine didn't answer within a minute.");
}
const local = (query) => win && win.loadFile(path.join(UI, "index.html"), { query });
function broken(why) {
  home = "";
  local({ view: "Broken", why: String(why).slice(0, 400) });
}
async function connect() {
  local({ view: "Starting" });
  try {
    home = await startEngine();
    if (win) await win.loadURL(home);
    // The loading screen must not be a page you can go back to.
    win?.webContents.navigationHistory.clear();
  } catch (e) {
    broken(e.message);
  }
}

/* ---------- The window ---------- */
function open() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 480,
    show: false,
    backgroundColor: "#121210",
    icon: path.join(__dirname, "icon.png"),
    frame: mac,
    titleBarStyle: mac ? "hiddenInset" : "default",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true },
  });
  win.once("ready-to-show", () => {
    if (!process.argv.includes("--background")) win.show();
  });
  win.on("close", (e) => {
    if (!quitting && keepRunning && tray) {
      e.preventDefault();
      win.hide();
    }
  });
  win.on("closed", () => (win = null));
  // A site a model built opens in its own plain window. Everything else goes to your browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    const own = home && url.startsWith(home + "preview/"),
      site = /^https:\/\/[\w-]+\.arena\.site\//.test(url);
    if (own || site) return { action: "allow", overrideBrowserWindowOptions: { width: 1100, height: 800, frame: true, autoHideMenuBar: true, webPreferences: { preload: undefined, sandbox: true, contextIsolation: true, nodeIntegration: false } } };
    if (/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1):\d+/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!home || !url.startsWith(home)) e.preventDefault();
  });
  if (sample) local({ screen: "launch" });
  else connect();
}
const show = () => {
  if (!win) return open();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
};
function setTray(on) {
  keepRunning = !!on;
  if (!on) {
    tray?.destroy();
    tray = null;
  } else if (!tray) {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, "icon.png")).resize({ width: 18, height: 18 }));
    tray.setToolTip("Arena Desktop");
    tray.setContextMenu(Menu.buildFromTemplate([{ label: "Open Arena Desktop", click: show }, { type: "separator" }, { label: "Quit", click: () => app.quit() }]));
    tray.on("click", show);
  }
}

/* ---------- Removing the app ---------- */
// "Uninstall" in Windows opens this. The same screens as the installer; the uninstaller then does the work, quietly.
let remover = null;
function openRemover() {
  if (remover) return remover.focus();
  remover = new BrowserWindow({
    width: 536,
    height: 519,
    minWidth: 356,
    minHeight: 440,
    backgroundColor: "#121210",
    icon: path.join(__dirname, "icon.png"),
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#121210", symbolColor: "#f1efe9", height: 34 },
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  remover.on("closed", () => (remover = null));
  remover.loadFile(path.join(UI, "index.html"), { query: { view: "Installer", kind: "uninstall" } });
}
let began = 0;
ipcMain.handle("remover", (e, what, x) => {
  if (!remover || e.sender !== remover.webContents) return null;
  if (what === "state") {
    let ui = {};
    try {
      ui = JSON.parse(fs.readFileSync(SAVED, "utf8"));
    } catch {
      /* never opened */
    }
    return { kind: "uninstall", version: app.getVersion(), have: app.getVersion(), look: { logo: ui.logo, theme: ui.prefs?.theme, accent: ui.prefs?.accent } };
  }
  if (what === "paint") return void remover.setTitleBarOverlay({ color: x[0], symbolColor: x[1], height: 34 });
  if (what === "start") {
    if (!installed) return { error: "This copy wasn't installed. Delete its file to remove it." };
    began = Date.now();
    // It waits for us to close, because Windows won't delete a program that is running.
    spawn(path.join(path.dirname(process.execPath), `Uninstall ${NAME}.exe`), ["/S", ...(x?.keep === false ? ["--purge"] : [])], { detached: true, stdio: "ignore" }).unref();
    setTimeout(() => app.quit(), 1600);
  }
  if (what === "progress") return installed ? { pct: Math.min(95, (Date.now() - began) / 17) } : { pct: 0, error: "This copy wasn't installed. Delete its file to remove it." };
  if (what === "close") remover.close();
  return null;
});

/* ---------- What the page may ask for ---------- */
const mine = (e) => win && e.sender === win.webContents;
ipcMain.on("window", (e, what) => {
  if (!mine(e)) return;
  if (what === "minimise") win.minimize();
  if (what === "maximise") win.isMaximized() ? win.unmaximize() : win.maximize();
  if (what === "close") win.close();
  if (what === "quit") {
    leaving = true; // an update is about to replace every file
    app.quit();
  }
  if (what === "retry" && !home) connect();
});
/* Your desktop, Start menu and pinned shortcuts wear the same logo and colour. Windows remembers an icon by its
   file name, so each look gets a file of its own. */
let look = null; // the .ico the program file itself should wear once the app is closed
function dress(image, plain) {
  if (!installed) return;
  const dir = path.join(app.getPath("userData"), "icons"),
    sizes = [16, 24, 32, 48, 64, 128, 256],
    pngs = sizes.map((s) => image.resize({ width: s, height: s, quality: "best" }).toPNG()),
    file = path.join(dir, `${require("node:crypto").createHash("sha1").update(pngs.at(-1)).digest("hex").slice(0, 12)}.ico`),
    head = Buffer.alloc(6 + 16 * sizes.length); // an .ico is a small table, then one PNG for each size
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  pngs.reduce((at, png, n) => {
    const row = 6 + 16 * n;
    head.set([sizes[n] % 256, sizes[n] % 256, 0, 0, 1, 0, 32, 0], row); // 256 is written as 0
    head.writeUInt32LE(png.length, row + 8);
    head.writeUInt32LE(at, row + 12);
    return at + png.length;
  }, head.length);
  look = plain && !fs.existsSync(path.join(dir, "worn.txt")) ? null : file; // it comes with the standard logo already
  try {
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.concat([head, ...pngs]));
    const roaming = app.getPath("appData");
    for (const link of [
      path.join(app.getPath("desktop"), `${NAME}.lnk`),
      path.join(roaming, "Microsoft/Windows/Start Menu/Programs", `${NAME}.lnk`),
      path.join(roaming, "Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar", `${NAME}.lnk`),
    ]) {
      if (!fs.existsSync(link)) continue;
      const now = shell.readShortcutLink(link);
      if (now.target.toLowerCase() === process.execPath.toLowerCase() && now.icon !== file) shell.writeShortcutLink(link, "update", { ...now, icon: file, iconIndex: 0 });
    }
    for (const old of fs.readdirSync(dir)) if (old.endsWith(".ico") && path.join(dir, old) !== file) fs.rmSync(path.join(dir, old), { force: true });
  } catch {
    /* a locked shortcut keeps its old icon until the next change */
  }
}
/* The program file can't change while it runs, so a small helper does it right after the app closes. */
function wear() {
  if (!look) return;
  const note = path.join(path.dirname(look), "worn.txt");
  try {
    if (fs.readFileSync(note, "utf8") === `${look}|${fs.statSync(process.execPath).size}`) return;
  } catch {
    /* never done yet */
  }
  spawn(engineCommand()[0], ["--wear", process.execPath, look, note, String(process.pid)], { detached: true, stdio: "ignore", windowsHide: true }).unref();
}
// The page draws its logo in the chosen colour and hands over a PNG. This changes the taskbar and tray icon.
ipcMain.on("icon", (e, png, plain) => {
  if (!mine(e) || mac || typeof png !== "string" || !png.startsWith("data:image/png;base64,") || png.length > 400_000) return;
  const image = nativeImage.createFromDataURL(png);
  if (image.isEmpty()) return;
  win.setIcon(image);
  tray?.setImage(image.resize({ width: 18, height: 18 }));
  dress(image, !!plain);
});
// Looks, layout and folders are kept here, because the engine's address changes on every start.
ipcMain.on("ui-load", (e) => {
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(SAVED, "utf8"));
  } catch {
    /* the first start */
  }
  // Windows has the last word on opening at sign-in: the installer and Task Manager change it too.
  if (startsAtLogin() !== null) saved.prefs = { ...saved.prefs, login: startsAtLogin() };
  e.returnValue = JSON.stringify(saved);
});
ipcMain.on("ui-save", (e, text) => {
  if (!mine(e) || typeof text !== "string" || text.length > 500_000) return;
  try {
    fs.writeFileSync(SAVED + ".new", text);
    fs.renameSync(SAVED + ".new", SAVED);
  } catch {
    /* the next change tries again */
  }
});
// Your Discord profile. The id only names the app, so it is public. Empty means the feature is off.
const { discordAppId = "" } = require("../package.json"),
  status = discord(discordAppId),
  since = Date.now();
ipcMain.on("activity", (e, a) => {
  if (!mine(e)) return;
  const line = (x) => (typeof x === "string" && x.trim().length > 1 ? x.trim().slice(0, 120) : undefined);
  status.show(
    a && {
      details: line(a.details),
      state: line(a.state),
      timestamps: { start: since },
      // The pictures in desktop/discord/, uploaded on Discord's developer page under these same names.
      assets: { large_image: ["peak", "stencil", "gate", "overlap", "ring"].includes(a.logo) ? a.logo : "logo", large_text: "Arena Desktop" },
      buttons: [{ label: "Get Arena Desktop", url: "https://github.com/PlayzAe/arena.ai-desktop" }],
    },
  );
});
function startsAtLogin() {
  if (!app.isPackaged || process.platform === "linux") return null;
  if (mac) return app.getLoginItemSettings().openAtLogin;
  return app.getLoginItemSettings({ path: me, args: ["--background"] }).launchItems.some((x) => x.name === NAME && x.enabled);
}
ipcMain.on("life", (e, { login, background }) => {
  if (!mine(e)) return;
  setTray(background);
  if (startsAtLogin() !== null && startsAtLogin() !== !!login) app.setLoginItemSettings({ openAtLogin: !!login, name: NAME, path: me, args: ["--background"] });
});
// "Open in Arena Desktop", from right-clicking a folder.
let wanted = null;
const folderIn = (argv) => {
  const at = argv.find((x) => x.startsWith("--folder="))?.slice(9).replace(/"+$/, "");
  try {
    return at && fs.statSync(at).isDirectory() ? path.resolve(at) : null;
  } catch {
    return null;
  }
};
ipcMain.on("folder-ready", (e) => {
  if (!mine(e) || !wanted) return;
  win.webContents.send("folder", wanted);
  wanted = null;
});
// How busy this PC is. Graphics numbers come from the NVIDIA driver's own tool, when there is one.
let ticks = null,
  card = null,
  asked = 0,
  noCard = false;
const askCard = () => {
  if (noCard || Date.now() - asked < 3000) return;
  asked = Date.now();
  execFile("nvidia-smi", ["--query-gpu=name,utilization.gpu,memory.used,memory.total", "--format=csv,noheader,nounits"], { windowsHide: true, timeout: 4000 }, (e, out) => {
    if (e) return void (noCard = e.code === "ENOENT");
    const [name, use, got, all] = out.split("\n")[0].split(",").map((x) => x.trim());
    card = { name, use: +use || 0, got: +got / 1024, all: +all / 1024 };
  });
};
ipcMain.handle("machine", (e) => {
  if (!mine(e)) return null;
  askCard();
  const now = os.cpus().reduce((n, c) => ({ idle: n.idle + c.times.idle, all: n.all + Object.values(c.times).reduce((a, b) => a + b) }), { idle: 0, all: 0 }),
    cpu = ticks && now.all > ticks.all ? 100 - (100 * (now.idle - ticks.idle)) / (now.all - ticks.all) : 0,
    all = os.totalmem() / 2 ** 30;
  ticks = now;
  return { cpu, threads: os.cpus().length, got: all - os.freemem() / 2 ** 30, all, card };
});
ipcMain.handle("pick-folder", async (e) => {
  if (!mine(e)) return null;
  const r = await dialog.showOpenDialog(win, { title: "Choose a folder", properties: ["openDirectory", "createDirectory"] });
  return r.canceled ? null : r.filePaths[0];
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  wanted = folderIn(process.argv);
  app.on("second-instance", (_e, argv) => {
    if (argv.includes("--uninstall")) return openRemover();
    show();
    const at = folderIn(argv);
    if (at && home) win.webContents.send("folder", at);
    else wanted = at || wanted;
  });
  app.whenReady().then(process.argv.includes("--uninstall") ? openRemover : open);
  // Version 1.9 can't delete itself while it hands over to the 2.0 installer, so its file is cleared here.
  if (installed) fs.rm(path.join(path.dirname(process.execPath), "Arena-Desktop.exe"), { force: true }, () => {});
  app.on("activate", show);
  app.on("before-quit", () => (quitting = true));
  app.on("window-all-closed", () => app.quit());
  // The engine watches for this process and closes its own helpers; this is only the backstop.
  app.on("quit", () => {
    engine?.kill();
    if (!leaving) wear();
  });
}
