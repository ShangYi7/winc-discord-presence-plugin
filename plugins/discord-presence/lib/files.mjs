// @ts-check
/** Pure functions for file locations and sizes. A location is on this computer or on an SSH host. */

/** @typedef {{ path?: string | null, remote?: { host: string, path: string } | null }} Location */

/** @param {Location | null | undefined} location */
export const fullPath = (location) => location?.path ?? location?.remote?.path ?? "";

/** Identifies a location across hosts. @param {Location | null | undefined} location */
export const locationKey = (location) => (location?.remote ? `${location.remote.host}:` : "") + fullPath(location);

/** @param {string} path */
const parts = (path) => path.split(/[\\/]/).filter(Boolean);

/** @param {string} path */
export const baseName = (path) => parts(path).at(-1) ?? "";

/**
 * The containing folder, on the same host.
 * @param {Location | null | undefined} location
 * @returns {Location | null}
 */
export function parentOf(location) {
  const full = fullPath(location);
  if (!full) return null;
  const parent = full.replace(/[\\/][^\\/]*$/, "") || "/";
  // "C:" means the current folder of that drive. The root is "C:\".
  const path = /^[a-z]:$/i.test(parent) ? `${parent}\\` : parent;
  return location?.remote ? { path: null, remote: { host: location.remote.host, path } } : { path, remote: null };
}

/**
 * Path segments of a file relative to a folder, or null when the file is not inside it.
 * @param {Location} file
 * @param {Location} folder
 */
export function relativeParts(file, folder) {
  if ((file.remote?.host ?? null) !== (folder.remote?.host ?? null)) return null;
  const inner = parts(fullPath(file));
  const outer = parts(fullPath(folder));
  // Windows paths are case-insensitive
  const windows = /^[a-z]:/i.test(fullPath(folder));
  /** @param {string} text */
  const normal = (text) => (windows ? text.toLowerCase() : text);
  if (inner.length <= outer.length || !outer.every((part, i) => normal(part) === normal(inner[i]))) return null;
  return inner.slice(outer.length);
}

/**
 * @param {string} name
 * @returns {[stem: string, extension: string]}
 */
export function splitName(name) {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
}

/**
 * @param {number} bytes
 * @param {{ humanReadable: boolean, round: number, spacer: string, standard: string }} options
 */
export function formatSize(bytes, { humanReadable, round, spacer, standard }) {
  if (!humanReadable) return `${bytes.toLocaleString("en-US")}${spacer}B`;
  const units = standard === "jedec" ? ["B", "KB", "MB", "GB", "TB"] : ["B", "KiB", "MiB", "GiB", "TiB"];
  let unit = 0;
  let value = bytes;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${Number(value.toFixed(unit ? round : 0))}${spacer}${units[unit]}`;
}
