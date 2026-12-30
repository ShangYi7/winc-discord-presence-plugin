import assert from "node:assert/strict";
import { test } from "node:test";
import { Controller, DEFAULT_CLIENT_ID } from "../plugins/discord-presence/lib/controller.mjs";
import { settingsWith, until } from "./helpers.mjs";

const GIT = { "rev-parse": "/work/cpu\n", "symbolic-ref": "main\n", remote: "origin\tgit@github.com:me/cpu.git (fetch)\n" };

/** Fakes for Winc, Discord and the saved state. */
function setup(t, { settings = {}, state = {}, workspace = { path: "/work/cpu", remote: null }, saveWorks = true } = {}) {
  const world = { activity: undefined, clientId: null, statuses: [], notices: [], pick: null, diagnostics: null, gitMissing: false, state, sent: [] };
  const winc = {
    notify(method, params) {
      world.sent.push(method);
      if (method === "winc/setStatus") world.statuses.push(params.text);
      if (method === "winc/notify") world.notices.push(params.message);
    },
    async request(method, params) {
      if (method === "winc/run" && !world.gitMissing) return { code: 0, stdout: GIT[params.argv[1]] };
      if (method === "winc/showPick") return { index: params.items.findIndex(({ label }) => label === world.pick) };
      if (method === "winc/lspRequest" && world.diagnostics) return { result: { kind: "full", items: world.diagnostics } };
      throw new Error("not supported");
    },
  };
  const discord = {
    start: (id) => (world.clientId = id),
    stop: () => (world.clientId = null),
    setActivity(activity, { minor }) {
      if (JSON.stringify(activity) !== JSON.stringify(world.activity)) world.minor = minor;
      world.activity = activity;
    },
  };
  const store = {
    read: () => structuredClone(world.state),
    update(change) {
      if (saveWorks) change(world.state);
      return saveWorks;
    },
  };
  const controller = new Controller({ winc, discord, store, log: () => {}, readSize: async () => 2048, problemsDelayMs: 5, pollMs: 1e6 });
  t.after(() => controller.dispose());
  const send = (method, params) => controller.handle({ method: `winc/${method}`, params });
  send("initialize", { settings: settingsWith(settings), workspace, capabilities: { notifications: ["winc/watchSelection"] } });
  const open = (document = 1, name = "alu.v") => {
    const file = { document, revision: 1, name, language: "verilog", path: `/work/cpu/${name}`, remote: null, readOnly: false };
    send("activeEditorChanged", file);
    send("documentOpened", { ...file, text: "a\nb" });
  };
  const choose = async (label) => {
    world.pick = label;
    await controller.showMenu();
  };
  return { world, controller, send, open, choose };
}

test("shows the file, caret, Git branch, size and line count", async (t) => {
  const text = "{file_name} {current_line}:{current_column} {git_branch} {file_size} {line_count}";
  const { world, send, open } = setup(t, { settings: { "status.state.text.editing": text } });
  assert.equal(world.clientId, DEFAULT_CLIENT_ID);
  assert.equal(world.activity.details, "Not in a file!");
  open();
  send("selectionChanged", { document: 1, selections: [{ start: { line: 2, column: 3 }, end: { line: 9, column: 9 }, reversed: true }] });
  await until(() => world.activity.state === "alu 2:3 main 2 KiB 2");
  assert.equal(world.activity.buttons, undefined);
  assert.doesNotMatch(JSON.stringify(world.activity), /github\.com\/me\/cpu/);
  send("activeEditorChanged", { document: null });
  assert.equal(world.activity.details, "Not in a file!");
});

