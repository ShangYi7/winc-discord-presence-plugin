// @ts-check
/** Pure functions that turn the editor state into a Discord activity. */
import { baseName, fullPath, relativeParts, splitName } from "./files.mjs";
import { ICON_BASE, resolveLanguage } from "./languages.mjs";
import { localizeActivitySettings } from "./templates.mjs";

const MAX_TEXT = 128;
const MAX_LABEL = 32;
const MAX_URL = 512;

/**
 * @typedef {import("./files.mjs").Location} Location
 * @typedef {import("./git.mjs").GitInfo} GitInfo
 * @typedef {import("./documents.mjs").Problems} Problems
 * @typedef {"idle" | "notInFile" | "editing" | "viewing"} Status
 * @typedef {{ name: string, language: string, location: Location | null, readOnly: boolean }} Editor
 * @typedef {Record<string, any>} Settings Uses the setting keys of plugin.json
 * @typedef {{
 *   settings: Settings,
 *   locale?: string,
 *   editor: Editor | null,
 *   workspace: Location | null,
 *   folders: Location[],
 *   position: { line: number, column: number } | null,
 *   lineCount: number | null,
 *   fileSize: string,
 *   problems: Problems | null,
 *   git: GitInfo | null,
 *   idle: boolean,
 *   privacy: boolean,
 *   startedAt: number,
 *   fileMapping: { pattern: RegExp, icon: string }[],
 * }} Snapshot
 */

