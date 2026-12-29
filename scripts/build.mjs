/**
 * Builds the plugin into one program for this computer, with the Bun runtime inside,
 * so that users do not need Node.js. Winc starts it from .winc-bin.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const plugin = path.join(root, "plugins", "discord-presence");
const out = path.join(plugin, ".winc-bin");
const windows = process.platform === "win32";
const program = path.join(out, `winc-discord-presence${windows ? ".exe" : ""}`);
// The bun package installs its program under this name on every platform
const bun = path.join(root, "node_modules", "bun", "bin", "bun.exe");

mkdirSync(out, { recursive: true });
try {
  rmSync(program, { force: true });
} catch (error) {
  throw new Error("The program is in use. Disable the plugin in Winc, then build again.", { cause: error });
}
execFileSync(
  bun,
  [
    "build",
    "--compile",
    "--minify",
    // Experimental, but almost halves the download. The tests run the finished program for this reason.
    "--trim",
    // The program starts in the user's project and must not read its files
    "--no-compile-autoload-dotenv",
    "--no-compile-autoload-bunfig",
    path.join(plugin, "main.mjs"),
    "--outfile",
    program,
  ],
  { cwd: root, stdio: "inherit" },
);

// The licenses have to travel with the program
copyFileSync(path.join(plugin, "LICENSE"), path.join(out, "LICENSE"));
copyFileSync(path.join(root, "third-party", "bun-LICENSE.md"), path.join(out, "bun-LICENSE.md"));
