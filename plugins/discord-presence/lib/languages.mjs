// @ts-check
/** Finds the language name and icon of a file. The table comes from VSCord (MIT). */
import table from "../data/languages.json" with { type: "json" };

/** @type {{ icons: string[], languages: Record<string, string>, files: Record<string, string> }} */
const data = table;
const ICONS = new Set(data.icons);

// Pinned to a commit, so that renamed files upstream do not break the icons
export const ICON_BASE =
  "https://raw.githubusercontent.com/leonardssh/vscord/1807e6d0e0c63adf4019d9a4d654cd3742ab559b/assets/icons";

/** Languages missing from VSCord's table whose icon name differs from the Winc language ID. @type {Record<string, string>} */
const ALIASES = {
  asm: "assembly",
  bash: "shell",
  dockerfile: "docker",
  javascript: "js",
  latex: "tex",
  make: "makefile",
  nasm: "assembly",
  objc: "objective-c",
  plaintext: "text",
  sh: "shell",
  typescript: "ts",
  verilog: "systemverilog",
  zsh: "shell",
};

/** @typedef {{ name: string, icon: string }} Language */

/**
 * Parses "/regex/flags" or the end of a file name. An invalid regex never matches.
 * @param {string} source
 */
export function filePattern(source) {
  const match = /^\/(.+)\/([a-z]*)$/i.exec(source);
  try {
    // With g and y, test() remembers its position and gives inconsistent results
    if (match) return new RegExp(match[1], match[2].replace(/[gy]/g, ""));
  } catch {
    return /(?!)/;
  }
  return new RegExp(`${source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
}

const FILES = Object.entries(data.files).map(([source, icon]) => ({ pattern: filePattern(source), icon }));

/**
 * Parses the user's own mapping, one "pattern=language" per line.
 * @param {string} text
 */
export function parseFileMapping(text) {
  return text.split("\n").flatMap((line) => {
    const at = line.lastIndexOf("=");
    const source = line.slice(0, at).trim();
    const icon = line.slice(at + 1).trim();
    return at > 0 && source && icon ? [{ pattern: filePattern(source), icon }] : [];
  });
}

/**
 * @param {string} fileName
 * @param {string} languageId
 * @param {{ pattern: RegExp, icon: string }[]} [custom]
 * @returns {Language}
 */
export function resolveLanguage(fileName, languageId, custom = []) {
  const id = languageId.toLowerCase();
  const own = custom.find(({ pattern }) => pattern.test(fileName));
  if (own) return withIcon(own.icon);
  // VSCord treats every .v file as the V language. Trust Winc's detection instead.
  if (id === "verilog") return { name: "verilog", icon: "systemverilog" };
  const icon =
    FILES.find(({ pattern }) => pattern.test(fileName))?.icon ??
    (Object.hasOwn(data.languages, id) ? data.languages[id] : undefined) ??
    (Object.hasOwn(ALIASES, id) ? ALIASES[id] : undefined) ??
    (ICONS.has(id) ? id : undefined);
  return withIcon(icon ?? (id || "text"));
}

/** Keeps the name and uses the text icon when the language has none. @param {string} name */
const withIcon = (name) => ({ name, icon: ICONS.has(name) ? name : "text" });
