// @ts-check
/** Text of the status bar, the menu and notices. Winc applies locales/ only to the manifest. */

/** @typedef {keyof typeof EN} MessageKey */

const EN = {
  "status.connecting": "Discord…",
  "status.connected": "Discord",
  "status.offline": "Discord: offline",
  "status.rejected": "Discord: wrong ID",
  "status.off": "Discord: off",
  "status.blocked": "Discord: hidden",
  "tip.connecting": "Connecting to Discord",
  "tip.connected": "Connected to Discord. Click for options.",
  "tip.offline": "Discord is not running. Trying again automatically. Click for options.",
  "tip.rejected": "Discord does not recognize the application ID in the plugin settings.",
  "tip.off": "Your status is not shared. Click for options.",
  "tip.blocked": "The user list in the plugin settings hides the status for this Discord account.",
  "menu.title": "Discord Presence",
  "menu.enable": "Turn on for this session",
  "menu.disable": "Turn off for this session",
  "menu.workspaceEnable": "Always turn on in this project",
  "menu.workspaceDisable": "Always turn off in this project",
  "menu.reconnect": "Reconnect to Discord",
  "menu.disconnect": "Disconnect from Discord",
  "menu.privacyOn": "Turn on privacy mode",
  "menu.privacyOff": "Turn off privacy mode",
  "menu.idleStart": "Show as idle",
  "menu.idleStop": "Stop showing as idle",
  "notice.done": "Done: ",
  "notice.offline": "Could not connect to Discord. Check that the desktop app is running.",
  "notice.rejected": "Discord does not recognize the application ID in the plugin settings.",
  "notice.saveFailed": "Could not save this choice. It applies until the window closes.",
};

/** @type {Record<MessageKey, string>} */
const ZH_CN = {
  "status.connecting": "Discord…",
  "status.connected": "Discord",
  "status.offline": "Discord：未连接",
  "status.rejected": "Discord：ID 错误",
  "status.off": "Discord：已关闭",
  "status.blocked": "Discord：不显示",
  "tip.connecting": "正在连接 Discord",
  "tip.connected": "已连接 Discord，点击查看选项。",
  "tip.offline": "Discord 没有运行，会自动重试。点击查看选项。",
  "tip.rejected": "Discord 不认识插件设置中的应用 ID。",
  "tip.off": "目前不分享状态，点击查看选项。",
  "tip.blocked": "插件设置中的用户名单不显示这个 Discord 账号的状态。",
  "menu.title": "Discord Presence",
  "menu.enable": "本次开启",
  "menu.disable": "本次关闭",
  "menu.workspaceEnable": "在此项目中始终开启",
  "menu.workspaceDisable": "在此项目中始终关闭",
  "menu.reconnect": "重新连接 Discord",
  "menu.disconnect": "断开 Discord",
  "menu.privacyOn": "开启隐私模式",
  "menu.privacyOff": "关闭隐私模式",
  "menu.idleStart": "显示为闲置",
  "menu.idleStop": "停止显示为闲置",
  "notice.done": "已执行：",
  "notice.offline": "无法连接 Discord，请确认桌面版正在运行。",
  "notice.rejected": "Discord 不认识插件设置中的应用 ID。",
  "notice.saveFailed": "无法保存这个选择，只在关闭窗口前有效。",
};

/** @type {Record<MessageKey, string>} */
const ZH_HANT = {
  "status.connecting": "Discord…",
  "status.connected": "Discord",
  "status.offline": "Discord：未連線",
  "status.rejected": "Discord：ID 錯誤",
  "status.off": "Discord：已關閉",
  "status.blocked": "Discord：不顯示",
  "tip.connecting": "正在連線到 Discord",
  "tip.connected": "已連線到 Discord，按一下查看選項。",
  "tip.offline": "Discord 沒有執行，會自動重試。按一下查看選項。",
  "tip.rejected": "Discord 不認得插件設定中的應用程式 ID。",
  "tip.off": "目前不分享狀態，按一下查看選項。",
  "tip.blocked": "插件設定中的使用者名單不顯示這個 Discord 帳號的狀態。",
  "menu.title": "Discord Presence",
  "menu.enable": "這次開啟",
  "menu.disable": "這次關閉",
  "menu.workspaceEnable": "在這個專案一律開啟",
  "menu.workspaceDisable": "在這個專案一律關閉",
  "menu.reconnect": "重新連線到 Discord",
  "menu.disconnect": "中斷 Discord 連線",
  "menu.privacyOn": "開啟隱私模式",
  "menu.privacyOff": "關閉隱私模式",
  "menu.idleStart": "顯示為閒置",
  "menu.idleStop": "停止顯示為閒置",
  "notice.done": "已執行：",
  "notice.offline": "無法連線到 Discord，請確認桌面版正在執行。",
  "notice.rejected": "Discord 不認得插件設定中的應用程式 ID。",
  "notice.saveFailed": "無法儲存這個選擇，只在關閉視窗前有效。",
};

/** @type {Record<string, Record<MessageKey, string>>} */
export const MESSAGES = { "en-US": EN, "zh-CN": ZH_CN, "zh-Hant": ZH_HANT };

/**
 * @param {string} locale
 * @param {MessageKey} key
 */
export const message = (locale, key) => (MESSAGES[locale] ?? EN)[key];
