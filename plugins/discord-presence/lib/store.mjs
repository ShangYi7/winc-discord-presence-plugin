// @ts-check
/** Saves choices made in the menu. Plugins cannot change Winc settings, so this uses its own file. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * @typedef {{ value: boolean, base: boolean }} Override base is the setting at that time. The override ends when the setting changes.
 * @typedef {{ privacy?: Override, workspaces?: Record<string, boolean> }} State
 */

export function defaultStatePath(platform = process.platform, env = process.env, home = os.homedir()) {
  // Keeps the tests away from the user's file
  if (env.DISCORD_PRESENCE_STATE) return env.DISCORD_PRESENCE_STATE;
  const base =
    platform === "win32"
      ? env.APPDATA || path.join(home, "AppData", "Roaming")
      : platform === "darwin"
        ? path.join(home, "Library", "Application Support")
        : env.XDG_CONFIG_HOME || path.join(home, ".config");
  return path.join(base, "winc-discord-presence", "state.json");
}

export class Store {
  /**
   * @param {string} file
   * @param {(text: string) => void} log
   */
  constructor(file, log) {
    this.file = file;
    this.log = log;
  }

  /** @returns {State} */
  read() {
    try {
      const state = JSON.parse(readFileSync(this.file, "utf8"));
      return state && typeof state === "object" ? state : {};
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code !== "ENOENT") this.log(`Could not read ${this.file}: ${error}`);
      return {};
    }
  }

  /**
   * Reads the file again before writing, to keep what other windows just saved.
   * @param {(state: State) => void} change
   * @returns {boolean} Whether it was saved
   */
  update(change) {
    const state = this.read();
    change(state);
    try {
      mkdirSync(path.dirname(this.file), { recursive: true });
      const temporary = `${this.file}.${process.pid}`;
      writeFileSync(temporary, JSON.stringify(state, null, 2));
      renameSync(temporary, this.file);
      return true;
    } catch (error) {
      this.log(`Could not save ${this.file}: ${error}`);
      return false;
    }
  }
}
