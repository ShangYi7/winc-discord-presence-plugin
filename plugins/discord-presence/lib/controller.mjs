// @ts-check
/** Turns Winc events into the status that Discord shows. */
import { stat } from "node:fs/promises";
import { countProblems, DocumentTracker } from "./documents.mjs";
import { formatSize, fullPath, locationKey, parentOf } from "./files.mjs";
import { readGit } from "./git.mjs";
import { parseFileMapping } from "./languages.mjs";
import { resolveWincLocale } from "./locale.mjs";
import { message } from "./messages.mjs";
import { buildActivity, listOf } from "./presence.mjs";

/** The plugin's Discord application ID. It is public, not a secret. */
export const DEFAULT_CLIENT_ID = "1587461517450682491";

/** Wait for a pause in typing, so that not every key press starts an analysis. */
const PROBLEMS_DELAY_MS = 1_500;
/** Winc does not report branch or problem changes, so read them again at intervals. */
const POLL_MS = 30_000;

/**
 * @typedef {import("./files.mjs").Location} Location
 * @typedef {import("./messages.mjs").MessageKey} MessageKey
 * @typedef {"enable" | "disable" | "workspaceEnable" | "workspaceDisable" | "reconnect" | "disconnect"
 *   | "privacyOn" | "privacyOff" | "idleStart" | "idleStop"} Action
 */

export class Controller {
  /**
   * @param {{
   *   winc: Pick<import("./winc.mjs").WincConnection, "notify" | "request">,
   *   discord: Pick<import("./discord.mjs").DiscordClient, "start" | "stop" | "setActivity">,
   *   store: Pick<import("./store.mjs").Store, "read" | "update">,
   *   log: (text: string) => void,
   *   readSize?: (path: string) => Promise<number>,
   *   problemsDelayMs?: number,
   *   pollMs?: number,
   * }} options
   */
  constructor({ winc, discord, store, log, readSize, problemsDelayMs, pollMs }) {
    this.winc = winc;
    this.discord = discord;
    this.store = store;
    this.log = log;
    this.readSize = readSize ?? (async (path) => (await stat(path)).size);
    this.problemsDelayMs = problemsDelayMs ?? PROBLEMS_DELAY_MS;
    this.pollMs = pollMs ?? POLL_MS;

    this.locale = "en-US";
    this.reportedLocale = "en-US";
    /** @type {import("./presence.mjs").Settings} */
    this.settings = {};
    /** @type {ReturnType<typeof parseFileMapping>} */
    this.fileMapping = [];
    /** @type {Location | null} */
    this.workspace = null;
    /** @type {Location[]} */
    this.folders = [];
    /** @type {import("./store.mjs").State} */
    this.state = {};

    /** @type {number | null} */
    this.document = null;
    /** @type {import("./presence.mjs").Editor | null} */
    this.editor = null;
    /** @type {{ line: number, column: number } | null} */
    this.position = null;
    /** @type {number | null} */
    this.bytes = null;
    /** @type {import("./git.mjs").GitInfo | null} */
    this.git = null;
    this.gitKey = "";
    this.documents = new DocumentTracker();

    this.startedAt = Date.now();
    this.idle = false;
    this.manualIdle = false;
    this.disconnected = false;
    /** The menu's choice for this session. @type {boolean | null} */
    this.session = null;
    this.userId = "";
    /** @type {import("./discord.mjs").DiscordStatus | null} */
    this.connection = null;
    this.warned = false;
    this.lastStatus = "";

    /** @type {NodeJS.Timeout | undefined} */
    this.idleTimer = undefined;
    /** @type {NodeJS.Timeout | undefined} */
    this.problemsTimer = undefined;
    /** @type {NodeJS.Timeout | undefined} */
    this.pollTimer = undefined;
  }

