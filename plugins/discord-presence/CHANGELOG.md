# Changelog

## 更新日期: 2026-12-30
### 更動項目
- 將「View Repository」按鈕（`status.buttons.button1.enabled`）預設改為關閉，避免在未手動啟用時把私有儲存庫或內部 Git 主機網址顯示在 Discord 狀態上。
- 調整 `plugins/discord-presence/plugin.json` 中 `status.buttons.button1.enabled` 的預設值為 `false`（沿用既有設定鍵並保留手動切換與既有儲存值）；於 `plugins/discord-presence/lib/presence.mjs` 的 `expand` 補上空值處理，避免舊設定缺少欄位時發生錯誤。
- 更新英文、繁體中文與簡體中文插件說明的隱私章節，改為反映按鈕 1（View Repository）預設關閉。
- 更新並補齊單元測試與整合測試，涵蓋全新設定、舊設定缺少欄位、重設為預設值、保留已儲存開關值，以及手動開啟與再關閉情境。
- 修正三語插件說明在 Winc 插件概覽中頂部語言列看似可點擊卻無反應的問題。
- 移除 `README.md`、`README.zh-Hant.md`、`README.zh-CN.md` 頂部容易誤導的三語切換列，保留三份在地化檔名以維持 Winc 依介面語系自動載入；改於各檔文末新增其他語言導覽小節（附相對 Markdown 連結），說明 Winc 概覽將內文連結顯示為純文字，可改由已安裝插件的 `⋯` 選單開啟 `README` 分頁或於 GitHub 檢視其他語言。
- 補齊 GitHub 專案首頁根目錄簡體中文說明並修正三語語言列缺少簡體中文入口的問題。
- 於專案根目錄新增 `README.zh-CN.md`（保留預覽圖片、開發與發佈步驟並指向 `plugins/discord-presence/README.zh-CN.md`），同步於根目錄 `README.md` 與 `README.zh-Hant.md` 頂部語言列補上 `简体中文` 連結。
- **修改檔案**：
  - `README.md`
  - `README.zh-Hant.md`
  - `README.zh-CN.md`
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
