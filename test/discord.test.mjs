import assert from "node:assert/strict";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { DiscordClient, encodeFrame, ipcPaths } from "../plugins/discord-presence/lib/discord.mjs";
import { until } from "./helpers.mjs";

let count = 0;
const pipe = () => {
  const name = `winc-presence-test-${process.pid}-${count++}`;
  return process.platform === "win32" ? `\\\\?\\pipe\\${name}` : path.join(os.tmpdir(), name);
};

/** A fake Discord that records the frames it receives and answers through onFrame. */
async function fakeDiscord(t, address, onFrame) {
  const frames = [];
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    let buffer = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 8 && buffer.length >= 8 + buffer.readInt32LE(4)) {
        const end = 8 + buffer.readInt32LE(4);
        const frame = { op: buffer.readInt32LE(0), data: JSON.parse(buffer.toString("utf8", 8, end)) };
        buffer = buffer.subarray(end);
        frames.push(frame);
        onFrame(frame, socket);
      }
    });
  });
  await new Promise((resolve) => server.listen(address, resolve));
  const close = () => {
    for (const socket of sockets) socket.destroy();
    return new Promise((resolve) => server.close(resolve));
  };
  t.after(close);
  return { frames, sockets, close };
}

const accept = ({ op }, socket) => {
  if (op === 0) socket.write(encodeFrame(1, { cmd: "DISPATCH", evt: "READY" }));
};

function client(t, options) {
  const statuses = [];
  const discord = new DiscordClient({ retryMs: 20, windowMs: 400, minorMs: 100, settleMs: 10, onStatus: (s) => statuses.push(s), ...options });
  t.after(() => discord.stop());
  return { discord, statuses };
}

const activities = (fake) => fake.frames.filter((f) => f.data.cmd === "SET_ACTIVITY").map((f) => f.data.args.activity);

test("sends the status after connecting, and only the last of quick changes", async (t) => {
  const address = pipe();
  const fake = await fakeDiscord(t, address, accept);
  const { discord, statuses } = client(t, { paths: [pipe(), address] });
  discord.setActivity({ details: "first" });
  discord.start("1");
  await until(() => activities(fake).length === 1);
  assert.deepEqual(fake.frames[0], { op: 0, data: { v: 1, client_id: "1" } });
  for (const details of ["b", "c", "last"]) discord.setActivity({ details });
  await until(() => activities(fake).length === 2);
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(activities(fake), [{ details: "first" }, { details: "last" }]);
  assert.deepEqual(statuses, ["connecting", "connected"]);
});

test("a file switch overtakes a waiting caret move", async (t) => {
  const address = pipe();
  const fake = await fakeDiscord(t, address, accept);
  const { discord } = client(t, { paths: [address], windowMs: 60_000, minorMs: 60_000 });
  discord.setActivity({ details: "a" });
  discord.start("1");
  await until(() => activities(fake).length === 1);
  discord.setActivity({ details: "a:2" }, { minor: true });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(activities(fake).length, 1);
  discord.setActivity({ details: "b" });
  discord.setActivity({ details: "b:1" }, { minor: true });
  await until(() => activities(fake).length === 2);
  assert.deepEqual(activities(fake).at(-1), { details: "b:1" });
});

test("caret moves leave one update free, and the limit is never exceeded", async (t) => {
  const address = pipe();
  const fake = await fakeDiscord(t, address, accept);
  const { discord } = client(t, { paths: [address], windowMs: 60_000, minorMs: 0 });
  discord.start("1");
  await until(() => activities(fake).length === 1);
  // 前三次游標移動依序消耗第 2 至第 4 個更新額度，以同步條件等待 IPC 送達，避免依賴固定延遲
  for (let i = 0; i < 3; i++) {
    discord.setActivity({ details: `caret ${i}` }, { minor: true });
    await until(() => activities(fake).length === i + 2);
  }
  // 後續游標移動必須保留最後一個更新額度給高優先級切換
  for (let i = 3; i < 6; i++) discord.setActivity({ details: `caret ${i}` }, { minor: true });
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(activities(fake).length, 4);
  discord.setActivity({ details: "switched" });
  await until(() => activities(fake).length === 5);
  assert.deepEqual(activities(fake).at(-1), { details: "switched" });
  // 同視窗內的第 6 次更新不得突破頻率上限
  discord.setActivity({ details: "switched again" });
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(activities(fake).length, 5);
});

test("connects and sends the status again when Discord starts late or restarts", async (t) => {
  const address = pipe();
  const { discord, statuses } = client(t, { paths: [address] });
  discord.setActivity({ details: "x" });
  discord.start("1");
  await until(() => statuses.includes("offline"));
  const first = await fakeDiscord(t, address, accept);
  await until(() => activities(first).length === 1);
  await first.close();
  const second = await fakeDiscord(t, address, accept);
  await until(() => activities(second).length === 1);
});

test("does not retry a wrong ID, and reconnects after it changes", async (t) => {
  const address = pipe();
  const fake = await fakeDiscord(t, address, (frame, socket) => {
    if (frame.op === 0 && frame.data.client_id === "bad") socket.write(encodeFrame(2, { code: 4000, message: "Invalid Client ID" }));
    else accept(frame, socket);
  });
  const { discord, statuses } = client(t, { paths: [address] });
  discord.start("bad");
  await until(() => statuses.includes("rejected"));
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(fake.frames.length, 1);
  discord.start("good");
  await until(() => statuses.at(-1) === "connected");
});

test("answers a ping", async (t) => {
  const address = pipe();
  const fake = await fakeDiscord(t, address, (frame, socket) => {
    if (frame.op === 0) socket.write(encodeFrame(3, { n: 7 }));
  });
  const { discord } = client(t, { paths: [address] });
  discord.start("1");
  await until(() => fake.frames.some((f) => f.op === 4 && f.data.n === 7));
});

test("IPC paths of each system", () => {
  assert.equal(ipcPaths("win32", {})[0], "\\\\?\\pipe\\discord-ipc-0");
  assert.equal(ipcPaths("darwin", { TMPDIR: "/t" })[0], "/t/discord-ipc-0");
  assert.ok(ipcPaths("linux", { XDG_RUNTIME_DIR: "/r" }).includes("/r/app/com.discordapp.Discord/discord-ipc-0"));
});
