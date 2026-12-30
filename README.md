# Winc Discord Presence

English · [繁體中文](README.zh-Hant.md) · [简体中文](README.zh-CN.md)

A [Winc](https://winc.si) plugin that shows what you are working on in your Discord status. See the [plugin README](plugins/discord-presence) for setup.

![Discord status showing the project, the file, the Markdown icon with a small Winc icon and the elapsed time](plugins/discord-presence/images/preview.png)

## Development

You need Node.js 20.10 or later. The finished plugin contains its own runtime, [Bun](https://bun.com), so users do not need Node.js.

1. Run `npm install`, then `npm run build`. This creates the program for your computer in `plugins/discord-presence/.winc-bin`.
2. In Winc, open Settings → Plugins → Add Plugin → Load Development Plugin and choose `plugins/discord-presence`.
3. Run the tests with `npm test`. They use a fake Discord and check both the source and the program you built.
4. After you change the code, disable the plugin, run `npm run build` and enable the plugin again. Windows cannot replace a program that is running.

## Releasing

1. Push a tag such as `native-v0.1.0`. GitHub Actions builds and tests the program on all six platforms and publishes the archives.
2. Run `npm run binaries -- native-v0.1.0` to write the download addresses and checksums into `plugin.json`, then commit it.

Do not replace published archives, because Winc checks their checksums. Use a new tag.
