import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { encodeFrame } from "../plugins/discord-presence/lib/discord.mjs";
import { createFrameParser, encodeMessage } from "../plugins/discord-presence/lib/winc.mjs";
import { settingsWith, until } from "./helpers.mjs";

const inPlugin = (file) => fileURLToPath(new URL(`../plugins/discord-presence/${file}`, import.meta.url));
const program = inPlugin(`.winc-bin/winc-discord-presence${process.platform === "win32" ? ".exe" : ""}`);
const GIT = { "rev-parse": "/work/cpu\n", "symbolic-ref": "main\n", remote: "origin\tgit@github.com:me/cpu.git (fetch)\n" };

/** Starts the plugin between a fake Winc and a fake Discord. */
async function start(t, command, settings = {}) {
  const folder = mkdtempSync(path.join(os.tmpdir(), "winc-presence-"));
  const address = process.platform === "win32" ? `\\\\?\\pipe\\${path.basename(folder)}` : path.join(folder, "ipc");
  const state = path.join(folder, "state.json");
  const world = { received: [], texts: [], pick: "", errors: "" };

  const server = net.createServer((socket) => {
    socket.on("error", () => {});
    let buffer = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 8 && buffer.length >= 8 + buffer.readInt32LE(4)) {
        const end = 8 + buffer.readInt32LE(4);
        const data = JSON.parse(buffer.toString("utf8", 8, end));
        buffer = buffer.subarray(end);
        world.received.push(data);
        if (data.client_id) socket.write(encodeFrame(1, { evt: "READY", data: { user: { id: "42" } } }));
      }
    });
  });
  await new Promise((resolve) => server.listen(address, resolve));

  const child = spawn(command[0], command.slice(1), {
    env: { ...process.env, DISCORD_IPC_PATH: address, DISCORD_PRESENCE_STATE: state },
    timeout: 20_000,
  });
  const closed = once(child, "close");
  t.after(() => {
    child.kill();
    server.close();
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const answer = ({ method, params }) => {
    if (method === "winc/run") return { code: 0, stdout: GIT[params.argv[1]] };
    if (method === "winc/showPick") return { index: params.items.findIndex(({ label }) => label === world.pick) };
  };
  child.stderr.on("data", (chunk) => (world.errors += chunk));
  child.stdout.on(
    "data",
    createFrameParser((message) => {
      if (message.method === "winc/setStatus") world.texts.push(message.params.text);
      if (message.id === undefined) return;
      const result = answer(message);
      child.stdin.write(encodeMessage({ jsonrpc: "2.0", id: message.id, ...(result ? { result } : { error: { code: -32601, message: "not supported" } }) }));
    }),
  );
  const send = (method, params) => child.stdin.write(encodeMessage({ jsonrpc: "2.0", method: `winc/${method}`, params }));
  send("initialize", { locale: "en-US", settings: settingsWith(settings), workspace: { path: "/work/cpu", remote: null } });
  return {
    world,
    folder,
    send,
    saved: () => existsSync(state) && JSON.parse(readFileSync(state, "utf8")),
    activity: () => world.received.at(-1)?.args?.activity,
    async exit() {
      send("exit", {});
      const [code] = await closed;
      assert.equal(world.errors, "");
      assert.equal(code, 0);
    },
  };
}

const targets = [
  { name: "source", command: [process.execPath, inPlugin("main.mjs")] },
  {
    name: "program",
    command: [program],
    // CI sets REQUIRE_PROGRAM, so a missing program fails there
    skip: !existsSync(program) && !process.env.REQUIRE_PROGRAM && "run npm run build first",
  },
];

for (const { name, command, skip } of targets) {
  test(`${name}: uses the built-in ID when none is set, and sends the current file`, { skip }, async (t) => {
    const { world, send, activity, exit } = await start(t, command);
    send("activeEditorChanged", { document: 1, name: "alu.v", language: "verilog" });
    await until(() => activity()?.state === "Working on alu.v", 10_000);
    assert.equal(world.received[0].client_id, "1587461517450682491");
    assert.equal(activity().details, "In cpu");
    assert.match(activity().assets.large_image, /systemverilog/);
    assert.deepEqual(world.texts, ["Discord…", "Discord"]);
    await exit();
  });

  test(`${name}: prefers a custom ID`, { skip }, async (t) => {
    const { world, exit } = await start(t, command, { "app.id": "123456789012345678" });
    await until(() => world.received.length, 10_000);
    assert.equal(world.received[0].client_id, "123456789012345678");
    await exit();
  });

  test(`${name}: reads the file size and Git, toggles View Repository button, and saves a choice from the menu`, { skip }, async (t) => {
    const baseSettings = { "status.state.text.editing": "{file_name} {git_branch} {file_size}" };
    const { world, folder, send, saved, activity, exit } = await start(t, command, baseSettings);
    const file = path.join(folder, "alu.v");
    writeFileSync(file, "x".repeat(2048));
    send("activeEditorChanged", { document: 1, revision: 1, name: "alu.v", language: "verilog", path: file, remote: null, readOnly: false });
    await until(() => activity()?.state === "alu main 2 KiB", 10_000);
    assert.equal(activity().buttons, undefined);
    assert.doesNotMatch(JSON.stringify(activity()), /github\.com\/me\/cpu/);
    send("settingsChanged", { settings: settingsWith({ ...baseSettings, "status.buttons.button1.enabled": true }) });
    await until(() => activity()?.buttons?.[0]?.url === "https://github.com/me/cpu", 10_000);
    send("settingsChanged", { settings: settingsWith({ ...baseSettings, "status.buttons.button1.enabled": false }) });
    await until(() => activity()?.buttons === undefined, 10_000);
    world.pick = "Always turn off in this project";
    send("statusClicked", {});
    await until(() => saved()?.workspaces?.["/work/cpu"] === false, 10_000);
    await exit();
  });
}
