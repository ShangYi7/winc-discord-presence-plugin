import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFileMapping } from "../plugins/discord-presence/lib/languages.mjs";
import { buildActivity, expand, fitText, isPublicUrl } from "../plugins/discord-presence/lib/presence.mjs";
import { settingsWith } from "./helpers.mjs";

const git = {
  name: "cpu",
  branch: "main",
  remote: { protocol: "ssh", resource: "github.com", host: "github.com", port: "", owner: "me", name: "cpu", href: "ssh://github.com/me/cpu", url: "https://github.com/me/cpu" },
};

const build = ({ settings, ...overrides } = {}) =>
  buildActivity({
    settings: settingsWith(settings),
    editor: { name: "alu.v", language: "verilog", location: { path: "C:\\work\\cpu\\rtl\\alu.v", remote: null }, readOnly: false },
    workspace: { path: "C:\\work\\cpu", remote: null },
    folders: [],
    position: { line: 1234, column: 5 },
    lineCount: 2000,
    fileSize: "1.5 KiB",
    problems: { error: 1, warning: 2, info: 4, hint: 8 },
    git,
    idle: false,
    privacy: false,
    startedAt: 5,
    fileMapping: [],
    ...overrides,
  });

/** Expands a template through the first line. */
const line = (template, overrides = {}) =>
  build({ ...overrides, settings: { "status.details.text.editing": template, ...overrides.settings } }).details;

test("default editing status", () => {
  const activity = build();
  assert.equal(activity.details, "In cpu - 3 problems found");
  assert.equal(activity.state, "Working on alu.v:1,234:5");
  assert.deepEqual(activity.timestamps, { start: 5 });
  assert.match(activity.assets.large_image, /^https:.*\/systemverilog\.png$/);
  assert.equal(activity.assets.large_text, "Editing a VERILOG file");
  assert.equal(activity.assets.small_image, "https://winc.si/apple-touch-icon.png");
  assert.equal(activity.assets.small_text, "Winc");
  assert.equal(activity.buttons, undefined);
  assert.doesNotMatch(JSON.stringify(activity), /github\.com\/me\/cpu/);
});

test("file and project variables", () => {
  assert.equal(line("{file_name}|{file_extension}|{file_size}|{line_count}"), "alu|.v|1.5 KiB|2,000");
  assert.equal(line("{folder_and_file}|{relative_file_path}"), "rtl\\alu.v|rtl\\alu.v");
  assert.equal(line("{directory_name}|{full_directory_name}"), "rtl|cpu\\rtl");
  assert.equal(line("{workspace}|{workspace_folder}|{workspace_and_folder}"), "cpu|cpu|cpu");
  assert.equal(line("{lang} {Lang} {LANG} {a_lang}"), "verilog Verilog VERILOG a verilog");
  assert.equal(line("{app_name} {app_id} {unknown}"), "Winc winc {unknown}");
});

test("Git and problem variables", () => {
  assert.equal(line("{git_owner}/{git_repo}@{git_branch} {git_host} {git_protocol}"), "me/cpu@main github.com ssh");
  assert.equal(line("{problems_count_errors}{problems_count_warnings}{problems_count_infos}{problems_count_hints}"), "1248");
  assert.equal(line("{problems}", { settings: { "status.problems.countedSeverities": ["error"] } }), "- 1 problem found");
  assert.equal(line("xx {problems}", { problems: null }), "xx");
  assert.equal(line("xx {problems}", { settings: { "status.problems.enabled": false } }), "xx");
});

test("folders added to the window count as project folders", () => {
  const editor = { name: "a.ts", language: "typescript", location: { path: "/lib/ui/a.ts", remote: null }, readOnly: false };
  const input = { editor, workspace: { path: "/work/app" }, folders: [{ path: "/lib" }, { path: "/lib/ui" }] };
  assert.equal(line("{workspace_and_folder} {relative_file_path}", input), "app - ui a.ts");
});

test("does not expand variables inside file names", () => {
  const editor = { name: "{git_url}$&.v", language: "verilog", location: null, readOnly: false };
  assert.equal(line("{file_name}", { editor }), "{git_url}$&");
});

