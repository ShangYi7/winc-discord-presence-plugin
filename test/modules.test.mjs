import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { countProblems, DocumentTracker } from "../plugins/discord-presence/lib/documents.mjs";
import { formatSize, parentOf, relativeParts, splitName } from "../plugins/discord-presence/lib/files.mjs";
import { parseRemote, pickRemote, readGit } from "../plugins/discord-presence/lib/git.mjs";
import { resolveLanguage } from "../plugins/discord-presence/lib/languages.mjs";
import { MESSAGES } from "../plugins/discord-presence/lib/messages.mjs";
import { Store } from "../plugins/discord-presence/lib/store.mjs";

test("all forms of remote URLs", () => {
  for (const source of [
    "https://github.com/me/cpu.git",
    "git@github.com:me/cpu.git",
    "ssh://git@github.com:22/me/cpu.git",
    "git://github.com/me/cpu",
  ]) assert.equal(parseRemote(source).url, "https://github.com/me/cpu", source);
  const nested = parseRemote("https://gitlab.example.com:8443/a/b/c.git");
  assert.deepEqual([nested.owner, nested.name, nested.port, nested.url], ["a/b", "c", "8443", "https://gitlab.example.com:8443/a/b/c"]);
  for (const source of ["C:\\repos\\cpu", "C:/repos/cpu", "/srv/cpu.git", "file:///srv/cpu.git", ""]) assert.equal(parseRemote(source), null, source);
});

test("removes user names and tokens from remote URLs", () => {
  const remote = parseRemote("https://user:ghp_secret@github.com/me/cpu.git");
  assert.doesNotMatch(JSON.stringify(remote), /secret|user/);
});

test("prefers origin", () => {
  const output = "fork\tgit@github.com:you/cpu.git (fetch)\norigin\tgit@github.com:me/cpu.git (fetch)\n";
  assert.equal(pickRemote(output).owner, "me");
  assert.equal(pickRemote(""), null);
});

test("outside a Git repository, and with a detached HEAD", async () => {
  assert.equal(await readGit(async () => ({ code: 128, stdout: "" })), null);
  const info = await readGit(async (argv) => (argv[1] === "symbolic-ref" ? { code: 1, stdout: "" } : { code: 0, stdout: argv[1] === "rev-parse" ? "C:/work/cpu\n" : "" }));
  assert.deepEqual(info, { name: "cpu", branch: "", remote: null });
});

test("relative paths: Windows case, similar names and other hosts", () => {
  assert.deepEqual(relativeParts({ path: "c:\\Work\\a\\b.v" }, { path: "C:\\work" }), ["a", "b.v"]);
  assert.equal(relativeParts({ path: "/work2/a" }, { path: "/work" }), null);
  assert.equal(relativeParts({ remote: { host: "x", path: "/w/a" } }, { path: "/w" }), null);
  assert.equal(parentOf({ path: "C:\\a.v" }).path, "C:\\");
  assert.deepEqual(parentOf({ remote: { host: "x", path: "/w/a" } }).remote, { host: "x", path: "/w" });
});

test("file extensions and sizes", () => {
  assert.deepEqual(splitName(".env"), [".env", ""]);
  assert.deepEqual(splitName("a.tar.gz"), ["a.tar", ".gz"]);
  const options = { humanReadable: true, round: 2, spacer: " ", standard: "iec" };
  assert.equal(formatSize(1536, options), "1.5 KiB");
  assert.equal(formatSize(0, options), "0 B");
  assert.equal(formatSize(1536, { ...options, standard: "jedec", spacer: "" }), "1.5KB");
  assert.equal(formatSize(1536, { ...options, humanReadable: false }), "1,536 B");
});

test("language detection", () => {
  assert.deepEqual(resolveLanguage("alu.v", "verilog"), { name: "verilog", icon: "systemverilog" });
  assert.equal(resolveLanguage("top.vhd", "vhdl").icon, "vhdl");
  assert.equal(resolveLanguage("package.json", "json").icon, "npm");
  assert.equal(resolveLanguage("notes", "markdown").icon, "markdown");
  assert.deepEqual(resolveLanguage("x.zzz", "constructor"), { name: "constructor", icon: "text" });
});

test("updates the line count on edits", () => {
  const tracker = new DocumentTracker();
  tracker.open({ document: 1, revision: 1, text: "a\r\nb\nc" });
  assert.equal(tracker.get(1).lines, 3);
  tracker.change({
    document: 1,
    revision: 2,
    changes: [
      { start: { line: 1, column: 2 }, end: { line: 3, column: 1 }, text: "" },
      { start: { line: 1, column: 1 }, end: { line: 1, column: 1 }, text: "x\ny\n" },
    ],
  });
  assert.deepEqual([tracker.get(1).lines, tracker.get(1).revision], [3, 2]);
  tracker.change({ document: 1, revision: 3, text: "" });
  assert.equal(tracker.get(1).lines, 1);
  tracker.change({ document: 9, revision: 1, text: "" });
});

test("problems are unknown, not 0, until reported", () => {
  const tracker = new DocumentTracker();
  tracker.open({ document: 1, revision: 1, text: "" });
  assert.equal(tracker.problems(), null);
  tracker.get(1).problems = countProblems({ items: [{ severity: 1 }, { severity: 2 }, { severity: 4 }, {}] });
  assert.deepEqual(tracker.problems(), { error: 2, warning: 1, info: 0, hint: 1 });
  assert.equal(countProblems({ kind: "unchanged" }), null);
});

test("saves choices and starts over with a damaged file", (t) => {
  const folder = mkdtempSync(path.join(os.tmpdir(), "winc-presence-"));
  t.after(() => rmSync(folder, { recursive: true }));
  const logs = [];
  const store = new Store(path.join(folder, "a", "state.json"), (text) => logs.push(text));
  assert.deepEqual(store.read(), {});
  assert.equal(store.update((state) => (state.workspaces = { x: false })), true);
  assert.deepEqual(store.read(), { workspaces: { x: false } });
  assert.equal(logs.length, 0);
  writeFileSync(store.file, "{");
  assert.deepEqual(store.read(), {});
  assert.equal(logs.length, 1);
});

test("all three languages are complete", () => {
  const keys = Object.keys(MESSAGES["en-US"]).sort();
  for (const [locale, texts] of Object.entries(MESSAGES)) {
    assert.deepEqual(Object.keys(texts).sort(), keys, locale);
    // The status bar shows at most 48 characters
    for (const key of keys.filter((k) => k.startsWith("status."))) assert.ok(texts[key].length <= 48);
  }
});