/** Splits a setting with one entry per line. @param {unknown} text */
export const listOf = (text) =>
  String(text ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * The lists of things to hide accept regular expressions. An invalid one is compared as plain text,
 * so that a typo does not reveal what the user wanted to hide.
 * @param {unknown} patterns
 * @param {string} text
 */
export function isExcluded(patterns, text) {
  if (!text) return false;
  return listOf(patterns).some((pattern) => {
    // Windows paths are often pasted with single backslashes, so a plain text match also counts
    if (text.toLowerCase().includes(pattern.toLowerCase())) return true;
    try {
      return new RegExp(pattern, "m").test(text);
    } catch {
      return false;
    }
  });
}

/**
 * Replaces all variables in one pass, so that a file name containing "{git_url}" is not expanded again.
 * @param {unknown} template
 * @param {Record<string, string>} values
 */
export const expand = (template, values) =>
  String(template ?? "")
    .replace(/\{(\w+)\}/g, (whole, key) => (Object.hasOwn(values, key) ? values[key] : whole))
    .trim();

/**
 * Fits the text into Discord's limits of 2 to 128 characters.
 * @param {string} text
 * @returns {string | undefined}
 */
export function fitText(text, max = MAX_TEXT) {
  if (!text) return undefined;
  const characters = [...text];
  if (characters.length > max) return characters.slice(0, max - 1).join("") + "…";
  // Pad with an invisible character to reach the minimum length
  return text.length < 2 ? `${text}\u200b` : text;
}

/** @param {string} word */
const withArticle = (word) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;

/** @param {number | null | undefined} value */
const number = (value) => value?.toLocaleString("en-US") ?? "";

/** @param {Snapshot} snapshot */
function isWorkspaceIgnored({ settings, workspace, editor, folders }) {
  const patterns = settings["ignore.workspaces"];
  const folder = folderOf({ workspace, editor, folders });
  return [workspace, folder].some(
    (location) => isExcluded(patterns, fullPath(location)) || isExcluded(patterns, baseName(fullPath(location))),
  );
}

/** @param {Snapshot} snapshot */
function isGitHidden({ settings, git, privacy }) {
  if (privacy) return true;
  const remote = git?.remote;
  return (
    !!remote &&
    (isExcluded(settings["ignore.repositories"], remote.url) ||
      isExcluded(settings["ignore.organizations"], remote.owner) ||
      isExcluded(settings["ignore.gitHosts"], remote.host))
  );
}

/**
 * The project folder that contains the current file. The innermost one wins.
 * @param {Pick<Snapshot, "workspace" | "editor" | "folders">} input
 * @returns {Location | null}
 */
function folderOf({ workspace, editor, folders }) {
  const file = editor?.location;
  if (!file) return null;
  const owners = [workspace, ...folders].filter((folder) => folder && relativeParts(file, folder));
  owners.sort((a, b) => fullPath(b).length - fullPath(a).length);
  return owners[0] ?? null;
}

/** @param {Snapshot} snapshot */
function statusOf({ editor, idle }) {
  if (idle) return "idle";
  if (!editor) return "notInFile";
  return editor.readOnly ? "viewing" : "editing";
}

/**
 * @param {Snapshot} snapshot
 * @param {{ ignored: boolean, gitHidden: boolean }} hidden
 * @returns {Record<string, string>}
 */
function variables(snapshot, { ignored, gitHidden }) {
  const { settings, editor, workspace, position, lineCount, problems, git, privacy } = snapshot;
  const location = editor?.location ?? null;
  const full = fullPath(location);
  const separator = full.includes("\\") ? "\\" : "/";
  const noWorkspace = settings["status.details.text.noWorkSpaceText"];
  const folder = folderOf(snapshot);
  const workspaceName = baseName(fullPath(workspace)) || noWorkspace;
  const folderName = baseName(fullPath(folder)) || noWorkspace;
  const relative = location && folder ? relativeParts(location, folder) : null;
  const fileName = editor?.name ?? "";
  const [stem, extension] = splitName(fileName);
  const directory = location ? baseName(full.replace(/[\\/][^\\/]*$/, "")) : "";
  const language = editor ? resolveLanguage(fileName, editor.language, snapshot.fileMapping) : { name: "text", icon: "text" };
  const lower = language.name.toLowerCase();
  const title = lower.charAt(0).toUpperCase() + lower.slice(1);
  const upper = lower.toUpperCase();
  const problemsOn = settings["status.problems.enabled"] && problems;
  const total = problemsOn
    ? settings["status.problems.countedSeverities"].reduce(
        (/** @type {number} */ sum, /** @type {keyof Problems} */ level) => sum + problems[level],
        0,
      )
    : 0;
  const repository = gitHidden || ignored ? null : git;
  const problemLabel = snapshot.locale === "zh-TW" ? "問題"
    : snapshot.locale === "zh-CN" ? "问题" : total === 1 ? "problem" : "problems";

  /** @type {Record<string, string>} */
  const values = {
    app_name: "Winc",
    app_id: "winc",
    icons: ICON_BASE,
    file_name: stem,
    file_extension: extension,
    file_size: snapshot.fileSize,
    folder_and_file: relative && relative.length > 1 ? `${directory}${separator}${fileName}` : fileName,
    relative_file_path: relative?.join(separator) ?? "",
    directory_name: directory,
    full_directory_name: relative ? [folderName, ...relative.slice(0, -1)].join(separator) : "",
    workspace: workspaceName,
    workspace_folder: folderName,
    workspace_and_folder: workspaceName === folderName ? workspaceName : `${workspaceName} - ${folderName}`,
    lang: lower,
    Lang: title,
    LANG: upper,
    a_lang: withArticle(lower),
    a_Lang: withArticle(title),
    a_LANG: withArticle(upper),
    lang_icon: language.icon,
    problems_count: problemsOn ? number(total) : "",
    problems_pluralize: problemLabel,
    problems_count_errors: number(problems?.error),
    problems_count_warnings: number(problems?.warning),
    problems_count_infos: number(problems?.info),
    problems_count_hints: number(problems?.hint),
    line_count: number(lineCount),
    current_line: number(position?.line),
    current_column: number(position?.column),
    git_owner: repository?.remote?.owner ?? "",
    git_repo: repository ? (repository.remote?.name ?? repository.name) : "",
    git_branch: repository?.branch ?? "",
    git_protocol: repository?.remote?.protocol ?? "",
    git_resource: repository?.remote?.resource ?? "",
    git_host: repository?.remote?.host ?? "",
    git_port: repository?.remote?.port ?? "",
    git_href: repository?.remote?.href ?? "",
    git_url: repository?.remote?.url ?? "",
  };
  if (privacy) {
    const hidden = snapshot.locale === "zh-TW" ? ["某個檔案", "某個資料夾", "某個工作區", "資料夾中的某個檔案"]
      : snapshot.locale === "zh-CN" ? ["某个文件", "某个文件夹", "某个工作区", "文件夹中的某个文件"]
      : ["a file", "a folder", "a workspace", "a file in a folder"];
    const [file, folder, workspace, fileInFolder] = hidden;
    Object.assign(values, {
      file_name: file,
      file_extension: "",
      folder_and_file: fileInFolder,
      relative_file_path: file,
      directory_name: folder,
      full_directory_name: folder,
      workspace,
      workspace_folder: workspace,
      workspace_and_folder: workspace,
    });
  }
  if (ignored) {
    for (const key of Object.keys(values)) {
      if (/^(file|folder|relative|directory|full|workspace)/.test(key)) values[key] = "";
    }
  }
  values.problems = problemsOn ? expand(settings["status.problems.text"], values) : "";
  return values;
}

/**
 * Text for a hidden project. Lines are "project=text". A line without an equals sign is the default.
 * @param {Snapshot} snapshot
 */
function ignoredText({ settings, workspace }) {
  const name = baseName(fullPath(workspace)).toLowerCase();
  let fallback = "";
  for (const line of listOf(settings["ignore.workspacesText"])) {
    const at = line.indexOf("=");
    if (at < 0) fallback = line;
    else if (line.slice(0, at).trim().toLowerCase() === name) return line.slice(at + 1).trim();
  }
  return fallback;
}

/**
 * @param {Snapshot} snapshot
 * @param {Record<string, string>} values
 * @param {boolean} gitHidden
 */
function buttonsOf({ settings, idle }, values, gitHidden) {
  // Like VSCord, a hidden repository also hides the other buttons
  if (gitHidden && !idle) return [];
  const kind = idle ? "idle" : "active";
  return ["button1", "button2"].flatMap((button) => {
    const base = `status.buttons.${button}`;
    const prefix = values.git_url ? `${base}.git.${kind}` : `${base}.${kind}`;
    if (!settings[`${base}.enabled`] || !settings[`${prefix}.enabled`]) return [];
    const label = fitText(expand(settings[`${prefix}.label`], values), MAX_LABEL);
    const url = expand(settings[`${prefix}.url`], values);
    return label && isPublicUrl(url) ? [{ label, url }] : [];
  });
}

/** Discord rejects the whole activity when a button address is invalid. @param {string} text */
export function isPublicUrl(text) {
  try {
    const url = new URL(text);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") && text.length <= MAX_URL;
  } catch {
    return false;
  }
}

/**
 * @param {Snapshot} original
 * @returns {object | null} null shows no status
 */
export function buildActivity(original) {
  const settings = localizeActivitySettings(original.settings, original.locale);
  const snapshot = { ...original, settings };
  const { idle } = snapshot;
  if (idle && settings["status.idle.disconnectOnIdle"]) return null;

  const status = statusOf(snapshot);
  const ignored = isWorkspaceIgnored(snapshot);
  const gitHidden = isGitHidden(snapshot) || ignored;
  const values = variables(snapshot, { ignored, gitHidden });
  /** Shows only the image and the time when the idle text is off */
  const plain = idle && !settings["status.idle.enabled"];

  /** @param {"details" | "state"} line */
  const lineOf = (line) => {
    if (plain || !settings[`status.${line}.enabled`]) return undefined;
    if (idle && !settings[`status.${line}.idle.enabled`]) return undefined;
    if (ignored) return line === "details" ? fitText(expand(ignoredText(snapshot), values)) : undefined;
    const text = expand(settings[`status.${line}.text.${status}`], values);
    // The caret position arrives after a file switch. Avoid showing "alu.v::" until then.
    return fitText(snapshot.position ? text : text.replace(/[\s:]+$/, ""));
  };

  /** @type {Record<string, string>} */
  const assets = {};
  for (const size of ["large", "small"]) {
    const key = expand(settings[`status.image.${size}.${status}.key`], values);
    if (!key) continue;
    assets[`${size}_image`] = key;
    const text = plain ? undefined : fitText(expand(settings[`status.image.${size}.${status}.text`], values));
    if (text) assets[`${size}_text`] = text;
  }

  const details = lineOf("details");
  const state = lineOf("state");
  const buttons = plain ? [] : buttonsOf(snapshot, values, gitHidden);
  return {
    ...(details && { details }),
    ...(state && { state }),
    ...(settings["status.showElapsedTime"] && { timestamps: { start: snapshot.startedAt } }),
    ...(Object.keys(assets).length > 0 && { assets }),
    ...(buttons.length > 0 && { buttons }),
    instance: false,
  };
}