test("leaves no trailing colon while the caret position is unknown", () => {
  assert.equal(build({ position: null }).state, "Working on alu.v");
});

test("each status uses its own text", () => {
  assert.equal(build({ idle: true }).details, "Idling");
  assert.equal(build({ editor: null }).details, "Not in a file!");
  const editor = { name: "a.v", language: "verilog", location: null, readOnly: true };
  assert.equal(build({ editor }).state, "Viewing a.v");
  assert.equal(build({ editor, workspace: null }).details, "In no workspace - 3 problems found");
});

test("idle options", () => {
  assert.equal(build({ idle: true, settings: { "status.idle.disconnectOnIdle": true } }), null);
  const plain = build({ idle: true, settings: { "status.idle.enabled": false } });
  assert.deepEqual(Object.keys(plain).sort(), ["assets", "instance", "timestamps"]);
  assert.equal(build({ idle: true, settings: { "status.details.idle.enabled": false } }).details, undefined);
});

/** Every variable that reveals something about the project. */
const REVEALING =
  "{file_name}{file_extension}{folder_and_file}{relative_file_path}{directory_name}{full_directory_name}{workspace}{workspace_folder}{workspace_and_folder}{git_owner}{git_repo}{git_branch}{git_host}{git_href}{git_url}";
const revealing = {
  "status.details.text.editing": REVEALING,
  "status.state.text.editing": REVEALING,
  "status.image.large.editing.text": REVEALING,
  "status.image.small.editing.key": "https://example.com/{git_repo}{workspace}.png",
};

test("privacy mode reveals no names", () => {
  const text = JSON.stringify(build({ privacy: true, settings: revealing }));
  assert.doesNotMatch(text, /alu|cpu|rtl|github\.com\/me/);
  assert.match(build({ privacy: true }).state, /a file/);
});

test("a hidden project reveals no names", () => {
  for (const pattern of ["cpu", "^cp.$", "C:\\work\\cpu", "CPU"]) {
    const text = JSON.stringify(build({ settings: { ...revealing, "ignore.workspaces": `other\n${pattern}` } }));
    assert.doesNotMatch(text, /alu|cpu|rtl|github\.com\/me/i, pattern);
  }
  assert.equal(build({ settings: { "ignore.workspaces": "gpu" } }).details, "In cpu - 3 problems found");
});

test("a hidden project can have its own text", () => {
  const texts = { "ignore.workspaces": "cpu", "ignore.workspacesText": "Secret work\nCPU=Homework" };
  assert.equal(build({ settings: texts }).details, "Homework");
  assert.equal(build({ settings: { ...texts, "ignore.workspacesText": "Secret work" } }).details, "Secret work");
});

test("hidden Git repositories, owners and hosts", () => {
  for (const [key, value] of [["repositories", "me/cpu"], ["organizations", "^me$"], ["gitHosts", "github"]]) {
    const activity = build({
      settings: {
        "status.buttons.button1.enabled": true,
        [`ignore.${key}`]: value,
        "status.details.text.editing": "{git_url}{git_repo}x",
      },
    });
    assert.equal(activity.buttons, undefined, key);
    assert.equal(activity.details, "x\u200b", key);
  }
});

test("an invalid regular expression is compared as plain text", () => {
  assert.equal(build({ settings: { "ignore.workspaces": "cpu(" } }).details, "In cpu - 3 problems found");
  assert.equal(build({ workspace: { path: "/w/cpu(" }, settings: { "ignore.workspaces": "cpu(" } }).details, undefined);
});

