// @ts-check
/** Client for the local IPC of the Discord desktop app, with reconnecting and throttling. */
import net from "node:net";
import path from "node:path";

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 };
const PIPE_COUNT = 10;
const MAX_FRAME_BYTES = 1024 * 1024;
/** Discord allows 5 updates in 20 seconds. Minor ones leave one free, so that a file switch shows at once. */
const MAX_UPDATES = 5;
const MAX_UPDATES_BEFORE_MINOR = MAX_UPDATES - 1;

/** @typedef {"connecting" | "connected" | "offline" | "rejected"} DiscordStatus */

/**
 * @param {number} op
 * @param {object} payload
 */
export function encodeFrame(op, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  const header = Buffer.alloc(8);
  header.writeInt32LE(op, 0);
  header.writeInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

/** Lists the IPC paths Discord may use. The number goes up when several versions are running. */
export function ipcPaths(platform = process.platform, env = process.env) {
  // Lets the tests connect to a fake Discord and leave the user's status alone
  if (env.DISCORD_IPC_PATH) return [env.DISCORD_IPC_PATH];
  const numbers = Array.from({ length: PIPE_COUNT }, (_, i) => i);
  if (platform === "win32") return numbers.map((i) => `\\\\?\\pipe\\discord-ipc-${i}`);
  const base = env.XDG_RUNTIME_DIR || env.TMPDIR || env.TMP || env.TEMP || "/tmp";
  // The Flatpak and Snap versions on Linux keep the socket in a subfolder
  const folders = platform === "linux" ? ["", "app/com.discordapp.Discord", "snap.discord"] : [""];
  return folders.flatMap((folder) => numbers.map((i) => path.posix.join(base, folder, `discord-ipc-${i}`)));
}

export class DiscordClient {
  /**
   * @param {{
   *   onStatus?: (status: DiscordStatus, reason?: string) => void,
   *   onReady?: (userId: string) => void,
   *   log?: (text: string) => void,
   *   paths?: string[],
   *   retryMs?: number,
   *   windowMs?: number,
   *   minorMs?: number,
   *   settleMs?: number,
   *   handshakeMs?: number,
   * }} [options]
   */
  constructor(options = {}) {
    this.onStatus = options.onStatus ?? (() => {});
    this.onReady = options.onReady ?? (() => {});
    this.log = options.log ?? (() => {});
    this.paths = options.paths ?? ipcPaths();
    this.retryMs = options.retryMs ?? 15_000;
    this.windowMs = options.windowMs ?? 20_000;
    this.minorMs = options.minorMs ?? 5_000;
    // A file switch causes several events in a row. Wait briefly to send them as one update.
    this.settleMs = options.settleMs ?? 150;
    this.handshakeMs = options.handshakeMs ?? 10_000;
    this.clientId = "";
    this.running = false;
    /** @type {object | null} */
    this.activity = null;
    /** @type {net.Socket | null} */
    this.socket = null;
    this.ready = false;
    /** When the updates of the current window were sent. @type {number[]} */
    this.sent = [];
    /** Whether the waiting update has to go out as soon as possible */
    this.urgent = false;
    this.nonce = 0;
    // Goes up with each connection, so that late events of an old one are ignored
    this.generation = 0;
    /** @type {NodeJS.Timeout | undefined} */
    this.retryTimer = undefined;
    /** @type {NodeJS.Timeout | undefined} */
    this.sendTimer = undefined;
  }

  /**
   * Starts connecting. Does nothing when already running with the same ID.
   * @param {string} clientId
   */
  start(clientId) {
    if (this.running && clientId === this.clientId) return;
    this.stop();
    this.running = true;
    this.clientId = clientId;
    void this.connect();
  }

  /**
   * @param {object | null} activity null clears the status
   * @param {{ minor?: boolean }} [options] minor is for frequent changes, such as the caret position
   */
  setActivity(activity, { minor = false } = {}) {
    if (JSON.stringify(activity) === JSON.stringify(this.activity)) return;
    this.activity = activity;
    this.scheduleSend(minor);
  }

  stop() {
    this.running = false;
    this.generation++;
    clearTimeout(this.retryTimer);
    clearTimeout(this.sendTimer);
    this.sendTimer = undefined;
    this.ready = false;
    // Discord clears the status of a closed connection by itself
    this.socket?.destroy();
    this.socket = null;
  }

  async connect() {
    const generation = ++this.generation;
    this.onStatus("connecting");
    for (const ipcPath of this.paths) {
      const socket = await openSocket(ipcPath);
      if (generation !== this.generation) {
        socket?.destroy();
        return;
      }
      if (socket) {
        this.attach(socket, generation);
        return;
      }
    }
    this.retryLater(generation);
  }

  /**
   * @param {net.Socket} socket
   * @param {number} generation
   */
  attach(socket, generation) {
    this.socket = socket;
    let buffer = Buffer.alloc(0);
    let rejected = false;
    const handshakeTimer = setTimeout(() => socket.destroy(), this.handshakeMs);

    socket.on("error", (error) => this.log(`Discord connection error: ${error.message}`));
    socket.on("close", () => {
      clearTimeout(handshakeTimer);
      if (generation !== this.generation) return;
      this.ready = false;
      this.socket = null;
      clearTimeout(this.sendTimer);
      this.sendTimer = undefined;
      // Retrying a rejected ID is useless. Wait for a change in the settings.
      if (!rejected) this.retryLater(generation);
    });
    socket.on("data", (chunk) => {
      if (generation !== this.generation) return;
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 8) {
        const op = buffer.readInt32LE(0);
        const length = buffer.readInt32LE(4);
        if (length < 0 || length > MAX_FRAME_BYTES) {
          this.log(`Discord sent an invalid frame length: ${length}`);
          socket.destroy();
          return;
        }
        if (buffer.length < 8 + length) return;
        const text = buffer.toString("utf8", 8, 8 + length);
        buffer = buffer.subarray(8 + length);
        /** @type {any} */
        let payload;
        try {
          payload = JSON.parse(text);
        } catch {
          this.log("Discord sent a frame that is not JSON");
          socket.destroy();
          return;
        }

        if (op === OP.PING) {
          socket.write(encodeFrame(OP.PONG, payload));
        } else if (op === OP.CLOSE) {
          this.log(`Discord closed the connection: ${payload.code} ${payload.message}`);
          // 4000 = Invalid Client ID
          if (payload.code === 4000) {
            rejected = true;
            this.onStatus("rejected", payload.message);
          }
          socket.destroy();
          return;
        } else if (op === OP.FRAME && payload.evt === "READY") {
          clearTimeout(handshakeTimer);
          this.ready = true;
          this.onReady(String(payload.data?.user?.id ?? ""));
          this.onStatus("connected");
          this.scheduleSend(false);
        } else if (op === OP.FRAME && payload.evt === "ERROR") {
          this.log(`Discord rejected the status: ${payload.data?.message}`);
        }
      }
    });
    socket.write(encodeFrame(OP.HANDSHAKE, { v: 1, client_id: this.clientId }));
  }

  /** @param {number} generation */
  retryLater(generation) {
    this.onStatus("offline");
    this.retryTimer = setTimeout(() => {
      if (generation === this.generation) void this.connect();
    }, this.retryMs);
  }

  /** @param {boolean} minor */
  scheduleSend(minor) {
    if (!this.ready) return;
    // The timer reads the latest activity. Only an urgent change can move a waiting minor one forward.
    if (this.sendTimer && (minor || this.urgent)) return;
    this.urgent = !minor;
    clearTimeout(this.sendTimer);
    this.sendTimer = setTimeout(() => {
      this.sendTimer = undefined;
      this.urgent = false;
      if (!this.ready || !this.socket) return;
      this.sent.push(Date.now());
      this.socket.write(
        encodeFrame(OP.FRAME, {
          cmd: "SET_ACTIVITY",
          args: { pid: process.pid, activity: this.activity },
          nonce: String(++this.nonce),
        }),
      );
    }, this.waitFor(minor));
  }

  /**
   * Milliseconds until the next update may be sent.
   * @param {boolean} minor
   */
  waitFor(minor) {
    const now = Date.now();
    this.sent = this.sent.filter((time) => time > now - this.windowMs);
    // Wait until enough of the oldest updates have left the window
    const blocking = this.sent.at(-(minor ? MAX_UPDATES_BEFORE_MINOR : MAX_UPDATES));
    const free = blocking === undefined ? now : blocking + this.windowMs;
    const spaced = minor ? (this.sent.at(-1) ?? 0) + this.minorMs : 0;
    return Math.max(this.settleMs, free - now, spaced - now);
  }
}

/**
 * @param {string} ipcPath
 * @returns {Promise<net.Socket | null>}
 */
function openSocket(ipcPath) {
  return new Promise((resolve) => {
    const socket = net.connect(ipcPath);
    const fail = () => resolve(null);
    socket.once("error", fail);
    socket.once("connect", () => {
      socket.off("error", fail);
      resolve(socket);
    });
  });
}
