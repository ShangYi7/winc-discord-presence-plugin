import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../plugins/discord-presence/plugin.json", import.meta.url), "utf8"));

/** Default settings from plugin.json with optional overrides. */
export const settingsWith = (overrides = {}) => ({
  ...Object.fromEntries(manifest.contributes.settings.map((setting) => [setting.key, setting.default])),
  ...overrides,
});

export async function until(check, ms = 3000) {
  const deadline = Date.now() + ms;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("Timed out");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