  /** @param {any} message */
  handle({ method, params }) {
    switch (method) {
      case "winc/initialize":
        this.reportedLocale = params.locale ?? this.reportedLocale;
        this.locale = resolveWincLocale(this.reportedLocale);
        this.workspace = params.workspace ?? null;
        this.folders = params.folders ?? [];
        this.state = this.store.read();
        if (params.capabilities?.notifications?.includes("winc/watchSelection")) {
          this.winc.notify("winc/watchSelection", { enabled: true });
        }
        this.pollTimer = setInterval(() => this.poll(), this.pollMs);
        this.applySettings(params.settings ?? {});
        this.touch();
        break;
      case "winc/settingsChanged":
        this.reportedLocale = params.locale ?? this.reportedLocale;
        this.locale = resolveWincLocale(this.reportedLocale);
        this.applySettings(params.settings ?? {});
        this.touch();
        break;
      case "winc/workspaceChanged":
        this.workspace = params ?? null;
        this.refreshGit(true);
        this.refresh();
        break;
      case "winc/foldersChanged":
        this.folders = params.folders ?? [];
        this.refresh();
        break;
      case "winc/activeEditorChanged":
        this.switchEditor(params);
        break;
      case "winc/selectionChanged":
        this.moveCaret(params);
        break;
      case "winc/documentOpened":
        this.documents.open(params);
        if (params.document === this.document) this.scheduleProblems();
        this.refresh();
        break;
      case "winc/documentChanged":
        this.documents.change(params);
        if (params.document === this.document) {
          // With refresh, Winc only sends the content again. The user did not type.
          if (!params.refresh) this.touch();
          this.scheduleProblems();
          this.refresh({ minor: true });
        }
        break;
      case "winc/documentClosed":
        this.documents.close(params);
        this.refresh();
        break;
      case "winc/documentSaved":
        if (params.document === this.document) {
          this.touch();
          void this.refreshSize();
          this.scheduleProblems();
        }
        break;
      case "winc/statusClicked":
      case "winc/action":
        void this.showMenu();
        break;
      case "winc/message":
        // Another window changed the privacy mode or a project switch
        this.state = this.store.read();
        this.refresh();
        break;
    }
  }

  dispose() {
    clearTimeout(this.idleTimer);
    clearTimeout(this.problemsTimer);
    clearInterval(this.pollTimer);
    this.discord.stop();
  }

  /** @param {Record<string, any>} next */
  applySettings(next) {
    if (next.enable !== this.settings.enable) this.session = null;
    if (next["app.id"] !== this.settings["app.id"]) this.warned = false;
    this.settings = next;
    this.fileMapping = parseFileMapping(next["behaviour.additionalFileMapping"] ?? "");
    this.lastStatus = "";
    this.scheduleProblems();
    this.refresh();
  }

  /** @param {any} params winc/activeEditorChanged */
  switchEditor(params) {
    const location = params.path || params.remote ? { path: params.path ?? null, remote: params.remote ?? null } : null;
    // Keep the caret and the time for the same document, for example after a language change
    const same = params.document !== null && params.document === this.document;
    this.document = params.document ?? null;
    if (params.document != null) {
      this.editor = { name: params.name, language: params.language, location, readOnly: !!params.readOnly };
    } else if (location) {
      // A file opened by another plugin, such as a PDF
      const name = fullPath(location).split(/[\\/]/).at(-1) ?? "";
      this.editor = { name, language: "", location, readOnly: true };
    } else {
      this.editor = null;
    }
    if (!same) {
      this.position = null;
      if (this.settings["status.resetElapsedTimePerFile"]) this.startedAt = Date.now();
    }
    this.bytes = null;
    void this.refreshSize();
    this.refreshGit(false);
    this.scheduleProblems();
    this.touch();
    this.refresh();
  }

  /** @param {any} params winc/selectionChanged */
  moveCaret({ document, selections }) {
    if (document === null || document !== this.document) return;
    const main = selections?.[0];
    if (!main) return;
    const caret = main.reversed ? main.start : main.end;
    this.position = { line: caret.line, column: caret.column };
    this.touch();
    this.refresh({ minor: true });
  }

  /** The user did something, so end idling and restart its timer. */
  touch() {
    clearTimeout(this.idleTimer);
    if (this.idle) {
      this.idle = false;
      const { settings } = this;
      if (settings["status.idle.disconnectOnIdle"] && settings["status.idle.resetElapsedTime"]) this.startedAt = Date.now();
      this.refresh();
    }
    const seconds = this.settings["status.idle.timeout"];
    if (!this.settings["status.idle.check"] || !(seconds > 0)) return;
    this.idleTimer = setTimeout(() => {
      this.idle = true;
      this.refresh();
    }, seconds * 1000);
  }