test("buttons follow Git and idling, and skip invalid addresses", () => {
  const settings = {
    "status.buttons.button1.enabled": true,
    "status.buttons.button1.active.enabled": true,
    "status.buttons.button1.active.label": "x".repeat(40),
    "status.buttons.button1.active.url": "https://example.com",
    "status.buttons.button2.enabled": true,
    "status.buttons.button2.active.enabled": true,
    "status.buttons.button2.active.label": "Bad",
    "status.buttons.button2.active.url": "javascript:alert(1)",
  };
  const [button, ...rest] = build({ git: null, settings }).buttons;
  assert.equal(button.label.length, 32);
  assert.equal(rest.length, 0);
  assert.equal(build({ git: null, settings: { "status.buttons.button1.enabled": true } }).buttons, undefined);
  assert.equal(build({ idle: true }).buttons, undefined);
  assert.deepEqual(build({ idle: true, settings: { "status.buttons.button1.enabled": true } }).buttons, [
    { label: "View Repository", url: "https://github.com/me/cpu" },
  ]);
  assert.equal(isPublicUrl("https://localhost/x"), false);
});

test("View Repository button is off by default, when missing from old settings, and toggles cleanly", () => {
  const internalGit = {
    name: "secret",
    branch: "main",
    remote: {
      protocol: "https",
      resource: "git.corp.internal",
      host: "git.corp.internal",
      port: "",
      owner: "team",
      name: "secret",
      href: "https://git.corp.internal/team/secret",
      url: "https://git.corp.internal/team/secret",
    },
  };

  // Fresh defaults (public and internal hosts, active and idle) must not emit button or repo URL
  for (const repo of [git, internalGit]) {
    for (const idle of [false, true]) {
      const activity = build({ git: repo, idle });
      assert.equal(activity.buttons, undefined);
      assert.doesNotMatch(JSON.stringify(activity), new RegExp(repo.remote.host.replaceAll(".", "\\.")));
    }
  }

  // Legacy settings missing the button1 toggle (or git sub-toggles) must not emit button or repo URL
  const missingToggle = settingsWith();
  delete missingToggle["status.buttons.button1.enabled"];
  const legacyMissing = buildActivity({
    settings: missingToggle,
    editor: { name: "alu.v", language: "verilog", location: { path: "C:\\work\\cpu\\rtl\\alu.v", remote: null }, readOnly: false },
    workspace: { path: "C:\\work\\cpu", remote: null },
    folders: [],
    position: { line: 1, column: 1 },
    lineCount: 10,
    fileSize: "1 KiB",
    problems: null,
    git,
    idle: false,
    privacy: false,
    startedAt: 5,
    fileMapping: [],
  });
  assert.equal(legacyMissing.buttons, undefined);
  assert.doesNotMatch(JSON.stringify(legacyMissing), /github\.com\/me\/cpu/);

  const missingGitToggle = settingsWith({ "status.buttons.button1.enabled": true });
  delete missingGitToggle["status.buttons.button1.git.active.enabled"];
  assert.equal(buildActivity({
    settings: missingGitToggle,
    editor: { name: "alu.v", language: "verilog", location: { path: "C:\\work\\cpu\\rtl\\alu.v", remote: null }, readOnly: false },
    workspace: { path: "C:\\work\\cpu", remote: null },
    folders: [],
    position: { line: 1, column: 1 },
    lineCount: 10,
    fileSize: "1 KiB",
    problems: null,
    git,
    idle: false,
    privacy: false,
    startedAt: 5,
    fileMapping: [],
  }).buttons, undefined);

  // Manual opt-in shows View Repository regardless of host, and turning off hides it again
  assert.deepEqual(build({ git, settings: { "status.buttons.button1.enabled": true } }).buttons, [
    { label: "View Repository", url: "https://github.com/me/cpu" },
  ]);
  assert.deepEqual(build({ git: internalGit, settings: { "status.buttons.button1.enabled": true } }).buttons, [
    { label: "View Repository", url: "https://git.corp.internal/team/secret" },
  ]);
  assert.equal(build({ git, settings: { "status.buttons.button1.enabled": false } }).buttons, undefined);
});

test("custom file languages ignore invalid lines", () => {
  const fileMapping = parseFileMapping("/(/=x\nnonsense\n.v=tcl\n");
  assert.equal(build({ fileMapping }).assets.large_text, "Editing a TCL file");
});

test("text length limits", () => {
  assert.equal([...fitText("😀".repeat(200))].length, 128);
  assert.equal(fitText("a").length, 2);
  assert.equal(fitText(""), undefined);
  assert.equal(expand(" {a} ", { a: "" }), "");
});
