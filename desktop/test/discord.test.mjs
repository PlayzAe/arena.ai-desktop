// A pretend Discord on a private pipe: checks what the real one would be told.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
const discord = createRequire(import.meta.url)("../electron/discord.cjs");

test("Discord is greeted, told once, and cleared when it's turned off", async () => {
  const at = process.platform === "win32" ? `\\\\?\\pipe\\arena-test-${process.pid}` : path.join(os.tmpdir(), `arena-test-${process.pid}`);
  const got = [];
  const server = net.createServer((s) => {
    let buf = Buffer.alloc(0);
    s.on("error", () => {});
    s.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 8 && buf.length >= 8 + buf.readUInt32LE(4)) {
        const n = buf.readUInt32LE(4),
          kind = buf.readUInt32LE(0),
          body = JSON.parse(buf.subarray(8, 8 + n));
        buf = buf.subarray(8 + n);
        got.push([kind, body]);
        if (kind === 0) {
          const hi = Buffer.from(JSON.stringify({ cmd: "DISPATCH", evt: "READY" })),
            head = Buffer.alloc(8);
          head.writeUInt32LE(1, 0);
          head.writeUInt32LE(hi.length, 4);
          s.write(Buffer.concat([head, hi]));
        }
      }
    });
  });
  await new Promise((ok) => server.listen(at, ok));
  const until = async (n) => {
    for (let i = 0; i < 100 && got.length < n; i++) await new Promise((ok) => setTimeout(ok, 20));
  };
  const d = discord("123", { at: [at + "-nobody", at] });
  d.show({ details: "Building" });
  await until(2);
  d.show({ details: "Building" });
  assert.deepEqual(got[0], [0, { v: 1, client_id: "123" }]);
  assert.deepEqual([got[1][1].cmd, got[1][1].args.activity], ["SET_ACTIVITY", { details: "Building" }]);
  d.show(null);
  await until(3);
  assert.equal(got[2][1].args.activity, null);
  assert.equal(got.length, 3, "the same news isn't sent twice");
  server.close();
});
test("without an application id nothing is ever contacted", () => {
  discord("", { at: ["/nowhere"] }).show({ details: "x" });
});