  poll() {
    if (this.idle || !this.enabled) return;
    this.refreshGit(true);
    this.scheduleProblems();
  }

  /** Only the size of local files can be read. */
  async refreshSize() {
    const { editor } = this;
    const path = editor?.location?.path;
    if (!path) return;
    try {
      const bytes = await this.readSize(path);
      if (this.editor !== editor) return;
      this.bytes = bytes;
      this.refresh();
    } catch (error) {
      this.debug(`Could not read the size of ${path}: ${error}`);
    }
  }

  /** @param {boolean} force Read again even if the folder is the same */
  refreshGit(force) {
    const folder = parentOf(this.editor?.location) ?? this.workspace;
    const key = locationKey(folder);
    if (key === this.gitKey && !force) return;
    if (key !== this.gitKey) this.git = null;
    this.gitKey = key;
    if (!folder) return;
    readGit((argv) => this.winc.request("winc/run", { argv, cwd: folder, timeout: 10 }))
      .then((git) => {
        if (this.gitKey !== key) return;
        this.git = git;
        this.refresh();
      })
      .catch((error) => {
        // Without Git, its permission or the SSH connection, still show everything else
        this.debug(`Could not read Git information: ${error.message}`);
      });
  }

  scheduleProblems() {
    clearTimeout(this.problemsTimer);
    if (!this.settings["status.problems.enabled"] || this.document === null) return;
    this.problemsTimer = setTimeout(() => void this.refreshProblems(), this.problemsDelayMs);
  }

  /** Winc has no request for problems, so ask the language server it is running. */
  async refreshProblems() {
    const { document } = this;
    const tracked = this.documents.get(document);
    if (!tracked) return;
    try {
      const { result } = await this.winc.request("winc/lspRequest", {
        document,
        revision: tracked.revision,
        method: "textDocument/diagnostic",
        params: { textDocument: {} },
      });
      tracked.problems = countProblems(result) ?? tracked.problems;
      this.refresh({ minor: true });
    } catch (error) {
      // There is no language server, or it does not support this request
      this.debug(`Could not read problems: ${/** @type {Error} */ (error).message}`);
    }
  }

  get enabled() {
    if (this.session !== null) return this.session;
    return this.state.workspaces?.[locationKey(this.workspace)] ?? this.settings.enable !== false;
  }

  get privacy() {
    const setting = !!this.settings["app.privacyMode.enable"];
    const saved = this.state.privacy;
    return saved && saved.base === setting ? saved.value : setting;
  }

  /** Whether the user list allows the current Discord account. */
  get allowed() {
    if (!this.settings["app.whitelistEnabled"]) return true;
    // Share nothing until the account is known
    if (!this.userId) return false;
    return listOf(this.settings["app.whitelist"]).includes(this.userId) !== !!this.settings["app.whitelistIsBlacklist"];
  }

  /**
   * Updates the connection, the activity and the status bar.
   * @param {{ minor?: boolean }} [options] minor lets Discord wait, for changes that happen all the time
   */
  refresh({ minor = false } = {}) {
    const { settings } = this;
    const sharing = this.enabled && !this.disconnected;
    // Set the activity before connecting, so that the first one sent is already correct
    this.discord.setActivity(
      sharing && this.allowed
        ? buildActivity({
            settings,
            locale: this.locale,
            editor: this.editor,
            workspace: this.workspace,
            folders: this.folders,
            position: this.position,
            lineCount: this.documents.get(this.document)?.lines ?? null,
            fileSize: this.bytes === null ? "" : this.sizeText(this.bytes),
            problems: this.documents.problems(),
            git: this.git,
            idle: this.idle || this.manualIdle,
            privacy: this.privacy,
            startedAt: this.startedAt,
            fileMapping: this.fileMapping,
          })
        : null,
      { minor },
    );
    if (sharing) this.discord.start(String(settings["app.id"] ?? "").trim() || DEFAULT_CLIENT_ID);
    else this.discord.stop();
    this.showStatus(sharing);
  }

  /** @param {number} bytes */
  sizeText(bytes) {
    const { settings } = this;
    return formatSize(bytes, {
      humanReadable: settings["file.size.humanReadable"],
      round: settings["file.size.round"],
      spacer: settings["file.size.spacer"],
      standard: settings["file.size.standard"],
    });
  }