test("View Repository button defaults off, handles missing legacy key, and toggles via settingsChanged", async (t) => {
  const text = "{file_name} {git_branch}";
  const { world, send, open } = setup(t, { settings: { "status.state.text.editing": text } });
  open();
  await until(() => world.activity.state === "alu main");
  assert.equal(world.activity.buttons, undefined);
  assert.doesNotMatch(JSON.stringify(world.activity), /github\.com\/me\/cpu/);

  // Legacy settings missing status.buttons.button1.enabled keep the button off
  const missingKeySettings = settingsWith({ "status.state.text.editing": text });
  delete missingKeySettings["status.buttons.button1.enabled"];
  send("settingsChanged", { settings: missingKeySettings });
  assert.equal(world.activity.buttons, undefined);
  assert.doesNotMatch(JSON.stringify(world.activity), /github\.com\/me\/cpu/);

  // Manually turning button 1 on shows View Repository, and turning it off hides it again
  send("settingsChanged", { settings: settingsWith({ "status.state.text.editing": text, "status.buttons.button1.enabled": true }) });
  assert.deepEqual(world.activity.buttons, [{ label: "View Repository", url: "https://github.com/me/cpu" }]);

  send("settingsChanged", { settings: settingsWith({ "status.state.text.editing": text, "status.buttons.button1.enabled": false }) });
  assert.equal(world.activity.buttons, undefined);
  assert.doesNotMatch(JSON.stringify(world.activity), /github\.com\/me\/cpu/);

  // Resetting to defaults keeps the button off
  send("settingsChanged", { settings: settingsWith() });
  assert.equal(world.activity.buttons, undefined);
  assert.doesNotMatch(JSON.stringify(world.activity), /github\.com\/me\/cpu/);
});

test("preserves saved status.buttons.button1.enabled value on initialize", async (t) => {
  const { world, open } = setup(t, { settings: { "status.buttons.button1.enabled": true } });
  open();
  await until(() => world.activity.buttons?.[0]?.url === "https://github.com/me/cpu");
  assert.deepEqual(world.activity.buttons, [{ label: "View Repository", url: "https://github.com/me/cpu" }]);
});

test("only caret moves and typing may wait", (t) => {
  const { world, send, open } = setup(t);
  open();
  assert.equal(world.minor, false);
  send("selectionChanged", { document: 1, selections: [{ start: { line: 2, column: 3 }, end: { line: 2, column: 3 } }] });
  assert.match(world.activity.state, /:2:3$/);
  assert.equal(world.minor, true);
  open(2, "b.v");
  assert.equal(world.minor, false);
});

test("works without Git", async (t) => {
  const { world, open } = setup(t);
  world.gitMissing = true;
  open();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(world.activity.details, "In cpu");
  assert.equal(world.activity.buttons, undefined);
  assert.deepEqual(world.notices, []);
});

test("gets the problem count from the language server", async (t) => {
  const { world, open } = setup(t);
  world.diagnostics = [{ severity: 1 }, { severity: 2 }];
  open();
  assert.equal(world.activity.details, "In cpu");
  await until(() => world.activity.details === "In cpu - 2 problems found");
});

test("leaves idle on activity", async (t) => {
  const { world, send, open } = setup(t, { settings: { "status.idle.timeout": 0.03 } });
  open();
  await until(() => world.activity.details === "Idling");
  send("documentChanged", { document: 1, revision: 2, text: "x" });
  assert.equal(world.activity.details, "In cpu");
});

test("hides the status when idle and restarts the time afterwards", async (t) => {
  const settings = { "status.idle.timeout": 0.03, "status.idle.disconnectOnIdle": true, "status.idle.resetElapsedTime": true };
  const { world, open } = setup(t, { settings });
  open();
  const before = world.activity.timestamps.start;
  await until(() => world.activity === null);
  open(2, "b.v");
  assert.ok(world.activity.timestamps.start > before);
});

test("restarts the time for each file, but not on caret moves", async (t) => {
  const { world, open, send } = setup(t, { settings: { "status.resetElapsedTimePerFile": true } });
  open();
  const first = world.activity.timestamps.start;
  await new Promise((resolve) => setTimeout(resolve, 5));
  send("selectionChanged", { document: 1, selections: [{ start: { line: 1, column: 1 }, end: { line: 1, column: 1 } }] });
  assert.equal(world.activity.timestamps.start, first);
  open(2, "b.v");
  assert.ok(world.activity.timestamps.start > first);
});

