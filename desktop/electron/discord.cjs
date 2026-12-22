// Shows what you're doing in Arena Desktop on your Discord profile.
// It talks to the Discord app on this computer and to nothing else: no server, no key, no sign-in.
// Messages are a kind (4 bytes), a length (4 bytes) and JSON: https://discord.com/developers/docs/topics/rpc
const net = require("node:net");
const path = require("node:path");

const places = () => {
  const n = [...Array(10).keys()].map((i) => `discord-ipc-${i}`);
  if (process.platform === "win32") return n.map((x) => `\\\\?\\pipe\\${x}`);
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || "/tmp";
  return ["", "app/com.discordapp.Discord", "snap.discord"].flatMap((d) => n.map((x) => path.join(base, d, x)));
};
const pack = (kind, data) => {
  const body = Buffer.from(JSON.stringify(data)),
    head = Buffer.alloc(8);
  head.writeUInt32LE(kind, 0);
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
};

module.exports = function discord(appId, { at = places(), retry = 20000 } = {}) {
  let link = null,
    ready = false,
    on = false,
    want = null,
    sent = "",
    timer = null,
    last = 0;
  // Discord takes one change every few seconds, so only the newest one goes out.
  const tell = () => {
    clearTimeout(timer);
    if (!ready) return;
    const now = JSON.stringify(want);
    if (now === sent) return;
    const wait = last + 4000 - Date.now();
    if (wait > 0 && want) return void (timer = setTimeout(tell, wait));
    last = Date.now();
    sent = now;
    link.write(pack(1, { cmd: "SET_ACTIVITY", args: { pid: process.pid, activity: want }, nonce: String(last) }));
  };
  const drop = () => {
    ready = false;
    sent = "";
    link?.destroy();
    link = null;
  };
  const reach = (i = 0) => {
    if (!on || link) return;
    // Discord isn't open, or was closed: look again later, quietly.
    if (i >= at.length) return void setTimeout(reach, retry).unref();
    const s = net.connect(at[i]);
    let buf = Buffer.alloc(0),
      in_ = false;
    s.on("connect", () => {
      in_ = true;
      link = s;
      s.write(pack(0, { v: 1, client_id: appId }));
    });
    s.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 8 && buf.length >= 8 + buf.readUInt32LE(4)) {
        const kind = buf.readUInt32LE(0),
          body = buf.subarray(8, 8 + buf.readUInt32LE(4));
        buf = buf.subarray(8 + body.length);
        if (kind === 3) s.write(pack(4, JSON.parse(body)));
        if (kind === 2) return s.destroy();
        if (kind === 1 && !ready && body.includes('"READY"')) {
          ready = true;
          tell();
        }
      }
    });
    s.on("error", () => {});
    s.on("close", () => {
      if (link === s) drop();
      if (in_) setTimeout(reach, retry).unref();
      else reach(i + 1);
    });
  };
  return {
    show(activity) {
      want = activity;
      if (!appId) return;
      if (!activity) {
        on = false;
        if (ready) {
          last = 0;
          tell();
          link?.end();
        } else drop();
        return;
      }
      if (!on) {
        on = true;
        reach();
      }
      tell();
    },
  };
};
