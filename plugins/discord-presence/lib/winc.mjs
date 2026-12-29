// @ts-check
/** JSON-RPC between Winc and the plugin, with Content-Length framing. */

const SEPARATOR = Buffer.from("\r\n\r\n");

/**
 * Creates a frame parser. Data arrives in chunks of any size, so it is collected in a buffer.
 * @param {(message: any) => void} onMessage
 * @returns {(chunk: Buffer) => void}
 */
export function createFrameParser(onMessage) {
  let buffer = Buffer.alloc(0);
  let expected = 0;
  /** @type {Buffer[]} */
  let parts = [];
  let size = 0;

  return (chunk) => {
    // Large documents arrive in many chunks. Join them once at the end to avoid repeated copying.
    parts.push(chunk);
    size += chunk.length;
    if (size < expected) return;
    buffer = Buffer.concat(parts, size);

    while (true) {
      const headerEnd = buffer.indexOf(SEPARATOR);
      if (headerEnd < 0) {
        expected = 0;
        break;
      }
      const match = /^content-length:\s*(\d+)\s*$/im.exec(buffer.toString("latin1", 0, headerEnd));
      if (!match) throw new Error("Missing Content-Length header");
      const start = headerEnd + SEPARATOR.length;
      const end = start + Number(match[1]);
      if (buffer.length < end) {
        expected = end;
        break;
      }
      const body = buffer.toString("utf8", start, end);
      buffer = buffer.subarray(end);
      onMessage(JSON.parse(body));
    }
    parts = [buffer];
    size = buffer.length;
  };
}

/** @param {object} message */
export function encodeMessage(message) {
  const body = Buffer.from(JSON.stringify(message));
  return Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]);
}

/** An error reported by Winc. code is the JSON-RPC error code. */
export class WincError extends Error {
  /** @param {{ code: number, message: string }} error */
  constructor({ code, message }) {
    super(message);
    this.code = code;
  }
}

export class WincConnection {
  /** @param {(data: Buffer) => void} write */
  constructor(write) {
    this.write = write;
    this.nextId = 0;
    /** @type {Map<number, { resolve: (value: any) => void, reject: (error: Error) => void }>} */
    this.pending = new Map();
  }

  /**
   * @param {string} method
   * @param {object} params
   */
  notify(method, params) {
    this.write(encodeMessage({ jsonrpc: "2.0", method, params }));
  }

  /**
   * @param {string} method
   * @param {object} params
   * @returns {Promise<any>}
   */
  request(method, params) {
    const id = ++this.nextId;
    this.write(encodeMessage({ jsonrpc: "2.0", id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  /**
   * Handles a response.
   * @param {any} message
   * @returns {boolean} Whether the message was a response
   */
  settle(message) {
    if (message.method !== undefined) return false;
    const waiting = this.pending.get(message.id);
    this.pending.delete(message.id);
    if (message.error) waiting?.reject(new WincError(message.error));
    else waiting?.resolve(message.result);
    return true;
  }
}
