/**
 * Writes main.binaries into plugin.json from the archives of a GitHub release.
 * Usage: npm run binaries -- native-v0.1.0
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const PLATFORMS = ["macos-arm64", "macos-x64", "linux-arm64", "linux-x64", "windows-arm64", "windows-x64"];

const tag = process.argv[2];
if (!/^native-v\d+\.\d+\.\d+$/.test(tag ?? "")) throw new Error("Usage: npm run binaries -- native-v0.1.0");

const release = JSON.parse(execFileSync("gh", ["release", "view", tag, "--json", "assets,isDraft"], { encoding: "utf8" }));
if (release.isDraft) throw new Error(`${tag} is still a draft, so its downloads do not work yet`);

const binaries = Object.fromEntries(
  PLATFORMS.map((platform) => {
    const name = `discord-presence-${platform}.zip`;
    const asset = release.assets.find((item) => item.name === name);
    const sha256 = /^sha256:([0-9a-f]{64})$/.exec(asset?.digest ?? "")?.[1];
    // Winc refuses to install where an entry is missing, so write all of them or none
    if (!asset || !sha256) throw new Error(`${tag} has no ${name} with a SHA-256 checksum`);
    return [platform, { url: asset.url, sha256, size: asset.size }];
  }),
);

const file = new URL("../plugins/discord-presence/plugin.json", import.meta.url);
const manifest = JSON.parse(readFileSync(file, "utf8"));
manifest.main.binaries = binaries;
writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${PLATFORMS.length} archives of ${tag}`);
