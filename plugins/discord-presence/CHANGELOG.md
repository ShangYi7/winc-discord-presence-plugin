# Changelog

## 0.1.2（2026-12-31）

- 修正繁中介面下的 Discord 狀態列、通知與選單。Winc 0.4.0 回報簡中時，依一般使用者設定的介面語言還原繁中，並翻譯預設狀態範本及隱私模式的替代文字。
- 繁中說明及清單翻譯統一使用 `zh-TW`。移除插件頁手動切換語言的段落，並在專案首頁記錄 Winc 0.4.0 對總覽、設定名稱與 README 的語系限制。
- 修改檔案
  - `README.md`、`README.zh-CN.md`、`README.zh-Hant.md`（更名為 `README.zh-TW.md`）
  - `plugins/discord-presence/README.md`、`plugins/discord-presence/README.zh-CN.md`、`plugins/discord-presence/README.zh-Hant.md`（更名為 `plugins/discord-presence/README.zh-TW.md`）
  - `plugins/discord-presence/locales/zh-Hant.json`（更名為 `plugins/discord-presence/locales/zh-TW.json`）
  - `plugins/discord-presence/CHANGELOG.md`、`plugins/discord-presence/plugin.json`、`plugins/discord-presence/lib/controller.mjs`、`plugins/discord-presence/lib/messages.mjs`、`plugins/discord-presence/lib/presence.mjs`、`plugins/discord-presence/lib/locale.mjs`、`plugins/discord-presence/lib/templates.mjs`、`test/locale.test.mjs`

## 0.1.1 (2026-12-30)

### 公開更新摘要
- **View Repository 按鈕預設關閉**：全新安裝或重設設定時，Discord 狀態上的「View Repository」按鈕預設為關閉，避免在未手動開啟的情況下顯示私有儲存庫或內部 Git 主機網址；已手動儲存過開關值的使用者會保留原本設定，也可以隨時於設定中自行切換。
- **三語說明與導覽修正**：補齊專案首頁的簡體中文說明與三語語言列入口，並調整插件內建的英文、繁體中文與簡體中文說明導覽，避免在 Winc 概覽畫面出現看似可點擊卻無反應的頂部語言列。
- **跨平台測試與資產發布**：修正 Discord 頻率限制測試在負載較高環境下的偶發排程失敗，並以來源提交 `8206f51657325048f799ade0662b12f594d08101` 透過六平台 CI 建置與測試後發布 `native-v0.1.1` 原生執行檔。

### 更動項目（更新日期: 2026-12-30）
- 升版至 `0.1.1` 並以 `npm run binaries -- native-v0.1.1` 寫入六平台 `native-v0.1.1` 下載網址、大小與 SHA-256 校驗碼（來源提交 `8206f51657325048f799ade0662b12f594d08101`）。
- 將「View Repository」按鈕（`status.buttons.button1.enabled`）預設改為關閉，避免在未手動啟用時把私有儲存庫或內部 Git 主機網址顯示在 Discord 狀態上。
- 調整 `plugins/discord-presence/plugin.json` 中 `status.buttons.button1.enabled` 的預設值為 `false`（沿用既有設定鍵並保留手動切換與既有儲存值）；於 `plugins/discord-presence/lib/presence.mjs` 的 `expand` 補上空值處理，避免舊設定缺少欄位時發生錯誤。
- 更新英文、繁體中文與簡體中文插件說明的隱私章節，改為反映按鈕 1（View Repository）預設關閉。
- 更新並補齊單元測試與整合測試，涵蓋全新設定、舊設定缺少欄位、重設為預設值、保留已儲存開關值，以及手動開啟與再關閉情境。
- 修正三語插件說明在 Winc 插件概覽中頂部語言列看似可點擊卻無反應的問題。
- 移除 `README.md`、`README.zh-Hant.md`、`README.zh-CN.md` 頂部容易誤導的三語切換列，保留三份在地化檔名以維持 Winc 依介面語系自動載入；改於各檔文末新增其他語言導覽小節（附相對 Markdown 連結），說明 Winc 概覽將內文連結顯示為純文字，可改由已安裝插件的 `⋯` 選單開啟 `README` 分頁或於 GitHub 檢視其他語言。
- 補齊 GitHub 專案首頁根目錄簡體中文說明並修正三語語言列缺少簡體中文入口的問題。
- 於專案根目錄新增 `README.zh-CN.md`（保留預覽圖片、開發與發佈步驟並指向 `plugins/discord-presence/README.zh-CN.md`），同步於根目錄 `README.md` 與 `README.zh-Hant.md` 頂部語言列補上 `简体中文` 連結。
- 修復 `test/discord.test.mjs` 的頻率限制測試在負載較高的 CI 環境（如 macOS x64）偶發先讀到 `caret 2` 而非 `switched` 的問題。
- 將 `test/discord.test.mjs` 中 `caret moves leave one update free, and the limit is never exceeded` 對預期送達的活動改以 `until(...)` 同步等待 IPC 寫入完成，取代固定 40ms `setTimeout`，同時維持保留更新額度、切換檔案優先級與頻率上限斷言。
- **修改檔案**：
  - `README.md`
  - `README.zh-Hant.md`
  - `README.zh-CN.md`
  - `test/discord.test.mjs`
  - `plugins/discord-presence/plugin.json`
  - `plugins/discord-presence/lib/presence.mjs`
  - `plugins/discord-presence/README.md`
  - `plugins/discord-presence/README.zh-Hant.md`
  - `plugins/discord-presence/README.zh-CN.md`
  - `plugins/discord-presence/CHANGELOG.md`
  - `test/presence.test.mjs`
  - `test/controller.test.mjs`
  - `test/main.test.mjs`

## 0.1.0

- First version.