  /** @param {boolean} sharing */
  showStatus(sharing) {
    const kind = !sharing
      ? "off"
      : this.connection === "connected" && !this.allowed
        ? "blocked"
        : (this.connection ?? "connecting");
    // This runs on every caret move, so skip unchanged content
    if (kind === this.lastStatus) return;
    this.lastStatus = kind;
    this.winc.notify("winc/setStatus", {
      id: "discord",
      text: message(this.locale, `status.${kind}`),
      tooltip: message(this.locale, `tip.${kind}`),
      align: this.settings["behaviour.statusBarAlignment"] === "left" ? "left" : "right",
    });
  }

  /** @param {string} userId */
  onReady(userId) {
    this.userId = userId;
    this.refresh();
  }

  /** @param {import("./discord.mjs").DiscordStatus} status */
  onConnection(status) {
    // Each retry reports connecting first. Keep the status bar from flickering while offline.
    if (status === "connecting" && this.connection === "offline") return;
    this.connection = status;
    this.showStatus(this.enabled && !this.disconnected);
    if (status === "connected") this.warned = false;
    // Retries run every 15 seconds. Only report the first failure.
    if ((status !== "offline" && status !== "rejected") || this.warned) return;
    this.warned = true;
    if (status === "offline" && this.settings["behaviour.suppressRpcCouldNotConnect"]) return;
    this.notice(message(this.locale, `notice.${status}`), "error");
  }

  /** @returns {Action[]} */
  actions() {
    /** @type {Action[]} */
    const actions = [this.enabled ? "disable" : "enable"];
    if (this.workspace) actions.push(this.enabled ? "workspaceDisable" : "workspaceEnable");
    if (this.enabled) {
      actions.push("reconnect");
      if (!this.disconnected) actions.push("disconnect");
    }
    actions.push(
      this.privacy ? "privacyOff" : "privacyOn",
      this.manualIdle ? "idleStop" : "idleStart",
    );
    return actions;
  }

  async showMenu() {
    const actions = this.actions();
    try {
      const { index } = await this.winc.request("winc/showPick", {
        title: message(this.locale, "menu.title"),
        items: actions.map((action) => ({ label: message(this.locale, `menu.${action}`) })),
      });
      if (index !== null) this.run(actions[index]);
    } catch (error) {
      this.log(`Could not show the menu: ${/** @type {Error} */ (error).message}`);
    }
  }

  /** @param {Action} action */
  run(action) {
    const setting = !!this.settings["app.privacyMode.enable"];
    let saved = true;
    switch (action) {
      case "enable":
      case "disable":
        this.session = action === "enable";
        this.disconnected = false;
        break;
      case "workspaceEnable":
      case "workspaceDisable":
        this.session = null;
        this.disconnected = false;
        saved = this.save((state) => {
          state.workspaces = { ...state.workspaces, [locationKey(this.workspace)]: action === "workspaceEnable" };
        });
        break;
      case "reconnect":
        this.disconnected = false;
        this.warned = false;
        this.connection = null;
        this.discord.stop();
        break;
      case "disconnect":
        this.disconnected = true;
        break;
      case "privacyOn":
      case "privacyOff":
        saved = this.save((state) => {
          state.privacy = { value: action === "privacyOn", base: setting };
        });
        break;
      case "idleStart":
      case "idleStop":
        this.manualIdle = action === "idleStart";
        break;
    }
    this.refresh();
    if (saved) this.notice(message(this.locale, "notice.done") + message(this.locale, `menu.${action}`));
    else this.notice(message(this.locale, "notice.saveFailed"), "error");
  }

  /** @param {(state: import("./store.mjs").State) => void} change */
  save(change) {
    // Apply the choice in this window even if saving fails
    change(this.state);
    const saved = this.store.update(change);
    if (saved) this.winc.notify("winc/postMessage", { message: "stateChanged" });
    return saved;
  }

  /**
   * @param {string} text
   * @param {"info" | "error"} [level]
   */
  notice(text, level = "info") {
    if (!this.settings["behaviour.suppressNotifications"]) this.winc.notify("winc/notify", { message: text, level });
  }

  /** @param {string} text */
  debug(text) {
    if (this.settings["behaviour.debug"]) this.log(text);
  }
}
