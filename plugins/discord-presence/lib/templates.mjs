// @ts-check

// Winc 0.4.0 會在執行時傳入清單的原始預設值，且無法區分預設值和自行輸入的相同文字。
// 只翻譯仍等於原始預設值的範本，保留其餘使用者自訂內容。
const defaults = [
  [["status.problems.text"], "- {problems_count} {problems_pluralize} found", "－共 {problems_count} 個問題", "－共 {problems_count} 个问题"],
  [["status.details.text.editing", "status.details.text.viewing"], "In {workspace} {problems}", "專案：{workspace} {problems}", "项目：{workspace} {problems}"],
  [["status.details.text.idle", "status.image.large.idle.text"], "Idling", "閒置中", "空闲中"],
  [["status.details.text.notInFile"], "Not in a file!", "未開啟檔案", "未打开文件"],
  [["status.state.text.editing"], "Working on {file_name}{file_extension}:{current_line}:{current_column}", "正在編輯 {file_name}{file_extension}:{current_line}:{current_column}", "正在编辑 {file_name}{file_extension}:{current_line}:{current_column}"],
  [["status.state.text.viewing"], "Viewing {file_name}{file_extension}", "正在檢視 {file_name}{file_extension}", "正在查看 {file_name}{file_extension}"],
  [["status.details.text.noWorkSpaceText"], "no workspace", "未開啟工作區", "未打开工作区"],
  [["status.image.large.editing.text"], "Editing {a_LANG} file", "正在編輯 {LANG} 檔案", "正在编辑 {LANG} 文件"],
  [["status.image.large.viewing.text"], "Viewing {a_LANG} file", "正在檢視 {LANG} 檔案", "正在查看 {LANG} 文件"],
  [["status.image.small.notInFile.text"], "Snoozin...", "休息中…", "休息中…"],
  [["status.buttons.button1.git.active.label", "status.buttons.button1.git.idle.label"], "View Repository", "查看儲存庫", "查看仓库"],
];

/**
 * @param {import("./presence.mjs").Settings} settings
 * @param {string | undefined} locale
 * @returns {import("./presence.mjs").Settings}
 */
export function localizeActivitySettings(settings, locale) {
  if (locale !== "zh-TW" && locale !== "zh-CN") return settings;
  const localized = { ...settings };
  for (const [keys, english, traditional, simplified] of /** @type {[string[], string, string, string][]} */ (defaults)) {
    for (const key of keys) {
      if (settings[key] === english) localized[key] = locale === "zh-TW" ? traditional : simplified;
    }
  }
  return localized;
}
