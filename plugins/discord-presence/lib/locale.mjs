// @ts-check
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * 將台灣、香港、澳門或明確指定繁體的標籤對應到台灣繁中。
 * @param {string | null | undefined} raw
 */
export function normalizeLocale(raw) {
  const tag = String(raw ?? "").trim().replace(/_/g, "-").split("@", 1)[0];
  try {
    const { language, script, region } = new Intl.Locale(tag);
    if (language === "zh" || language === "yue") {
      const traditional = script ? script === "Hant" : language === "yue" || ["TW", "HK", "MO"].includes(region ?? "");
      return traditional ? "zh-TW" : "zh-CN";
    }
  } catch {
    // 無效或空白的語系標籤沿用英文預設。
  }
  return "en-US";
}

/**
 * 從 Winc 的一般使用者設定讀取語言。只讀取固定檔案，避免從工作區推斷介面語言。
 * @returns {string | null}
 */
export function readWincConfigLocale() {
  const home = homedir();
  const directory = process.platform === "win32"
    ? process.env.APPDATA || process.env.HOME || home
    : process.platform === "darwin"
      ? join(home, "Library", "Application Support")
      : process.env.XDG_CONFIG_HOME || join(home, ".config");
  try {
    // Winc 允許在設定中加註解與行尾逗號。保留引號內的 URL、斜線和逗號。
    const source = readFileSync(join(directory, "winc", "config.json"), "utf8");
    const withoutComments = source.replace(/("(?:\\[\s\S]|[^"\\])*")|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g, (_, literal) => literal ?? " ");
    const json = withoutComments.replace(/("(?:\\[\s\S]|[^"\\])*")|,(?=\s*[}\]])/g, (_, literal) => literal ?? "");
    const value = JSON.parse(json.trim())?.language;
    return typeof value === "string" && value.trim() ? value.trim() : "auto";
  } catch (error) {
    return /** @type {NodeJS.ErrnoException} */ (error)?.code === "ENOENT" ? "auto" : null;
  }
}

/**
 * 保留 Winc 回報的語言。只有舊版把繁中折回簡中時，才依明確設定或自動語言還原。
 * @param {string | null | undefined} [reported]
 * @param {string | null} [configured]
 * @param {string} [systemLocale]
 */
export function resolveWincLocale(reported, configured = readWincConfigLocale(), systemLocale = Intl.DateTimeFormat().resolvedOptions().locale) {
  const preferred = configured === "auto" ? systemLocale : configured;
  const selected = normalizeLocale(reported);
  if (selected === "zh-CN" && normalizeLocale(preferred) === "zh-TW") return "zh-TW";
  return reported ? selected : normalizeLocale(preferred || systemLocale);
}