test("menu: session, project, privacy and idle", async (t) => {
  const { world, open, choose, send } = setup(t);
  open();
  await choose("Turn off for this session");
  assert.deepEqual([world.activity, world.clientId, world.statuses.at(-1)], [null, null, "Discord: off"]);
  await choose("Turn on for this session");
  assert.equal(world.clientId, DEFAULT_CLIENT_ID);

  await choose("Turn on privacy mode");
  assert.match(world.activity.state, /a file/);
  // The setting wins after the user changes it
  send("settingsChanged", { settings: settingsWith({ "app.privacyMode.enable": true }) });
  assert.match(world.activity.state, /a file/);
  send("settingsChanged", { settings: settingsWith() });
  await choose("Turn off privacy mode");
  assert.match(world.activity.state, /alu/);

  await choose("Show as idle");
  assert.equal(world.activity.details, "Idling");
  open(2, "b.v");
  assert.equal(world.activity.details, "Idling");
  await choose("Stop showing as idle");
  assert.equal(world.activity.details, "In cpu");

  await choose("Always turn off in this project");
  assert.deepEqual(world.state.workspaces, { "/work/cpu": false });
  assert.ok(world.sent.includes("winc/postMessage"));
  assert.equal(world.activity, null);
});

test("a project switch survives a restart and overrides the global setting", (t) => {
  const off = setup(t, { state: { workspaces: { "/work/cpu": false } } });
  assert.deepEqual([off.world.activity, off.world.clientId], [null, null]);
  const on = setup(t, { settings: { enable: false }, state: { workspaces: { "/work/cpu": true } } });
  assert.equal(on.world.clientId, DEFAULT_CLIENT_ID);
});

test("a failed save still applies at once and tells the user", async (t) => {
  const { world, choose } = setup(t, { saveWorks: false });
  await choose("Always turn off in this project");
  assert.equal(world.activity, null);
  assert.match(world.notices.at(-1), /Could not save/);
});

test("limits by Discord account and shares nothing until it is known", (t) => {
  const settings = { "app.whitelistEnabled": true, "app.whitelist": "111\n222" };
  const allow = setup(t, { settings });
  assert.equal(allow.world.activity, null);
  allow.controller.onReady("222");
  assert.ok(allow.world.activity);
  allow.controller.onReady("333");
  assert.equal(allow.world.activity, null);
  const block = setup(t, { settings: { ...settings, "app.whitelistIsBlacklist": true } });
  assert.equal(block.world.activity, null);
  block.controller.onReady("111");
  assert.equal(block.world.activity, null);
  block.controller.onReady("333");
  assert.ok(block.world.activity);
});

test("reports a failed connection once, without flickering", (t) => {
  const { world, controller } = setup(t);
  for (let i = 0; i < 3; i++) {
    controller.onConnection("connecting");
    controller.onConnection("offline");
  }
  assert.equal(world.notices.length, 1);
  assert.deepEqual(world.statuses, ["Discord…", "Discord: offline"]);
  const quiet = setup(t, { settings: { "behaviour.suppressRpcCouldNotConnect": true } });
  quiet.controller.onConnection("offline");
  assert.equal(quiet.world.notices.length, 0);
});

test("file on an SSH host without a project", async (t) => {
  const { world, send } = setup(t, { workspace: null, settings: { "status.buttons.button1.enabled": true } });
  send("activeEditorChanged", { document: 1, revision: 1, name: "a.py", language: "python", path: null, remote: { host: "box", path: "/srv/app/a.py" } });
  await until(() => world.activity.buttons);
  assert.equal(world.activity.details, "In no workspace");
});
