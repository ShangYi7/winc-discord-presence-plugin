// @ts-check
/** Entry point. Connects Winc's stdin and stdout with Discord. */
import { Controller } from "./lib/controller.mjs";
import { DiscordClient } from "./lib/discord.mjs";
import { defaultStatePath, Store } from "./lib/store.mjs";
import { createFrameParser, WincConnection } from "./lib/winc.mjs";

/** stdout carries the protocol, so logs go to stderr. @param {string} text */
const log = (text) => console.error(text);

const winc = new WincConnection((data) => process.stdout.write(data));
const discord = new DiscordClient({
  log,
  onStatus: (status) => controller.onConnection(status),
  onReady: (userId) => controller.onReady(userId),
});
const controller = new Controller({ winc, discord, store: new Store(defaultStatePath(), log), log });

function shutdown() {
  controller.dispose();
  process.exit(0);
}

process.stdin.on(
  "data",
  createFrameParser((message) => {
    if (winc.settle(message)) return;
    if (message.method === "winc/exit") shutdown();
    controller.handle(message);
  }),
);
process.stdin.on("end", shutdown);
