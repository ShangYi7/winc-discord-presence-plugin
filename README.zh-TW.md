# Winc Discord Presence

[English](README.md) · 繁體中文 · [简体中文](README.zh-CN.md)

這個 [Winc](https://winc.si) 插件會把你正在編輯的內容顯示在 Discord 狀態上。安裝和設定方式請看[插件說明](plugins/discord-presence/README.zh-TW.md)。

![Discord 狀態：專案、檔案、帶有 Winc 小圖示的 Markdown 圖示和經過時間](plugins/discord-presence/images/preview.png)

## 開發

Winc 0.4.0 即使已啟用繁體中文語言包，仍會用 `zh-CN` 選擇插件總覽、設定名稱與 README。可在 GitHub 直接開啟上方的繁中說明。插件執行時會另外辨識繁中介面，套用繁中的狀態列、選單、通知與預設狀態範本。

開發時需要 Node.js 20.10 以上。做好的插件已經包含執行環境 [Bun](https://bun.com)，使用者不用安裝 Node.js。

1. 執行 `npm install`，再執行 `npm run build`，適用這台電腦的執行檔會放進 `plugins/discord-presence/.winc-bin`。
2. 在 Winc 的「設定 → 插件 → 新增插件」選擇載入開發插件，資料夾選 `plugins/discord-presence`。
3. 執行 `npm test` 跑測試。測試連的是假的 Discord，原始碼和建置好的執行檔都會測。
4. 改完程式碼後，先停用插件，執行 `npm run build`，再重新啟用。Windows 不能覆蓋執行中的程式。

## 發佈

1. 推送 `native-v0.1.0` 這樣的標籤，GitHub Actions 會在六種平台上建置、測試，並發佈壓縮檔。
2. 執行 `npm run binaries -- native-v0.1.0`，把下載網址和校驗碼寫進 `plugin.json`，然後提交。

Winc 會核對校驗碼，所以已經發佈的壓縮檔不能替換，要改就用新的標籤。
