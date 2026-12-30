# Winc Discord Presence

[English](README.md) · [繁體中文](README.zh-Hant.md) · 简体中文

这个 [Winc](https://winc.si) 插件会把你正在编辑的内容显示在 Discord 状态中。安装和设置方式请查看[插件说明](plugins/discord-presence/README.zh-CN.md)。

![Discord 状态：项目、文件、带有 Winc 小图标的 Markdown 图标和已用时间](plugins/discord-presence/images/preview.png)

## 开发

开发时需要 Node.js 20.10 或更高版本。打包后的插件已包含运行环境 [Bun](https://bun.com)，用户无需安装 Node.js。

1. 运行 `npm install`，再运行 `npm run build`，适用于当前系统的可执行文件会生成在 `plugins/discord-presence/.winc-bin`。
2. 在 Winc 中打开「设置 → 插件 → 添加插件 → 加载开发插件」，选择 `plugins/discord-presence`。
3. 运行 `npm test` 执行测试。测试连接模拟的 Discord，会同时验证源代码和构建后的可执行文件。
4. 修改代码后，先停用插件，运行 `npm run build`，再重新启用。Windows 无法替换正在运行的程序。

## 发布

1. 推送类似 `native-v0.1.0` 的标签，GitHub Actions 会在六个平台上构建、测试并发布压缩包。
2. 运行 `npm run binaries -- native-v0.1.0`，将下载地址和校验和写入 `plugin.json`，然后提交。

Winc 会核对校验和，因此不要替换已发布的压缩包，如需更新请使用新标签。
