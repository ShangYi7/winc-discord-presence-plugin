import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveWincLocale } from "../plugins/discord-presence/lib/locale.mjs";
import { message } from "../plugins/discord-presence/lib/messages.mjs";
import { localizeActivitySettings } from "../plugins/discord-presence/lib/templates.mjs";
import { settingsWith } from "./helpers.mjs";

test("依外部語言選擇還原繁中，保留原有簡中與英文", () => {
  const traditional = resolveWincLocale("zh-CN", "zh-TW", "en-US");
  assert.equal(message(traditional, "menu.workspaceEnable"), "在這個專案一律開啟");
  assert.equal(resolveWincLocale("zh-CN", "auto", "zh-TW"), "zh-TW");
  assert.equal(resolveWincLocale("zh-CN", "zh-CN", "zh-TW"), "zh-CN");
  assert.equal(resolveWincLocale("en-US", "auto", "zh-TW"), "en-US");
});

test("依語言翻譯狀態範本預設值，並保留自訂文字", () => {
  const settings = settingsWith({ "status.details.text.viewing": "My {workspace}" });
  const localized = localizeActivitySettings(settings, "zh-TW");
  assert.equal(localized["status.details.text.editing"], "專案：{workspace} {problems}");
  assert.equal(localized["status.details.text.viewing"], "My {workspace}");
  assert.equal(localized["status.buttons.button1.git.active.label"], "查看儲存庫");
  assert.equal(localizeActivitySettings(settings, "zh-CN")["status.buttons.button1.git.active.label"], "查看仓库");
  assert.equal(localizeActivitySettings(settings, "en-US"), settings);
});
